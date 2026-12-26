import { useState, useEffect, useCallback } from 'react';
import type { WeightLog } from '../types';
import { addRemoteWeightLog, deleteRemoteWeightLog, fetchWeightLogs } from '../services/weightService';

type Loaded = { owner: string | null; logs: WeightLog[]; loadError: string | null };

const NOTHING: Loaded = { owner: null, logs: [], loadError: null };

export const useWeightLogs = (userId?: string) => {
    // Los registros se guardan junto a su dueño para no mostrarlos a otra cuenta en el mismo dispositivo.
    const [state, setState] = useState<Loaded>(NOTHING);
    const [busy, setBusy] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (!userId) return;
        let cancelled = false;
        void (async () => {
            const result = await fetchWeightLogs(userId);
            if (cancelled) return;
            setState(
                result.success
                    ? { owner: userId, logs: result.data ?? [], loadError: null }
                    : { owner: userId, logs: [], loadError: result.error ?? 'No se pudieron cargar los registros de peso.' }
            );
        })();
        return () => {
            cancelled = true;
        };
    }, [userId, attempt]);

    const current = state.owner === userId ? state : NOTHING;

    const addLog = useCallback(
        async (weight: number) => {
            if (!userId) return { success: false, error: 'Debes iniciar sesión.' };
            setBusy(true);
            const result = await addRemoteWeightLog(userId, weight);
            setBusy(false);
            const saved = result.data;
            if (!result.success || !saved) return { success: false, error: result.error ?? 'No se pudo guardar el peso.' };
            setState((prev) =>
                prev.owner === userId ? { ...prev, logs: [saved, ...prev.logs.filter((log) => log.id !== saved.id)] } : prev
            );
            return { success: true };
        },
        [userId]
    );

    const addFromInput = useCallback(
        async (value: string) => {
            if (!value) return { success: false, error: 'Ingresa un valor de peso' };
            const weight = Number(value.replace(',', '.'));
            if (isNaN(weight) || weight <= 0 || weight > 500) return { success: false, error: 'Ingresa un peso válido (1-500 kg)' };
            return addLog(weight);
        },
        [addLog]
    );

    const deleteLog = useCallback(
        async (weightId: string) => {
            if (!userId) return { success: false, error: 'Debes iniciar sesión.' };
            setBusy(true);
            const result = await deleteRemoteWeightLog(userId, weightId);
            setBusy(false);
            if (!result.success) return { success: false, error: result.error ?? 'No se pudo eliminar el peso.' };
            setState((prev) => (prev.owner === userId ? { ...prev, logs: prev.logs.filter((log) => log.id !== weightId) } : prev));
            return { success: true };
        },
        [userId]
    );

    const reload = useCallback(() => setAttempt((value) => value + 1), []);

    return {
        logs: current.logs,
        addLog,
        addFromInput,
        deleteLog,
        reload,
        loading: busy,
        fetching: Boolean(userId) && state.owner !== userId,
        loadError: current.loadError
    };
};
