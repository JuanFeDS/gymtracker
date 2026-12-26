// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const weights = { fetch: vi.fn(), add: vi.fn(), remove: vi.fn() };
const goals = { fetch: vi.fn(), save: vi.fn() };
const meals = { fetch: vi.fn(), add: vi.fn(), estimate: vi.fn(), correct: vi.fn(), remove: vi.fn() };
vi.mock('../../src/services/weightService', () => ({
    fetchWeightLogs: weights.fetch,
    addRemoteWeightLog: weights.add,
    deleteRemoteWeightLog: weights.remove
}));
vi.mock('../../src/services/goalService', () => ({ fetchDailyGoals: goals.fetch, saveDailyGoals: goals.save }));
vi.mock('../../src/services/mealService', () => ({
    fetchMeals: meals.fetch,
    addRemoteMeal: meals.add,
    estimateMeal: meals.estimate,
    correctRemoteMeal: meals.correct,
    deleteRemoteMeal: meals.remove
}));

const { useWeightLogs } = await import('../../src/hooks/useWeightLogs');
const { useMealGoals, PROVISIONAL_GOALS } = await import('../../src/hooks/useMealGoals');
const { useMeals } = await import('../../src/hooks/useMeals');

beforeEach(() => {
    [weights, goals, meals].forEach((group) => Object.values(group).forEach((mock) => mock.mockReset()));
    localStorage.clear();
});
afterEach(cleanup);

describe('peso', () => {
    it('no muestra los registros de una cuenta a la siguiente', async () => {
        weights.fetch.mockResolvedValueOnce({ success: true, data: [{ id: '1', date: '2026-12-24', weight: 70 }] });
        weights.fetch.mockReturnValue(new Promise(() => undefined));
        const { result, rerender } = renderHook(({ user }) => useWeightLogs(user), { initialProps: { user: 'ana' as string | undefined } });
        await waitFor(() => expect(result.current.logs).toHaveLength(1));

        rerender({ user: undefined });
        expect(result.current.logs).toEqual([]);
        rerender({ user: 'beto' });
        expect(result.current.logs).toEqual([]);
    });

    it('avisa cuando el guardado falla', async () => {
        weights.fetch.mockResolvedValue({ success: true, data: [] });
        weights.add.mockResolvedValue({ success: false, error: 'sin red' });
        const { result } = renderHook(() => useWeightLogs('ana'));
        await act(async () => expect(await result.current.addLog(70)).toEqual({ success: false, error: 'sin red' }));
        expect(result.current.logs).toEqual([]);
    });

    it('distingue un fallo de carga de no tener registros', async () => {
        weights.fetch.mockResolvedValue({ success: false, error: 'sin red' });
        const { result } = renderHook(() => useWeightLogs('ana'));
        await waitFor(() => expect(result.current.loadError).toBe('sin red'));
    });
});

describe('peso escrito a mano', () => {
    it('valida antes de guardar y acepta coma', async () => {
        weights.fetch.mockResolvedValue({ success: true, data: [] });
        weights.add.mockResolvedValue({ success: true, data: { id: '2', date: '2026-12-24', weight: 70.4 } });
        const { result } = renderHook(() => useWeightLogs('ana'));
        for (const value of ['', '0', 'abc', '900'])
            await act(async () => expect((await result.current.addFromInput(value)).success).toBe(false));
        expect(weights.add).not.toHaveBeenCalled();
        await act(async () => expect((await result.current.addFromInput('70,4')).success).toBe(true));
        expect(weights.add).toHaveBeenCalledWith('ana', 70.4);
    });
});

