import type { DIMENSIONS } from './constants';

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
    weeklyGoal?: number;
    termsVersion: string | null;
};

export type Dimension = (typeof DIMENSIONS)[number]['id'];

export type WellbeingCheck = {
    dimension: Dimension;
    value: number;
    answeredAt: string;
};

export type SleepLog = {
    day: string;
    bedtime: string | null;
    wakeTime: string | null;
    hours: number;
    quality: number | null;
};

export type ExerciseOption = {
    id: string;
    name: string;
    muscleGroup: string | null;
};

export type WorkoutSet = {
    id: string;
    workoutId: string;
    exerciseId: string;
    setNumber: number;
    reps: number;
    weightKg: number;
    rir: number | null;
    loggedAt: string;
    // Guardada en el teléfono y todavía sin enviar.
    pending?: boolean;
};

export type NewSet = {
    id: string;
    exerciseId: string;
    setNumber: number;
    reps: number;
    weightKg: number;
    rir: number | null;
    loggedAt: string;
};

export type Workout = {
    id: string;
    startedAt: string;
    endedAt: string | null;
    sets: WorkoutSet[];
};

export type DailyReportContent = {
    resumen: string;
    balance: string;
    aciertos: string[];
    plan_comida: Array<{ momento: string; sugerencia: string }>;
    plan_entrenamiento: string;
    plan_descanso: string;
};

export type DailyReport = {
    day: string;
    gymAvailable: boolean;
    note: string | null;
    content: DailyReportContent;
};

export type DailyReportInput = {
    day: string;
    gymAvailable: boolean;
    note: string;
    goalKcal: number | null;
    goalProteinG: number | null;
};

export type PushState = 'unsupported' | 'needs-install' | 'denied' | 'off' | 'on';

export type GoalType = 'subir' | 'mantener' | 'bajar';

export type Sex = 'hombre' | 'mujer';

export type ActivityLevel = 'sedentario' | 'ligero' | 'moderado' | 'alto';

export type SignUpInput = {
    email: string;
    password: string;
    alias: string;
    goal?: UserProfile['goal'];
};
