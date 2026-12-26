import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { askGemini } from '../_shared/gemini.ts';
import { sessionUserId, userClient } from '../_shared/clients.ts';
import { jsonResponse, preflight } from '../_shared/http.ts';
import { takeQuota } from '../_shared/quota.ts';
import { instantAt, safeZone } from '../_shared/time.ts';
import { errorReporter } from '../_shared/report.ts';
import { buildPayload, shiftDay, type WorkoutRow } from './payload.ts';

const logError = errorReporter('daily-report');

const MAX_NOTE_LENGTH = 300;

const SYSTEM_PROMPT = `Eres el coach de hábitos de una app personal de comida, peso y gimnasio. Recibes los datos reales de un día y el contexto del día siguiente, y devuelves un cierre del día y un plan para mañana, en español.

Tono: calmo, directo y sin culpa ni regaños. Habla en segunda persona ("hoy llevaste..."). No des consejo médico.

Reglas:
- Usa solo los datos recibidos; no inventes comidas, pesos ni entrenos. Si falta un dato, dilo en una frase.
- "resumen": 3 o 4 frases con números concretos del día (calorías, proteína, peso, entreno) comparados con las metas.
- "balance": una frase sobre cómo quedó el día frente a la meta de calorías y de proteína.
- "aciertos": hasta 3 cosas que sí salieron bien, concretas.
- "plan_comida": 3 a 5 elementos, uno por momento del día, usando alimentos que la persona ya come según su historial, con cantidades en gramos, y buscando cerrar la meta de proteína del día.
- "plan_entrenamiento": una recomendación para mañana. Si "disponibilidad_gimnasio" es false, NO planees gimnasio: propón una pausa activa o una caminata corta, o descanso. Si es true y la última sesión fue ayer o hoy, prioriza recuperar; si pasaron 2 días o más, propone el siguiente día de la rutina con ejercicios del historial.
- "meta_gimnasio" trae la meta semanal de días de gimnasio, los días ya entrenados esta semana (de lunes a hoy) y los días que quedan de la semana contando mañana. Si faltan días para la meta y quedan casi justos, prioriza ir mañana (si hay disponibilidad); si ya cumplió la meta, descansar o hacer movilidad es válido y dilo; si no hay meta, ignora este dato. Menciónalo en "plan_entrenamiento" en una frase, sin presionar.
- "plan_descanso": hora sugerida para acostarse y levantarse. Usa "sueno" (meta de horas y últimas noches con horas y calidad 1-5) y "horas_dormidas_anoche"; si las últimas noches quedaron por debajo de la meta, propone acostarse antes y dilo con el dato; apunta a la meta de horas (7 si no hay meta).
- Respeta cualquier restricción de la nota de mañana.`;

const RESPONSE_SCHEMA = {
    type: 'OBJECT',
    properties: {
        resumen: { type: 'STRING' },
        balance: { type: 'STRING' },
        aciertos: { type: 'ARRAY', items: { type: 'STRING' } },
        plan_comida: {
            type: 'ARRAY',
            items: {
                type: 'OBJECT',
                properties: { momento: { type: 'STRING' }, sugerencia: { type: 'STRING' } },
                required: ['momento', 'sugerencia']
            }
        },
        plan_entrenamiento: { type: 'STRING' },
        plan_descanso: { type: 'STRING' }
    },
    required: ['resumen', 'balance', 'aciertos', 'plan_comida', 'plan_entrenamiento', 'plan_descanso']
};

const readReport = (content: Record<string, unknown>) => {
    if (typeof content.resumen !== 'string' || !Array.isArray(content.plan_comida)) throw new Error('Respuesta incompleta');
    return content;
};

