export type WeightLog = {
    id: string;
    date: string;
    weight: number;
};

export type MealMoment = 'desayuno' | 'almuerzo' | 'merienda' | 'cena' | 'otro';

export type Meal = {
    id: string;
    date: string;
    time: string | null;
    moment: MealMoment;
    description: string;
    kcal: number | null;
    proteinG: number | null;
    isEstimated: boolean;
};

export type MealInput = {
    date: string;
    time?: string | null;
    moment: MealMoment;
    description: string;
};

export type MealEstimate = {
    kcal: number;
    proteinG: number;
    items: string[];
};

export type UserProfile = {
    id: string;
    alias: string;
    email: string;
    goal?: 'fuerza' | 'hipertrofia' | 'resistencia';
    avatarColor: string;
    weeklyGoal?: number;
    termsVersion: string | null;
};
