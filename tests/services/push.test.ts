// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDatabase } from '../helpers/database';

const database = fakeDatabase();
const invoke = vi.fn();
const native = { value: false };
const plugin = {
    createChannel: vi.fn(),
    register: vi.fn(),
    unregister: vi.fn(),
    checkPermissions: vi.fn(),
    requestPermissions: vi.fn(),
    addListener: vi.fn()
};

vi.mock('../../src/services/supabaseClient', () => ({ supabase: { from: database.from, functions: { invoke } } }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => native.value } }));
vi.mock('@capacitor/push-notifications', () => ({ PushNotifications: plugin }));

const subscription = {
    endpoint: 'https://fcm.googleapis.com/abc',
    unsubscribe: vi.fn(),
    toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/abc', keys: { p256dh: 'a', auth: 'b' } })
};
const pushManager = { getSubscription: vi.fn(), subscribe: vi.fn() };

// Cada plataforma se decide al importar el módulo.
const load = async (isNative: boolean) => {
    native.value = isNative;
    vi.resetModules();
    return import('../../src/services/pushService');
};

beforeEach(() => {
    database.reset();
    vi.clearAllMocks();
    localStorage.clear();
    Object.defineProperty(navigator, 'serviceWorker', {
        configurable: true,
        value: { getRegistration: vi.fn().mockResolvedValue({ pushManager }) }
    });
    vi.stubGlobal('PushManager', class {});
    vi.stubGlobal('Notification', { permission: 'granted', requestPermission: vi.fn().mockResolvedValue('granted') });
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    pushManager.getSubscription.mockResolvedValue(null);
    pushManager.subscribe.mockResolvedValue(subscription);
});

describe('avisos en la web', () => {
    it('lee el estado, activa y guarda el dispositivo', async () => {
        const push = await load(false);
        expect(await push.getPushState()).toBe('off');
        expect(await push.enablePush('ana')).toBe('on');
        expect(database.used('push_subscriptions', 'upsert')[0][0]).toMatchObject({ user_id: 'ana', endpoint: subscription.endpoint });
    });

    it('avisa si no se pudo guardar y respeta el permiso negado', async () => {
        const push = await load(false);
        database.answer('push_subscriptions', { error: { message: 'x' } });
        await expect(push.enablePush('ana')).rejects.toThrow('No se pudo guardar');
        vi.stubGlobal('Notification', { permission: 'denied', requestPermission: vi.fn().mockResolvedValue('denied') });
        expect(await push.getPushState()).toBe('denied');
        expect(await push.enablePush('ana')).toBe('denied');
    });

    it('desactiva y prueba el envío', async () => {
        const push = await load(false);
        pushManager.getSubscription.mockResolvedValue(subscription);
        expect(await push.disablePush()).toBe('off');
        expect(subscription.unsubscribe).toHaveBeenCalled();
        invoke.mockResolvedValue({ data: { sent: 1 }, error: null });
        expect(await push.sendTestPush()).toBe(true);
    });
});

describe('avisos en Android', () => {
    beforeEach(() => {
        const listeners: Record<string, (value: unknown) => void> = {};
        plugin.addListener.mockImplementation((event: string, listener: (value: unknown) => void) => {
            listeners[event] = listener;
            return Promise.resolve();
        });
        plugin.register.mockImplementation(() => listeners.registration({ value: 'token-1' }));
        plugin.requestPermissions.mockResolvedValue({ receive: 'granted' });
        plugin.checkPermissions.mockResolvedValue({ receive: 'granted' });
    });

    it('registra el celular, informa el estado y lo da de baja', async () => {
        const push = await load(true);
        expect(await push.getPushState()).toBe('off');
        expect(await push.enablePush('ana')).toBe('on');
        expect(database.used('push_subscriptions', 'upsert')[0][0]).toMatchObject({ endpoint: 'token-1', platform: 'android' });
        expect(await push.getPushState()).toBe('on');
        expect(await push.disablePush()).toBe('off');
        expect(plugin.unregister).toHaveBeenCalled();
    });

    it('no registra sin permiso', async () => {
        const push = await load(true);
        plugin.requestPermissions.mockResolvedValue({ receive: 'denied' });
        expect(await push.enablePush('ana')).toBe('denied');
        expect(plugin.register).not.toHaveBeenCalled();
    });
});
