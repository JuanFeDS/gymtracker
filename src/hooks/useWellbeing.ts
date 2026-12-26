import { useEffect, useState } from 'react';
import { fetchChecks, saveCheck } from '../services/wellbeingService';
import type { Dimension, WellbeingCheck } from '../types';
import { shiftLocalDate } from '../utils/date';

export function useWellbeing(userId: string, today: string, days: number) {
    const [checks, setChecks] = useState<WellbeingCheck[]>([]);
    const [saving, setSaving] = useState(false);
    const [loadFailed, setLoadFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let cancelled = false;
        void (async () => {
            const [year, month, day] = shiftLocalDate(today, -(days - 1))
                .split('-')
                .map(Number);
            const result = await fetchChecks(userId, new Date(year, month - 1, day).toISOString());
            if (cancelled) return;
            setLoadFailed(!result.success);
            setChecks(result.data ?? []);
        })();
        return () => {
            cancelled = true;
        };
    }, [userId, today, days, attempt]);

    const save = async (answer: { dimension: Dimension; value: number; note: string; promptId: string | null }) => {
        setSaving(true);
        const result = await saveCheck(userId, answer);
        setSaving(false);
        const saved = result.data;
        if (!result.success || !saved) return result.error ?? 'No se pudo guardar.';
        setChecks((prev) => [...prev, saved]);
        return null;
    };

    return { checks, saving, loadFailed, save, reload: () => setAttempt((value) => value + 1) };
}
