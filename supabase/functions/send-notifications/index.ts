import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { adminClient } from '../_shared/clients.ts';
import { bearer, jsonResponse, preflight } from '../_shared/http.ts';
import { createDelivery, hasCredentials, type Subscription } from './delivery.ts';
import { dailyPlan, DIMENSIONS, dueSlot, pickDimension } from './schedule.ts';
import { instantAt, localParts, safeZone } from '../_shared/time.ts';
import { checkIn, errorReporter } from '../_shared/report.ts';

const logError = errorReporter('send-notifications');

const CLOSING_MINUTE = 21 * 60 + 30;
const TICK_MINUTES = 15;
const HISTORY_DAYS = 30;
const BATCH_SIZE = 10;
const PAGE_SIZE = 1000;
const STALE_MINUTES = 45;
// El monitor corre cada hora: un fallo total debe seguir visible hasta su siguiente visita.
const FAILURE_MEMORY_MINUTES = 75;
const BACKUP_STALE_MINUTES = 30 * 60;

type Deliver = Awaited<ReturnType<typeof createDelivery>>;

async function createPrompt(admin: SupabaseClient, userId: string, kind: 'pulso' | 'cierre_dia', dimension?: string) {
    const { data, error } = await admin.from('prompts').insert({ user_id: userId, kind, dimension }).select('prompt_id').single();
    if (error) {
        logError('No se registró el aviso:', error.message);
        return null;
    }
    return data.prompt_id as string;
}

async function sendPulse(admin: SupabaseClient, deliver: Deliver, userId: string, subscriptions: Subscription[], dimension: string) {
    const promptId = await createPrompt(admin, userId, 'pulso', dimension);
    if (!promptId) return 0;
    return deliver(subscriptions, { body: 'Pulso rápido, 10 segundos', url: `./?pulso=${dimension}&p=${promptId}`, tag: 'pulso' });
}

