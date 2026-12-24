import { describe, expect, it } from 'vitest';
import { describe as summarize } from '../../../../supabase/functions/_shared/report';

describe('informe de errores del servidor', () => {
    it('quita lo entrecomillado y los textos largos', () => {
        expect(summarize(['Falló:', 'invalid value "70 kilos"', 500, 'y'.repeat(200), { dato: 1 }])).toBe('Falló: invalid value "…" 500');
    });
});
