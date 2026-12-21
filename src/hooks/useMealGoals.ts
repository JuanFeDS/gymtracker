import { useCallback, useEffect, useState } from 'react';
import { fetchDailyGoals, saveDailyGoals } from '../services/goalService';
import { loadJSON, saveJSON } from '../utils/storage';

const STORAGE_KEY = 'mealGoals';

export type MealGoals = {
    kcal: number | null;
    proteinG: number | null;
};

export const PROVISIONAL_GOALS: MealGoals = { kcal: 2700, proteinG: 120 };

const EMPTY_GOALS: MealGoals = { kcal: null, proteinG: null };

export const useMealGoals = (userId?: string) => {
    const [stored, setStored] = useState<MealGoals>(() => loadJSON<MealGoals>(STORAGE_KEY, EMPTY_GOALS));
    const isProvisional = stored.kcal === null && stored.proteinG === null;
    const goals = isProvisional ? PROVISIONAL_GOALS : stored;

    useEffect(() => {
        if (!userId) return;
        let cancelled = false;
        (async () => {
            const result = await fetchDailyGoals(userId);
            if (cancelled || !result.success || !result.data) return;
            const local = loadJSON<MealGoals>(STORAGE_KEY, EMPTY_GOALS);
            const serverEmpty = result.data.kcal === null && result.data.proteinG === null;
            if (serverEmpty && (local.kcal !== null || local.proteinG !== null)) {
                await saveDailyGoals(userId, local.kcal, local.proteinG);
                return;
            }
            setStored(result.data);
            saveJSON(STORAGE_KEY, result.data);
        })();
        return () => {
            cancelled = true;
        };
    }, [userId]);

    const saveGoals = useCallback((next: MealGoals) => {
        setStored(next);
        saveJSON(STORAGE_KEY, next);
        if (userId) void saveDailyGoals(userId, next.kcal, next.proteinG);
    }, [userId]);

    return { goals, saveGoals, isProvisional };
};
