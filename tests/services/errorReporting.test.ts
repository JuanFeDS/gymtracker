import { afterEach, describe, expect, it, vi } from 'vitest';

const sentry = { init: vi.fn(), captureException: vi.fn(), captureMessage: vi.fn(), browserTracingIntegration: vi.fn() };
vi.mock('@sentry/react', () => sentry);

const load = async (dsn: string) => {
    vi.resetModules();
    vi.stubEnv('VITE_SENTRY_DSN', dsn);
    return import('../../src/services/errorReporting');
};

afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    Object.values(sentry).forEach((mock) => mock.mockReset());
});

describe('informe de errores', () => {
    it('no hace nada sin dirección de Sentry', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const { initErrorReporting, logError } = await load('');
        initErrorReporting();
        logError('falló');
        expect(sentry.init).not.toHaveBeenCalled();
        expect(sentry.captureMessage).not.toHaveBeenCalled();
    });

    it('quita la persona y las consultas antes de enviar', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const { initErrorReporting, logError } = await load('https://clave@sentry.example.test/1');
        initErrorReporting();
        const options = sentry.init.mock.calls[0][0];
        expect(options.beforeBreadcrumb()).toBeNull();
        for (const send of [options.beforeSend, options.beforeSendTransaction]) {
            expect(send({ user: { id: 'ana' }, message: 'https://x.test/a?pulso=animo' })).toEqual({ message: 'https://x.test/a' });
        }

        logError('con error', new Error('x'));
        logError('con texto', 'detalle');
        expect(sentry.captureException).toHaveBeenCalledOnce();
        expect(sentry.captureMessage).toHaveBeenCalledWith('con texto detalle', 'error');
    });
});
