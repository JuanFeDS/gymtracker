import { useEffect, useState } from 'react';
import { fetchSleepGoal, fetchSleepLogs, saveSleepLog } from '../services/sleepService';
import type { SleepLog } from '../types';
import { shiftLocalDate } from '../utils/date';

export function useSleep(userId: string, today: string, nights: number) {
    const [logs, setLogs] = useState<SleepLog[]>([]);
    const [goal, setGoal] = useState<number | null>(null);
    const [loadFailed, setLoadFailed] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const [saving, setSaving] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let cancelled = false;
        void (async () => {
            const [result, goalHours] = await Promise.all([
                fetchSleepLogs(userId, shiftLocalDate(today, -(nights - 1)), today),
                fetchSleepGoal(userId)
            ]);
            if (cancelled) return;
            setLoaded(true);
            setLoadFailed(!result.success);
            setLogs(result.data ?? []);
            setGoal(goalHours);
        })();
        return () => {
            cancelled = true;
        };
    }, [userId, today, nights, attempt]);

    const save = async (log: SleepLog) => {
        setSaving(true);
        const result = await saveSleepLog(userId, log);
        setSaving(false);
        if (!result.success) return result.error ?? 'No se pudo guardar.';
        setLogs((prev) => [...prev.filter((item) => item.day !== log.day), log].sort((a, b) => a.day.localeCompare(b.day)));
        return null;
    };

    return { logs, goal, loaded, loadFailed, saving, save, reload: () => setAttempt((value) => value + 1) };
}
