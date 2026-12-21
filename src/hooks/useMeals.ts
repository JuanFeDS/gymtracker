import { useCallback, useEffect, useState } from 'react';
import type { Meal, MealEstimate, MealInput } from '../types';
import {
    addRemoteMeal,
    correctRemoteMeal,
    deleteRemoteMeal,
    estimateMeal,
    fetchMeals
} from '../services/mealService';

export const useMeals = (userId: string | undefined, date: string) => {
    const [meals, setMeals] = useState<Meal[]>([]);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [estimateFailed, setEstimateFailed] = useState(false);

    useEffect(() => {
        if (!userId) {
            return;
        }
        let cancelled = false;

        (async () => {
            setLoading(true);
            const result = await fetchMeals(userId, date, date);
            if (!cancelled) {
                if (result.success) {
                    setMeals(result.data || []);
                    setError(null);
                } else {
                    setError(result.error || 'No se pudieron cargar las comidas.');
                }
                setLoading(false);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [userId, date]);

    const addMeal = useCallback(async (input: MealInput, knownEstimate?: MealEstimate) => {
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

        const estimation = knownEstimate
            ? { success: true, data: knownEstimate }
            : await estimateMeal(input.description);
        setEstimateFailed(!estimation.success);

        const result = await addRemoteMeal(userId, input, estimation.success ? estimation.data! : null);
        setSaving(false);

        if (!result.success || !result.data) {
            setError(result.error || 'No se pudo guardar la comida.');
            return false;
        }

        const saved = result.data;
        if (saved.date === date) {
            setMeals(prev => [...prev.filter(meal => meal.id !== saved.id), saved]);
        }
        return true;
    }, [userId, date]);

    const correctMeal = useCallback(async (mealId: string, correction: { kcal: number; proteinG: number }) => {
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
        setMeals(prev => prev.map(meal => (meal.id === mealId ? updated : meal)));
        return true;
    }, [userId]);

    const deleteMeal = useCallback(async (mealId: string) => {
        if (!userId) {
            return false;
        }
        setError(null);
        const result = await deleteRemoteMeal(userId, mealId);
        if (!result.success) {
            setError(result.error || 'No se pudo eliminar la comida.');
            return false;
        }
        setMeals(prev => prev.filter(meal => meal.id !== mealId));
        return true;
    }, [userId]);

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
        correctMeal,
        deleteMeal,
        loading,
        saving,
        estimateFailed,
        error
    };
};
