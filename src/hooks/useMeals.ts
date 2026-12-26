import { useCallback, useEffect, useState } from 'react';
import type { Meal, MealEstimate, MealInput } from '../types';
import { addRemoteMeal, addRemoteMeals, correctRemoteMeal, deleteRemoteMeal, estimateMeal, fetchMeals } from '../services/mealService';

export const useMeals = (userId: string | undefined, date: string) => {
    const key = `${userId}|${date}`;
    const [loaded, setLoaded] = useState<{ key: string; meals: Meal[] }>({ key, meals: [] });
    const meals = loaded.key === key ? loaded.meals : [];
    const [attempt, setAttempt] = useState(0);
    const [loadError, setLoadError] = useState<{ key: string; message: string } | null>(null);
    const setMeals = useCallback(
        (change: (previous: Meal[]) => Meal[]) => {
            setLoaded((prev) => (prev.key === key ? { key, meals: change(prev.meals) } : prev));
        },
        [key]
    );
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [estimateError, setEstimateError] = useState<string | null>(null);

    useEffect(() => {
        if (!userId) {
            return;
        }
        let cancelled = false;

        void (async () => {
            setLoading(true);
            const result = await fetchMeals(userId, date, date);
            if (!cancelled) {
                setLoaded({ key, meals: result.success ? result.data || [] : [] });
                setLoadError(result.success ? null : { key, message: result.error || 'No se pudieron cargar las comidas.' });
                setError(null);
                setLoading(false);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [userId, date, key, attempt]);

    const addMeal = useCallback(
        async (input: MealInput, knownEstimate?: MealEstimate) => {
            if (!userId) {
                setError('Debes iniciar sesión para registrar comidas.');
                return false;
            }
            if (!input.description.trim()) {
                setError('Describe lo que comiste.');
                return false;
            }

            setSaving(true);
            setError(null);

            const estimation = knownEstimate ? { success: true, data: knownEstimate } : await estimateMeal(input.description);
            // El servidor explica por qué (por ejemplo, el límite del día): se muestra tal cual.
            setEstimateError(estimation.success ? null : ('error' in estimation && estimation.error) || 'No se pudo estimar.');

            const result = await addRemoteMeal(userId, input, estimation.success ? estimation.data! : null);
            setSaving(false);

            if (!result.success || !result.data) {
                setError(result.error || 'No se pudo guardar la comida.');
                return false;
            }

            const saved = result.data;
            if (saved.date === date) {
                setMeals((prev) => [...prev.filter((meal) => meal.id !== saved.id), saved]);
            }
            return true;
        },
        [userId, date, setMeals]
    );

    const addKnownMeals = useCallback(
        async (entries: Array<{ input: MealInput; estimate: MealEstimate }>) => {
            if (!userId) return false;
            setSaving(true);
            setError(null);
            const result = await addRemoteMeals(userId, entries);
            setSaving(false);
            if (!result.success || !result.data) {
                setError(result.error || 'No se pudieron guardar las comidas.');
                return false;
            }
            const saved = result.data.filter((meal) => meal.date === date);
            setMeals((prev) => [...prev, ...saved]);
            return true;
        },
        [userId, date, setMeals]
    );

    const correctMeal = useCallback(
        async (mealId: string, correction: { kcal: number; proteinG: number }) => {
            if (!userId) {
                return false;
            }
            setError(null);
            const result = await correctRemoteMeal(userId, mealId, correction);
            if (!result.success || !result.data) {
                setError(result.error || 'No se pudo corregir la comida.');
                return false;
            }
            const updated = result.data;
            setMeals((prev) => prev.map((meal) => (meal.id === mealId ? updated : meal)));
            return true;
        },
        [userId, setMeals]
    );

    const deleteMeal = useCallback(
        async (mealId: string) => {
            if (!userId) {
                return false;
            }
            setError(null);
            const result = await deleteRemoteMeal(userId, mealId);
            if (!result.success) {
                setError(result.error || 'No se pudo eliminar la comida.');
                return false;
            }
            setMeals((prev) => prev.filter((meal) => meal.id !== mealId));
            return true;
        },
        [userId, setMeals]
    );

    const totals = meals.reduce(
        (acc, meal) => ({
            kcal: acc.kcal + (meal.kcal ?? 0),
            proteinG: acc.proteinG + (meal.proteinG ?? 0)
        }),
        { kcal: 0, proteinG: 0 }
    );

    return {
        meals,
        totals,
        addMeal,
        addKnownMeals,
        correctMeal,
        deleteMeal,
        loading,
        saving,
        estimateError,
        error,
        loadError: loadError?.key === key ? loadError.message : null,
        reload: () => setAttempt((value) => value + 1)
    };
};
