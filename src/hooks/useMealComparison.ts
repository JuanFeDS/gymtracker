import { useState } from 'react';
import type { MealEstimate } from '../types';
import { estimateMeal } from '../services/mealService';

export type ComparedMeal = { description: string; estimate: MealEstimate | null; failed: boolean };

export function useMealComparison() {
    const [options, setOptions] = useState<ComparedMeal[] | null>(null);
    const [loading, setLoading] = useState(false);

    const compare = async (texts: string[]) => {
        setLoading(true);
        const results = await Promise.all(texts.map((text) => estimateMeal(text.trim())));
        setOptions(
            results.map((result, index) => ({
                description: texts[index].trim(),
                estimate: result.success ? (result.data ?? null) : null,
                failed: !result.success
            }))
        );
        setLoading(false);
    };

    return { options, loading, compare, clear: () => setOptions(null) };
}
