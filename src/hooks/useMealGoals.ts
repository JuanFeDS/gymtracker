import { useCallback, useState } from 'react';
import { loadJSON, saveJSON } from '../utils/storage';

const STORAGE_KEY = 'mealGoals';

export type MealGoals = {
    kcal: number | null;
    proteinG: number | null;
};

export const PROVISIONAL_GOALS: MealGoals = { kcal: 2700, proteinG: 120 };

export const useMealGoals = () => {
    const [stored, setGoals] = useState<MealGoals | null>(() => loadJSON<MealGoals | null>(STORAGE_KEY, null));
    const isProvisional = stored === null || (stored.kcal === null && stored.proteinG === null);
    const goals = isProvisional ? PROVISIONAL_GOALS : (stored as MealGoals);

    const saveGoals = useCallback((next: MealGoals) => {
        setGoals(next);
        saveJSON(STORAGE_KEY, next);
    }, []);

    return { goals, saveGoals, isProvisional };
};
