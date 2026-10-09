import { useCallback, useState } from 'react';
import { loadJSON, saveJSON } from '../utils/storage';

const STORAGE_KEY = 'mealGoals';

export type MealGoals = {
    kcal: number | null;
    proteinG: number | null;
};

const EMPTY_GOALS: MealGoals = { kcal: null, proteinG: null };

export const useMealGoals = () => {
    const [goals, setGoals] = useState<MealGoals>(() => loadJSON<MealGoals>(STORAGE_KEY, EMPTY_GOALS));

    const saveGoals = useCallback((next: MealGoals) => {
        setGoals(next);
        saveJSON(STORAGE_KEY, next);
    }, []);

    return { goals, saveGoals };
};
