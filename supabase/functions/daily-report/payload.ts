import { localParts } from '../_shared/time.ts';

export interface WorkoutRow {
    started_at: string;
    notes: string | null;
    workout_sets: Array<{ reps: number; weight_kg: number; exercises: { name: string } | null }> | null;
}

export interface ReportData {
    day: string;
    zone: string;
    goals: { kcal: number | null; proteina_g: number | null };
    gymAvailable: boolean;
    note: string;
    sleepHours: number | null;
    meals: Array<{
        day: string;
        eaten_at: string;
        moment: string | null;
        description: string;
        kcal: number | null;
        protein_g: number | null;
    }>;
    weights: Array<{ value: number; measured_at: string }>;
    workouts: WorkoutRow[];
    profile: { gym_days_per_week: number | null; sleep_goal_hours: number | null } | null;
    nights: Array<{ day: string; hours: number; quality: number | null }>;
}

export const shiftDay = (day: string, delta: number) =>
    new Date(Date.parse(`${day}T12:00:00Z`) + delta * 86400000).toISOString().slice(0, 10);

const round1 = (value: number) => Math.round(value * 10) / 10;
const pad = (value: number) => String(value).padStart(2, '0');

// Todo lo que recibe el modelo sale de aquí: datos ya leídos, sin red ni base.
export function buildPayload(data: ReportData) {
    const { day, zone } = data;
    const localDay = (iso: string) => localParts(new Date(iso), zone).day;
    const localTime = (iso: string) => {
        const { minute } = localParts(new Date(iso), zone);
        return `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`;
    };

    const daysSinceMonday = (new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7;
    const weekMonday = shiftDay(day, -daysSinceMonday);

    const todayMeals = data.meals
        .filter((meal) => meal.day === day)
        .map((meal) => ({
            hora: localTime(meal.eaten_at),
            momento: meal.moment,
            descripcion: meal.description,
            kcal: meal.kcal,
            proteina_g: meal.protein_g
        }));

    const totalsByDay: Record<string, { kcal: number; proteina_g: number }> = {};
    data.meals.forEach((meal) => {
        const key = meal.day;
        totalsByDay[key] ??= { kcal: 0, proteina_g: 0 };
        totalsByDay[key].kcal += meal.kcal ?? 0;
        totalsByDay[key].proteina_g = round1(totalsByDay[key].proteina_g + Number(meal.protein_g ?? 0));
    });

    const workouts = data.workouts.map((workout) => {
        const grouped: Record<string, string[]> = {};
        (workout.workout_sets ?? []).forEach((set) => {
            const name = set.exercises?.name ?? 'Ejercicio';
            grouped[name] ??= [];
            grouped[name].push(`${set.reps}x${set.weight_kg}kg`);
        });
        return { dia: localDay(workout.started_at), notas: workout.notes, ejercicios: grouped };
    });

    const sleepNights = data.nights.map((night) => ({ dia: night.day, horas: Number(night.hours), calidad: night.quality }));

    return {
        dia: day,
        meta_gimnasio: {
            dias_por_semana: data.profile?.gym_days_per_week ? Number(data.profile.gym_days_per_week) : null,
            dias_entrenados_esta_semana: new Set(
                workouts.filter((workout) => workout.dia >= weekMonday && workout.dia <= day).map((workout) => workout.dia)
            ).size,
            dias_que_quedan_contando_manana: 6 - daysSinceMonday
        },
        metas: data.goals,
        comidas_de_hoy: todayMeals,
        totales_ultimos_7_dias: totalsByDay,
        comidas_habituales: [...new Set(data.meals.map((meal) => meal.description))].slice(-12),
        pesos_recientes: data.weights.map((weight) => ({ dia: localDay(weight.measured_at), kg: Number(weight.value) })),
        entrenamientos_ultimos_14_dias: workouts,
        sueno: {
            meta_horas: data.profile?.sleep_goal_hours ? Number(data.profile.sleep_goal_hours) : null,
            ultimas_noches: sleepNights
        },
        horas_dormidas_anoche: data.sleepHours ?? sleepNights.find((night) => night.dia === day)?.horas ?? null,
        manana: { dia: shiftDay(day, 1), disponibilidad_gimnasio: data.gymAvailable, nota: data.note || null }
    };
}
