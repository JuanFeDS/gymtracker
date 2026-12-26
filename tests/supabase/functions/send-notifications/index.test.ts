import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDatabase } from '../../../helpers/database';
import { environment, loadFunction, post } from '../../../helpers/edge';

const db = fakeDatabase();
const auth = { getUser: vi.fn() };
const rpc = vi.fn();
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ from: db.from, auth, rpc }) }));
const network = vi.fn();
const send = vi.hoisted(() => vi.fn());
vi.mock('../../../helpers/webpush', () => ({ default: { setVapidDetails: vi.fn(), sendNotification: send } }));
const web = { user_id: 'ana', platform: 'web', endpoint: 'https://push/1', p256dh: 'a', auth: 'b' };
const load = () => loadFunction(() => import('../../../../supabase/functions/send-notifications/index'));
const cron = { 'x-cron-secret': 'secreto' };

beforeEach(() => {
    db.reset();
    environment.VAPID_PRIVATE_KEY = 'privada';
    environment.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({ project_id: 'p', client_email: 'c', private_key: 'k' });
    db.answer('push_subscriptions', { data: [web] });
    db.answer('profiles', { data: [{ user_id: 'ana', timezone: 'America/Bogota' }] });
    db.answer('prompts', { data: [], count: 0 });
    db.answer('wellbeing_checks', { data: [] });
    rpc.mockResolvedValue({ data: true });
    auth.getUser.mockResolvedValue({ data: { user: { id: 'ana' } } });
    send.mockReset().mockResolvedValue(undefined);
    network.mockReset().mockResolvedValue(new Response('{}'));
    vi.stubGlobal('fetch', network);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe('salud', () => {
    const run = (ran: number, failure: number | null, copied = 60) => {
        const ago = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString();
        db.answer('job_runs', {
            data: [
                { job: 'avisos', ran_at: ago(ran), last_failure_at: failure === null ? null : ago(failure) },
                { job: 'copia', ran_at: ago(copied), last_failure_at: null }
            ]
        });
    };
    const check = async () => (await (await load())(new Request('http://local'))).status;

    it('responde bien solo con un cron reciente, sin fallos, con la copia al día y con credenciales', async () => {
        run(5, null);
        expect(await check()).toBe(200);
        run(60, null);
        expect(await check()).toBe(503);
        run(5, 30);
        expect(await check()).toBe(503);
        run(5, null, 31 * 60);
        expect(await check()).toBe(503);
        run(5, null);
        environment.FIREBASE_SERVICE_ACCOUNT = 'roto';
        expect(await check()).toBe(503);
    });
});

describe('envío', () => {
    it('rechaza un secreto falso, una petición sin sesión y una prueba sin destinatario', async () => {
        const handler = await load();
        rpc.mockResolvedValueOnce({ data: false });
        expect((await handler(post({}, cron))).status).toBe(401);
        auth.getUser.mockResolvedValueOnce({ data: { user: null } });
        expect((await handler(post({}))).status).toBe(401);
        expect((await handler(post({ test: true }, cron))).status).toBe(400);
    });

    it('una persona solo puede probarse a sí misma', async () => {
        const response = await (await load())(post({ test: true, user_id: 'beto' }));
        expect(await response.json()).toEqual({ sent: 1, failed: 0 });
        expect(db.used('push_subscriptions', 'eq')).toContainEqual(['user_id', 'ana']);
    });

    it('cuenta los fallos y borra los dispositivos que ya no existen', async () => {
        const handler = await load();
        send.mockRejectedValueOnce({ statusCode: 500 });
        expect(await (await handler(post({ test: true }))).json()).toEqual({ sent: 0, failed: 1 });
        send.mockRejectedValueOnce({ statusCode: 410 });
        await handler(post({ test: true }));
        expect(db.used('push_subscriptions', 'delete')).toHaveLength(1);
    });

    it('prefiere el aviso de Android sobre el de la web', async () => {
        db.answer('push_subscriptions', { data: [web, { ...web, platform: 'android', endpoint: 'token' }] });
        network.mockResolvedValue(new Response('{}', { status: 200 }));
        expect(await (await (await load())(post({ test: true }))).json()).toEqual({ sent: 1, failed: 0 });
        expect(send).not.toHaveBeenCalled();
        expect(String(network.mock.calls[0][0])).toContain('fcm.googleapis.com');
    });

    it('a lo largo de un día envía preguntas y cierre, y anota cada ejecución', async () => {
        const handler = await load();
        let sent = 0;
        for (let tick = 0; tick < 96; tick += 1) {
            vi.useFakeTimers({ toFake: ['Date'] });
            vi.setSystemTime(new Date(Date.UTC(2026, 11, 24, 5, tick * 15)));
            db.answer('prompts', { data: [], count: 0 });
            db.answer('meals', { count: 0 });
            db.answer('sleep_logs', { count: 0 });
            const insert = { data: { prompt_id: 'p1' }, count: 0 };
            db.answer('prompts', { data: [], count: 0 }, insert);
            sent += (await (await handler(post({}, cron))).json()).sent;
        }
        expect(sent).toBeGreaterThanOrEqual(4);
        expect(db.used('job_runs', 'upsert').length).toBe(96);
    });
});
