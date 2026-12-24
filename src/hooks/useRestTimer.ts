import { useCallback, useEffect, useRef, useState } from 'react';
import { loadJSON, saveJSON } from '../utils/storage';

const REST_KEY = 'workoutRest';

// Un solo reloj para el tiempo del entreno y el descanso entre series.
export function useRestTimer(training: boolean) {
    const [restSeconds, setRestSeconds] = useState<number>(() => loadJSON<number>(REST_KEY, 90));
    const [restEnd, setRestEnd] = useState<number | null>(null);
    const [now, setNow] = useState(() => Date.now());
    const vibrated = useRef(false);

    useEffect(() => {
        if (!training && restEnd === null) return;
        const timer = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(timer);
    }, [training, restEnd]);

    useEffect(() => {
        if (restEnd === null || now < restEnd || vibrated.current) return;
        vibrated.current = true;
        if ('vibrate' in navigator) navigator.vibrate([250, 120, 250, 120, 400]);
    }, [now, restEnd]);

    const changeRest = (seconds: number) => {
        setRestSeconds(seconds);
        saveJSON(REST_KEY, seconds);
    };

    const startRest = () => {
        vibrated.current = false;
        setNow(Date.now());
        setRestEnd(Date.now() + restSeconds * 1000);
    };

    const stopRest = useCallback(() => setRestEnd(null), []);
    const syncClock = () => setNow(Date.now());

    return {
        now,
        restSeconds,
        changeRest,
        startRest,
        stopRest,
        syncClock,
        restLeft: restEnd === null ? null : Math.ceil((restEnd - now) / 1000)
    };
}
