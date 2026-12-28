import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDatabase } from '../../helpers/database';
import { environment, gemini, loadFunction, post, session } from '../../helpers/edge';

const db = fakeDatabase();
const auth = { getUser: vi.fn(), admin: { deleteUser: vi.fn() } };
const rpc = vi.fn();
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ from: db.from, auth, rpc }) }));
const network = vi.fn();

beforeEach(() => {
    db.reset();
    environment.GEMINI_API_KEY = 'clave';
    auth.getUser.mockResolvedValue({ data: { user: { id: 'ana' } }, error: null });
    auth.admin.deleteUser.mockResolvedValue({ error: null });
    rpc.mockResolvedValue({ data: 'ok', error: null });
    network.mockReset().mockResolvedValue(new Response('{}'));
    vi.stubGlobal('fetch', network);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => vi.unstubAllGlobals());

const estimate = () => loadFunction(() => import('../../../supabase/functions/estimate-meal/index'));
const goals = () => loadFunction(() => import('../../../supabase/functions/suggest-goals/index'));
const report = () => loadFunction(() => import('../../../supabase/functions/daily-report/index'));
const removal = () => loadFunction(() => import('../../../supabase/functions/delete-account/index'));

describe('estimate-meal', () => {
    it('exige una sesión de persona, no la llave pública', async () => {
        const handler = await estimate();
        auth.getUser.mockResolvedValueOnce({ data: { user: null }, error: {} });
        expect((await handler(post({ description: 'arepa' }, session('anon')))).status).toBe(401);
        expect((await handler(new Request('http://local', { method: 'GET' }))).status).toBe(405);
        expect((await handler(new Request('http://local', { method: 'OPTIONS' }))).status).toBe(204);
    });

    it('suma los alimentos', async () => {
        network.mockResolvedValue(
            gemini({
                items: [
                    { name: 'arepa', kcal: 200, protein_g: 4 },
                    { name: 'huevo', kcal: 90, protein_g: 6 }
                ]
            })
        );
        const response = await (await estimate())(post({ description: 'arepa y huevo' }, session()));
        expect(await response.json()).toMatchObject({ kcal: 290, protein_g: 10 });
    });

    it('no llama al modelo sin cupo ni con una descripción vacía', async () => {
        const handler = await estimate();
        expect((await handler(post({ description: ' ' }, session()))).status).toBe(400);
        rpc.mockResolvedValue({ data: 'user' });
        expect((await handler(post({ description: 'arepa' }, session()))).status).toBe(429);
        expect(network).not.toHaveBeenCalled();
    });

    it('no confunde un fallo al revisar el cupo con un cupo agotado', async () => {
        rpc.mockResolvedValue({ data: null, error: { message: 'permission denied' } });
        expect((await (await estimate())(post({ description: 'arepa' }, session()))).status).toBe(500);
        expect(String(network.mock.calls.at(-1)![0])).toContain('ingest.us.sentry.io');
    });

    it('avisa cuando el cupo global se acerca al tope y deja pasar', async () => {
        rpc.mockResolvedValue({ data: 'near', error: null });
        network.mockImplementation(async (url) => (String(url).includes('sentry') ? new Response('{}') : gemini({ items: [] })));
        expect((await (await estimate())(post({ description: 'arepa' }, session()))).status).toBe(200);
        expect(network.mock.calls.some(([url]) => String(url).includes('ingest.us.sentry.io'))).toBe(true);
        expect(rpc).toHaveBeenCalledWith('consume_ai_quota_for', { target: 'ana', quota_kind: 'comida' });
    });

    it('reintenta una vez si el modelo está saturado', async () => {
        network
            .mockResolvedValueOnce(new Response('saturado', { status: 503 }))
            .mockResolvedValueOnce(gemini({ items: [{ name: 'arepa', kcal: 200, protein_g: 4 }] }));
        const response = await (await estimate())(post({ description: 'arepa' }, session()));
        expect(await response.json()).toMatchObject({ kcal: 200 });
        expect(network).toHaveBeenCalledTimes(2);
    });

    it('avisa a Sentry cuando el modelo falla', async () => {
        network.mockResolvedValueOnce(new Response('x'.repeat(500), { status: 500 }));
        expect((await (await estimate())(post({ description: 'arepa' }, session()))).status).toBe(502);
        const [url, options] = network.mock.calls.at(-1)!;
        expect(String(url)).toContain('ingest.us.sentry.io');
        expect(options.body).not.toContain('xxxx');
    });

    it('no copia a Sentry el texto de una respuesta mal formada', async () => {
        network.mockResolvedValueOnce(
            new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"name":"arepa" x' }] } }] }))
        );
        expect((await (await estimate())(post({ description: 'arepa' }, session()))).status).toBe(502);
        const sent = network.mock.calls.at(-1)![1].body;
        expect(sent).toContain('SyntaxError');
        expect(sent).not.toContain('arepa');
    });
});

describe('suggest-goals', () => {
    const body = { goal_type: 'subir', height_cm: 175, birth_year: 2000, sex: 'hombre' };

    it('pide el peso antes de calcular', async () => {
        db.answer('measurements', { data: [] });
        expect((await (await goals())(post(body, session()))).status).toBe(422);
    });

    it('limita la propuesta a valores razonables', async () => {
        db.answer('measurements', { data: [{ value: 70 }] });
        network.mockResolvedValue(gemini({ kcal: 99999, protein_g: 140, explicacion: 'x', advertencia: '' }));
        expect(await (await (await goals())(post(body, session()))).json()).toMatchObject({ kcal: 6000, protein_g: 140 });
    });

    it('rechaza un objetivo desconocido y una respuesta incompleta', async () => {
        const handler = await goals();
        expect((await handler(post({}, session()))).status).toBe(400);
        db.answer('measurements', { data: [{ value: 70 }] });
        network.mockResolvedValueOnce(gemini({ kcal: 'mucho' }));
        expect((await handler(post(body, session()))).status).toBe(502);
    });
});

describe('daily-report', () => {
    const body = { day: '2026-12-24', gym_available: true, goal_kcal: 2500 };

    beforeEach(() => {
        db.answer('profiles', { data: { timezone: 'America/Bogota', gym_days_per_week: 3, sleep_goal_hours: 7.5 } });
        db.answer('meals', {
            data: [
                { day: '2026-12-24', eaten_at: '2026-12-24T13:00:00Z', moment: 'desayuno', description: 'arepa', kcal: 300, protein_g: 10 }
            ]
        });
        db.answer('measurements', { data: [{ value: 70, measured_at: '2026-12-24T12:00:00Z' }] });
        db.answer('workouts', {
            data: [
                {
                    started_at: '2026-12-23T12:00:00Z',
                    notes: null,
                    workout_sets: [{ reps: 8, weight_kg: 60, exercises: { name: 'Sentadilla' } }]
                }
            ]
        });
        db.answer('sleep_logs', { data: [{ day: '2026-12-24', hours: 7, quality: 4 }] });
        db.answer('daily_reports', { error: null });
    });

    it('envía al modelo la hora local y omite las series borradas', async () => {
        network.mockResolvedValue(gemini({ resumen: 'bien', plan_comida: [] }));
        const response = await (await report())(post(body, session()));
        expect(response.status).toBe(200);
        const sent = JSON.parse(JSON.parse(network.mock.calls[0][1].body).contents[0].parts[0].text);
        expect(sent.comidas_de_hoy[0].hora).toBe('08:00');
        expect(sent.entrenamientos_ultimos_14_dias[0].ejercicios).toEqual({ Sentadilla: ['8x60kg'] });
        expect(db.used('workouts', 'is')).toContainEqual(['workout_sets.deleted_at', null]);
    });

    it('distingue entradas malas, falta de cupo y errores de lectura', async () => {
        const handler = await report();
        expect((await handler(post({ day: 'ayer' }, session()))).status).toBe(400);
        rpc.mockResolvedValueOnce({ data: 'full' });
        expect((await handler(post(body, session()))).status).toBe(429);
        db.answer('meals', { error: { message: 'caída' } });
        expect((await handler(post(body, session()))).status).toBe(500);
    });
});

describe('delete-account', () => {
    it('borra solo la cuenta de la sesión', async () => {
        const response = await (await removal())(post({ user_id: 'beto' }, session()));
        expect(await response.json()).toEqual({ deleted: true });
        expect(auth.admin.deleteUser).toHaveBeenCalledWith('ana');
    });

    it('no borra sin sesión y reporta el fallo', async () => {
        const handler = await removal();
        auth.getUser.mockResolvedValueOnce({ data: { user: null }, error: {} });
        expect((await handler(post({}, session()))).status).toBe(401);
        auth.admin.deleteUser.mockResolvedValue({ error: { message: 'no' } });
        expect((await handler(post({}, session()))).status).toBe(500);
    });
});