describe('metas', () => {
    it('no copia las metas de otra cuenta ni las sube', async () => {
        localStorage.setItem('mealGoals', JSON.stringify({ kcal: 1800, proteinG: 90 }));
        localStorage.setItem('mealGoals:ana', JSON.stringify({ kcal: 2000, proteinG: 100 }));
        goals.fetch.mockResolvedValue({ success: true, data: { kcal: null, proteinG: null } });
        const { result } = renderHook(() => useMealGoals('beto'));
        await waitFor(() => expect(goals.fetch).toHaveBeenCalled());
        expect(result.current.goals).toEqual(PROVISIONAL_GOALS);
        expect(goals.save).not.toHaveBeenCalled();
    });

    it('conserva la meta anterior si no se pudo guardar', async () => {
        goals.fetch.mockResolvedValue({ success: true, data: { kcal: 2000, proteinG: 100 } });
        goals.save.mockResolvedValue({ success: false });
        const { result } = renderHook(() => useMealGoals('ana'));
        await waitFor(() => expect(result.current.goals.kcal).toBe(2000));
        await act(async () => expect(await result.current.saveGoals({ kcal: 2500, proteinG: 130 })).toBe(false));
        expect(result.current.goals.kcal).toBe(2000);
    });
});

describe('comidas', () => {
    const meal = {
        id: 'm1',
        date: '2026-12-24',
        time: '08:00',
        moment: 'desayuno',
        description: 'arepa',
        kcal: 300,
        proteinG: 10,
        isEstimated: true
    };

    it('no deja las comidas de un día bajo la fecha de otro que no cargó', async () => {
        meals.fetch.mockResolvedValueOnce({ success: true, data: [meal] });
        meals.fetch.mockResolvedValue({ success: false, error: 'sin red' });
        const { result, rerender } = renderHook(({ day }) => useMeals('ana', day), { initialProps: { day: '2026-12-24' } });
        await waitFor(() => expect(result.current.totals.kcal).toBe(300));

        rerender({ day: '2026-12-23' });
        expect(result.current.meals).toEqual([]);
        await waitFor(() => expect(result.current.loadError).toBe('sin red'));
    });

    it('registra una comida con su estimación', async () => {
        meals.fetch.mockResolvedValue({ success: true, data: [] });
        meals.estimate.mockResolvedValue({ success: true, data: { kcal: 300, proteinG: 10, items: [] } });
        meals.add.mockResolvedValue({ success: true, data: meal });
        const { result } = renderHook(() => useMeals('ana', '2026-12-24'));
        await waitFor(() => expect(result.current.loading).toBe(false));
        await act(async () =>
            expect(await result.current.addMeal({ date: '2026-12-24', time: '08:00', moment: 'desayuno', description: 'arepa' })).toBe(true)
        );
        expect(result.current.totals).toEqual({ kcal: 300, proteinG: 10 });
    });

    it('corrige y borra, y conserva la comida si el servidor falla', async () => {
        meals.fetch.mockResolvedValue({ success: true, data: [meal] });
        meals.correct.mockResolvedValueOnce({ success: false }).mockResolvedValue({ success: true, data: { ...meal, kcal: 500 } });
        meals.remove.mockResolvedValueOnce({ success: false }).mockResolvedValue({ success: true });
        const { result } = renderHook(() => useMeals('ana', '2026-12-24'));
        await waitFor(() => expect(result.current.totals.kcal).toBe(300));

        await act(async () => expect(await result.current.correctMeal('m1', { kcal: 500, proteinG: 10 })).toBe(false));
        expect(result.current.totals.kcal).toBe(300);
        await act(async () => expect(await result.current.correctMeal('m1', { kcal: 500, proteinG: 10 })).toBe(true));
        expect(result.current.totals.kcal).toBe(500);
        await act(async () => expect(await result.current.deleteMeal('m1')).toBe(false));
        expect(result.current.meals).toHaveLength(1);
        await act(async () => expect(await result.current.deleteMeal('m1')).toBe(true));
        expect(result.current.meals).toEqual([]);
    });

    it('avisa sin sesión o sin descripción', async () => {
        const { result } = renderHook(() => useMeals(undefined, '2026-12-24'));
        await act(async () =>
            expect(await result.current.addMeal({ date: '2026-12-24', time: '08:00', moment: 'desayuno', description: 'arepa' })).toBe(
                false
            )
        );
        expect(result.current.error).toContain('iniciar sesión');
        await act(async () => expect(await result.current.correctMeal('m1', { kcal: 1, proteinG: 1 })).toBe(false));
        await act(async () => expect(await result.current.deleteMeal('m1')).toBe(false));
    });
});
