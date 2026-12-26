import type { Meal } from '../types';
import { shiftLocalDate } from './date';

export type MealMetric = 'kcal' | 'proteinG';

export const mealTotals = (meals: Meal[]) =>
    meals.reduce((total, meal) => ({ kcal: total.kcal + (meal.kcal ?? 0), proteinG: total.proteinG + (meal.proteinG ?? 0) }), {
        kcal: 0,
        proteinG: 0
    });

// Un valor por día, terminando en `today`, incluidos los días sin comidas.
export const dailySeries = (meals: Meal[], today: string, days: number, metric: MealMetric) =>
    Array.from({ length: days }, (_, index) => {
        const date = shiftLocalDate(today, index - (days - 1));
        return { date, value: mealTotals(meals.filter((meal) => meal.date === date))[metric] };
    });
