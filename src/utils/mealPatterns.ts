import type { Meal, MealMoment } from '../types';
import { DAY_CUTOFF_HOUR } from './date';

export const MIN_REPEATS = 3;
export const MAX_SUGGESTIONS = 4;

export type MealPattern = {
    key: string;
    description: string;
    moment: MealMoment;
    kcal: number;
    proteinG: number;
    count: number;
    averageHour: number;
};

export const normalizeMealText = (text: string) =>
    text
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

const hourOf = (meal: Meal) => {
    const [hours, minutes] = (meal.time ?? '12:00').split(':').map(Number);
    // La madrugada cuenta como final del día, para que las 23:30 y las 00:30 queden juntas.
    return (hours < DAY_CUTOFF_HOUR ? hours + 24 : hours) + minutes / 60;
};

const mostCommon = <T>(values: T[]) => {
    const counts = new Map<T, number>();
    values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));
    return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
};

export const findMealPatterns = (meals: Meal[], minRepeats: number = MIN_REPEATS): MealPattern[] => {
    const groups = new Map<string, Meal[]>();
    meals
        .filter((meal) => meal.kcal !== null && meal.proteinG !== null)
        .forEach((meal) => {
            const key = normalizeMealText(meal.description);
            if (key) groups.set(key, [...(groups.get(key) ?? []), meal]);
        });

    return [...groups.entries()]
        .filter(([, group]) => group.length >= minRepeats)
        .map(([key, group]) => {
            const ordered = [...group].sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
            const corrected = ordered.filter((meal) => !meal.isEstimated);
            const reference = (corrected.length > 0 ? corrected : ordered)[(corrected.length > 0 ? corrected : ordered).length - 1];
            return {
                key,
                description: reference.description,
                moment: mostCommon(group.map((meal) => meal.moment)),
                kcal: reference.kcal as number,
                proteinG: reference.proteinG as number,
                count: group.length,
                averageHour: group.reduce((sum, meal) => sum + hourOf(meal), 0) / group.length
            };
        });
};

const clockDistance = (first: number, second: number) => {
    const gap = Math.abs(first - second) % 24;
    return Math.min(gap, 24 - gap);
};

export const rankPatterns = (patterns: MealPattern[], currentHour: number) =>
    [...patterns]
        .sort((a, b) => clockDistance(a.averageHour, currentHour) - clockDistance(b.averageHour, currentHour) || b.count - a.count)
        .slice(0, MAX_SUGGESTIONS);