async function notifyUser(admin: SupabaseClient, deliver: Deliver, userId: string, subscriptions: Subscription[], zone: string) {
    const { day, minute } = localParts(new Date(), zone);
    const dayStart = instantAt(day, 0, zone).toISOString();

    const slot = dueSlot(dailyPlan(userId, day), minute);
    if (slot !== undefined) {
        const since = new Date(Date.now() - HISTORY_DAYS * 86400000).toISOString();
        // Solo se consulta qué se preguntó o respondió, nunca el valor ni la nota.
        const [prompts, answered] = await Promise.all([
            admin.from('prompts').select('dimension, sent_at').eq('user_id', userId).eq('kind', 'pulso').gte('sent_at', since),
            admin.from('wellbeing_checks').select('dimension').eq('user_id', userId).gte('answered_at', dayStart)
        ]);
        if (prompts.error || answered.error) throw new Error('No se leyó el historial de preguntas');
        const history = prompts.data.map((prompt) => ({
            dimension: prompt.dimension as string,
            ...localParts(new Date(prompt.sent_at), zone)
        }));
        if (history.some((item) => item.day === day && item.minute >= slot)) return 0;
        const askedToday = history.filter((item) => item.day === day).map((item) => item.dimension);
        const dimension = pickDimension(history, new Set([...askedToday, ...answered.data.map((check) => check.dimension)]), minute);
        return dimension ? sendPulse(admin, deliver, userId, subscriptions, dimension) : 0;
    }

    if (minute >= CLOSING_MINUTE && minute < CLOSING_MINUTE + TICK_MINUTES) {
        const [already, meals, sleep] = await Promise.all([
            admin
                .from('prompts')
                .select('prompt_id', { count: 'exact', head: true })
                .eq('user_id', userId)
                .eq('kind', 'cierre_dia')
                .gte('sent_at', dayStart),
            admin.from('meals').select('day', { count: 'exact', head: true }).eq('user_id', userId).is('deleted_at', null).eq('day', day),
            admin.from('sleep_logs').select('day', { count: 'exact', head: true }).eq('user_id', userId).eq('day', day)
        ]);
        if (already.count !== 0 || (meals.count !== 0 && sleep.count !== 0)) return 0;
        if (!(await createPrompt(admin, userId, 'cierre_dia'))) return 0;
        return deliver(subscriptions, { body: 'Registro pendiente', url: './', tag: 'cierre' });
    }

    return 0;
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

Deno.serve(async (req: Request) => {
    if (req.method === 'OPTIONS') return preflight();
    const admin = adminClient();

    // Chequeo público de salud para el monitor: solo dice si el cron corrió hace poco y sin fallos totales, y si la copia diaria está al día.
    if (req.method === 'GET') {
        const { data } = await admin.from('job_runs').select('job, ran_at, last_failure_at').in('job', ['avisos', 'copia']);
        const run = data?.find((row) => row.job === 'avisos');
        const copy = data?.find((row) => row.job === 'copia');
        const within = (instant: string | null | undefined, minutes: number) =>
            !!instant && Date.now() - Date.parse(instant) < minutes * 60000;
        const ok =
            hasCredentials() &&
            within(run?.ran_at, STALE_MINUTES) &&
            !within(run?.last_failure_at, FAILURE_MEMORY_MINUTES) &&
            within(copy?.ran_at, BACKUP_STALE_MINUTES);
        return jsonResponse({ ok }, ok ? 200 : 503);
    }
    if (req.method !== 'POST') return jsonResponse({ error: 'Método no permitido' }, 405);

    // verify_jwt está apagado: o llega el secreto del cron o la sesión de una persona, que solo puede probarse a sí misma.
    const cronSecret = req.headers.get('x-cron-secret');
    let testUserId: string | null = null;
    if (cronSecret) {
        const { data: valid } = await admin.rpc('check_cron_secret', { candidate: cronSecret });
        if (valid !== true) return jsonResponse({ error: 'No autorizado' }, 401);
    } else {
        const token = bearer(req);
        const { data } = await admin.auth.getUser(token);
        if (!data.user) return jsonResponse({ error: 'Debes iniciar sesión' }, 401);
        testUserId = data.user.id;
    }

    // Con el secreto del cron, las pruebas exigen user_id: nunca se envían a todos.
    const body = await req.json().catch(() => null);
    const isManual = body?.test === true || DIMENSIONS.includes(body?.pulse);
    if (cronSecret && isManual) {
        if (typeof body.user_id !== 'string' || !UUID.test(body.user_id)) return jsonResponse({ error: 'Falta un user_id válido' }, 400);
        testUserId = body.user_id;
    }

    const subscriptions: Subscription[] = [];
    for (let from = 0; ; from += PAGE_SIZE) {
        let query = admin
            .from('push_subscriptions')
            .select('user_id, platform, endpoint, p256dh, auth')
            .order('endpoint')
            .range(from, from + PAGE_SIZE - 1);
        if (testUserId) query = query.eq('user_id', testUserId);
        const { data: rows, error } = await query;
        if (error) {
            logError('No se leyeron los dispositivos:', error.message);
            return jsonResponse({ error: 'No se pudieron leer los dispositivos' }, 500);
        }
        subscriptions.push(...(rows as Subscription[]));
        if (rows.length < PAGE_SIZE) break;
    }
    const users = [...new Set(subscriptions.map((subscription) => subscription.user_id))];
    const ofUser = (userId: string) => subscriptions.filter((subscription) => subscription.user_id === userId);
    const stats = { failed: 0 };
    const deliver = await createDelivery(admin, stats);
    let sent = 0;

    // {pulse: "<dimensión>"} con el secreto del cron envía una pregunta real fuera de horario.
    if (cronSecret && DIMENSIONS.includes(body?.pulse)) {
        for (const userId of users) sent += await sendPulse(admin, deliver, userId, ofUser(userId), body.pulse);
    } else if (testUserId) {
        sent = await deliver(subscriptions, { body: 'Los avisos funcionan', url: './', tag: 'prueba' });
    } else {
        const { data: profiles } = await admin.from('profiles').select('user_id, timezone').in('user_id', users);
        const zones = new Map((profiles ?? []).map((profile) => [profile.user_id as string, profile.timezone as string]));
        for (let from = 0; from < users.length; from += BATCH_SIZE) {
            const results = await Promise.allSettled(
                users
                    .slice(from, from + BATCH_SIZE)
                    .map((userId) => notifyUser(admin, deliver, userId, ofUser(userId), safeZone(zones.get(userId))))
            );
            for (const result of results) {
                if (result.status === 'fulfilled') sent += result.value;
                else {
                    stats.failed += 1;
                    logError('Falló el aviso de un usuario:', result.reason?.message);
                }
            }
        }
        const ranAt = new Date().toISOString();
        const allFailed = stats.failed > 0 && sent === 0;
        await admin
            .from('job_runs')
            .upsert({ job: 'avisos', ran_at: ranAt, sent, failed: stats.failed, ...(allFailed && { last_failure_at: ranAt }) });
        checkIn('avisos', '*/15 * * * *', hasCredentials() && !allFailed);
    }
    return jsonResponse({ sent, failed: stats.failed });
});
