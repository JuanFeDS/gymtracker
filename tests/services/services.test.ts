import { TERMS_VERSION } from '../../src/constants';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const invoke = vi.fn();
const rpc = vi.fn();
vi.mock('../../src/services/supabaseClient', () => ({ supabase: { functions: { invoke }, rpc } }));

const { estimateMeal } = await import('../../src/services/mealService');
const { deleteAccount } = await import('../../src/services/authService');
const { acceptTerms } = await import('../../src/services/consentService');

beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    invoke.mockReset();
    rpc.mockReset();
});

describe('estimateMeal', () => {
    it('devuelve la estimación válida', async () => {
        invoke.mockResolvedValue({ data: { kcal: 400, protein_g: 30, items: ['arroz'] }, error: null });
        expect(await estimateMeal('arroz')).toEqual({ success: true, data: { kcal: 400, proteinG: 30, items: ['arroz'] } });
    });

    it('rechaza números imposibles', async () => {
        invoke.mockResolvedValue({ data: { kcal: -1, protein_g: 30 }, error: null });
        expect((await estimateMeal('arroz')).success).toBe(false);
    });

    it('avisa cuando se acaba el cupo', async () => {
        invoke.mockResolvedValue({ data: null, error: { message: 'x', context: { status: 429 } } });
        expect((await estimateMeal('arroz')).error).toContain('límite');
    });
});

describe('cuenta', () => {
    it('solo da por borrada la cuenta si el servidor lo confirma', async () => {
        invoke.mockResolvedValue({ data: { deleted: true }, error: null });
        expect((await deleteAccount()).success).toBe(true);
        invoke.mockResolvedValue({ data: {}, error: null });
        expect((await deleteAccount()).success).toBe(false);
    });

    it('registra la versión de la política aceptada', async () => {
        rpc.mockResolvedValue({ error: null });
        expect((await acceptTerms()).success).toBe(true);
        expect(rpc).toHaveBeenCalledWith('accept_terms', { version: TERMS_VERSION });
    });
});
