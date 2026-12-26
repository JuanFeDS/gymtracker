import { useEffect, useState } from 'react';
import { fetchMeals } from '../services/mealService';
import { fetchDailyReports } from '../services/reportService';
import type { DailyReport } from '../types';
import type { Meal } from '../types';
import { shiftLocalDate } from '../utils/date';

export function useHomeData(userId: string, today: string, days: number) {
    const [meals, setMeals] = useState<Meal[]>([]);
    const [loading, setLoading] = useState(true);
    const [reports, setReports] = useState<DailyReport[]>([]);
    const [failed, setFailed] = useState({ meals: false, reports: false });
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let cancelled = false;
        void (async () => {
            const result = await fetchMeals(userId, shiftLocalDate(today, -(days - 1)), today);
            if (cancelled) return;
            setMeals(result.data ?? []);
            setFailed((prev) => ({ ...prev, meals: !result.success }));
            setLoading(false);
        })();
        return () => {
            cancelled = true;
        };
    }, [userId, today, days, attempt]);

    useEffect(() => {
        let cancelled = false;
        void (async () => {
            const result = await fetchDailyReports(userId, [shiftLocalDate(today, -1), today]);
            if (cancelled) return;
            setReports(result.data ?? []);
            setFailed((prev) => ({ ...prev, reports: !result.success }));
        })();
        return () => {
            cancelled = true;
        };
    }, [userId, today, attempt]);

    return {
        meals,
        loading,
        reports,
        failed,
        reload: () => setAttempt((value) => value + 1),
        addReport: (report: DailyReport) => setReports((prev) => [...prev.filter((item) => item.day !== report.day), report])
    };
}
