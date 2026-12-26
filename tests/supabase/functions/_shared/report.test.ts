import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkIn, describe as summarize, errorReporter } from '../../../../supabase/functions/_shared/report';

const capture = () => {
    const fetcher = vi.fn().mockResolvedValue(new Response());
    vi.stubGlobal('fetch', fetcher);
    return () =>
        String(fetcher.mock.calls[0][1].body)
            .split('\n')
            .map((line) => JSON.parse(line));
};

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('informe de errores del servidor', () => {
    it('quita lo entrecomillado y los textos largos', () => {
        expect(summarize(['Falló:', 'invalid value "70 kilos"', 500, 'y'.repeat(200), { dato: 1 }])).toBe('Falló: invalid value "…" 500');
    });

    it('envía el error sin lo que va entre comillas', () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const lines = capture();
        errorReporter('estimate-meal')('Fallo:', 'columna "arepa" rara');
        expect(lines()[2].message).toBe('estimate-meal: Fallo: columna "…" rara');
    });

    it('no reporta desde la pila local', () => {
        const fetcher = vi.fn();
        vi.stubGlobal('fetch', fetcher);
        vi.stubGlobal('Deno', { env: { get: () => 'http://kong:8000' } });
        checkIn('avisos', '*/15 * * * *', true);
        expect(fetcher).not.toHaveBeenCalled();
    });

    it('reporta cada corrida del cron', () => {
        const lines = capture();
        checkIn('avisos', '*/15 * * * *', false);
        const [, header, item] = lines();
        expect(header).toEqual({ type: 'check_in' });
        expect(item).toMatchObject({ monitor_slug: 'avisos', status: 'error', monitor_config: { schedule: { value: '*/15 * * * *' } } });
    });
});
