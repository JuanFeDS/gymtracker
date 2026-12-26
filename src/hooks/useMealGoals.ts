import { useCallback, useEffect, useState } from 'react';
import { fetchDailyGoals, saveDailyGoals } from '../services/goalService';
import { loadJSON, saveJSON } from '../utils/storage';

export type MealGoals = {
    kcal: number | null;
    proteinG: number | null;
};

export const PROVISIONAL_GOALS: MealGoals = { kcal: 2700, proteinG: 120 };

const EMPTY_GOALS: MealGoals = { kcal: null, proteinG: null };

// Una copia local por cuenta: en un dispositivo compartido no se mezclan las metas.
const storageKey = (userId?: string) => `mealGoals:${userId ?? 'anonimo'}`;

export const useMealGoals = (userId?: string) => {
    const [state, setState] = useState(() => ({ owner: userId, value: loadJSON<MealGoals>(storageKey(userId), EMPTY_GOALS) }));
    const stored = state.owner === userId ? state.value : loadJSON<MealGoals>(storageKey(userId), EMPTY_GOALS);
    const isProvisional = stored.kcal === null && stored.proteinG === null;
    const goals = isProvisional ? PROVISIONAL_GOALS : stored;

    useEffect(() => {
        if (!userId) return;
        let cancelled = false;
        void (async () => {
            const result = await fetchDailyGoals(userId);
            if (cancelled || !result.success || !result.data) return;
            setState({ owner: userId, value: result.data });
            saveJSON(storageKey(userId), result.data);
        })();
        return () => {
            cancelled = true;
        };
    }, [userId]);

    const saveGoals = useCallback(
        async (next: MealGoals) => {
            if (!userId) return false;
            const result = await saveDailyGoals(userId, next.kcal, next.proteinG);
            if (!result.success) return false;
            setState({ owner: userId, value: next });
            saveJSON(storageKey(userId), next);
            return true;
        },
        [userId]
    );

    return { goals, saveGoals, isProvisional };
};
