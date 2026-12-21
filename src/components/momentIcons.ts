import type { MealMoment } from '../types';

export const MOMENT_ICON: Record<MealMoment, string | null> = {
    desayuno: 'desayuno',
    almuerzo: 'almuerzo',
    merienda: 'snack',
    cena: 'cena',
    otro: null
};
