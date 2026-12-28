import { useEffect, useRef } from 'react';
import { pushBackHandler } from '../utils/backStack';

// Depende solo de `active`: el orden de registro decide qué se cierra primero.
export const useBackHandler = (active: boolean, handler: () => void) => {
    const latest = useRef(handler);
    useEffect(() => {
        latest.current = handler;
    });
    useEffect(() => {
        if (!active) return;
        return pushBackHandler(() => latest.current());
    }, [active]);
};
