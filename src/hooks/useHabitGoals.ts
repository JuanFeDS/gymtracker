import { useEffect, useState } from 'react';
import { fetchSleepGoal, saveSleepGoal } from '../services/sleepService';
import { fetchGymGoal, saveGymGoal } from '../services/workoutService';
import type { ServiceResult } from '../types/service';

// Metas de un toque: se muestran al instante y se deshacen si no se guardan.
export function useHabitGoals(userId: string, onError: (message: string) => void) {
    const [gymDays, setGymDays] = useState<number | null>(null);
    const [sleepHours, setSleepHours] = useState<number | null>(null);

    useEffect(() => {
        void (async () => {
            setGymDays(await fetchGymGoal(userId));
            setSleepHours(await fetchSleepGoal(userId));
        })();
    }, [userId]);

    const optimistic = async (
        previous: number | null,
        next: number,
        apply: (value: number | null) => void,
        save: () => Promise<ServiceResult<null>>
    ) => {
        apply(next);
        const result = await save();
        if (result.success) return;
        apply(previous);
        onError(result.error ?? 'No se pudo guardar.');
    };

    return {
        gymDays,
        sleepHours,
        chooseGymDays: (days: number) => optimistic(gymDays, days, setGymDays, () => saveGymGoal(userId, days)),
        chooseSleepHours: (hours: number) => optimistic(sleepHours, hours, setSleepHours, () => saveSleepGoal(userId, hours))
    };
}
