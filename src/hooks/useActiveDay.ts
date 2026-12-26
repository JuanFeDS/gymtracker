import { useEffect, useState } from 'react';
import { fetchReportTime } from '../services/reportService';
import { activeDay, DAY_CUTOFF_HOUR, shiftLocalDate, toLocalDateString } from '../utils/date';

const TICK_MS = 30000;

export function useActiveDay(userId: string) {
    const [now, setNow] = useState(() => new Date());
    const [closedAt, setClosedAt] = useState<string | null>(null);
    const [version, setVersion] = useState(0);
    const today = toLocalDateString(now);
    const beforeCutoff = now.getHours() < DAY_CUTOFF_HOUR;

    useEffect(() => {
        const update = () => setNow(new Date());
        const timer = setInterval(update, TICK_MS);
        document.addEventListener('visibilitychange', update);
        return () => {
            clearInterval(timer);
            document.removeEventListener('visibilitychange', update);
        };
    }, []);

    useEffect(() => {
        if (!beforeCutoff) return;
        let cancelled = false;
        void (async () => {
            const result = await fetchReportTime(userId, shiftLocalDate(today, -1));
            if (!cancelled) setClosedAt(result);
        })();
        return () => {
            cancelled = true;
        };
    }, [userId, today, beforeCutoff, version]);

    return {
        day: activeDay(now, closedAt),
        refresh: () => {
            setNow(new Date());
            setVersion((value) => value + 1);
        }
    };
}