Deno.serve(async (req: Request) => {
    if (req.method === 'OPTIONS') return preflight();
    if (req.method !== 'POST') return jsonResponse({ error: 'Método no permitido' }, 405);

    const supabase = userClient(req);
    const userId = await sessionUserId(req, supabase);
    if (!userId) return jsonResponse({ error: 'Debes iniciar sesión' }, 401);

    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) {
        logError('GEMINI_API_KEY no está configurada');
        return jsonResponse({ error: 'Servicio no configurado' }, 500);
    }

    let input: Record<string, unknown>;
    try {
        input = await req.json();
    } catch {
        return jsonResponse({ error: 'Cuerpo inválido' }, 400);
    }

    const day = typeof input.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.day) ? input.day : null;
    const gymAvailable = typeof input.gym_available === 'boolean' ? input.gym_available : null;
    const note = typeof input.tomorrow_note === 'string' ? input.tomorrow_note.trim().slice(0, MAX_NOTE_LENGTH) : '';
    const sleepHours = Number.isFinite(Number(input.sleep_hours)) && Number(input.sleep_hours) > 0 ? Number(input.sleep_hours) : null;
    const goals = {
        kcal: Number(input.goal_kcal) > 0 ? Number(input.goal_kcal) : null,
        proteina_g: Number(input.goal_protein_g) > 0 ? Number(input.goal_protein_g) : null
    };
    if (!day || gymAvailable === null) return jsonResponse({ error: 'Faltan el día o la disponibilidad para mañana' }, 400);

    const { data: zoneRow } = await supabase.from('profiles').select('timezone').eq('user_id', userId).maybeSingle();
    const zone = safeZone(zoneRow?.timezone);
    const startOf = (value: string) => instantAt(value, 0, zone).toISOString();
    const tomorrow = shiftDay(day, 1);
    const weekStart = shiftDay(day, -6);

    const [mealsResult, weightsResult, workoutsResult, profileResult, sleepResult] = await Promise.all([
        supabase
            .from('meals')
            .select('day, eaten_at, moment, description, kcal, protein_g')
            .is('deleted_at', null)
            .gte('day', weekStart)
            .lte('day', day)
            .order('eaten_at'),
        supabase
            .from('measurements')
            .select('value, measured_at')
            .eq('kind', 'weight')
            .is('deleted_at', null)
            .order('measured_at', { ascending: false })
            .limit(10),
        supabase
            .from('workouts')
            .select('started_at, ended_at, notes, workout_sets(reps, weight_kg, exercises(name))')
            .is('deleted_at', null)
            .is('workout_sets.deleted_at', null)
            .gte('started_at', startOf(shiftDay(day, -13)))
            .lt('started_at', startOf(tomorrow))
            .order('started_at', { ascending: false }),
        supabase.from('profiles').select('gym_days_per_week, sleep_goal_hours').eq('user_id', userId).maybeSingle(),
        supabase.from('sleep_logs').select('day, hours, quality').gte('day', weekStart).lte('day', day).order('day')
    ]);

    if (mealsResult.error || weightsResult.error || workoutsResult.error) {
        logError('Error leyendo datos:', mealsResult.error?.message, weightsResult.error?.message, workoutsResult.error?.message);
        return jsonResponse({ error: 'No se pudieron leer tus datos' }, 500);
    }

    // Sin sueño o sin metas el resumen sale igual, pero el fallo queda registrado.
    if (profileResult.error || sleepResult.error) logError('Resumen incompleto:', profileResult.error?.message, sleepResult.error?.message);

    const payload = buildPayload({
        day,
        zone,
        goals,
        gymAvailable,
        note,
        sleepHours,
        meals: mealsResult.data ?? [],
        weights: weightsResult.data ?? [],
        workouts: (workoutsResult.data ?? []) as unknown as WorkoutRow[],
        profile: profileResult.data,
        nights: sleepResult.data ?? []
    });

    const denied = await takeQuota(userId, 'resumen', logError);
    if (denied) return denied;

    const content = await askGemini({
        apiKey,
        system: SYSTEM_PROMPT,
        user: JSON.stringify(payload),
        schema: RESPONSE_SCHEMA,
        temperature: 0.4,
        maxOutputTokens: 2048,
        read: readReport,
        logError
    });
    if (!content) return jsonResponse({ error: 'No se pudo generar el resumen' }, 502);

    const { error: reportError } = await supabase.from('daily_reports').upsert(
        {
            user_id: userId,
            day,
            tomorrow_gym_available: gymAvailable,
            tomorrow_note: note || null,
            content,
            updated_at: new Date().toISOString()
        },
        { onConflict: 'user_id,day' }
    );
    if (reportError) {
        logError('No se guardó el resumen:', reportError.message);
        return jsonResponse({ error: 'No se pudo guardar el resumen' }, 500);
    }

    return jsonResponse({ day, tomorrow_gym_available: gymAvailable, tomorrow_note: note || null, content });
});
