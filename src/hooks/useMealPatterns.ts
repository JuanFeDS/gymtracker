import { useEffect, useState } from 'react';
import { fetchMeals } from '../services/mealService';
import { findMealPatterns, type MealPattern } from '../utils/mealPatterns';
import { shiftLocalDate, toLocalDateString } from '../utils/date';

const HISTORY_DAYS = 60;

export const useMealPatterns = (userId: string | undefined, version: number) => {
    const [patterns, setPatterns] = useState<MealPattern[]>([]);

    useEffect(() => {
        if (!userId) return;
        let cancelled = false;
        void (async () => {
            const today = toLocalDateString();
            const result = await fetchMeals(userId, shiftLocalDate(today, -HISTORY_DAYS), today);
            if (!cancelled) setPatterns(findMealPatterns(result.data ?? [], 1));
        })();
        return () => {
            cancelled = true;
        };
    }, [userId, version]);

    return patterns;
};
