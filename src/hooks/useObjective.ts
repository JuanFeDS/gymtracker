import { useEffect, useState } from 'react';
import { fetchObjective, saveObjective, suggestGoals, type Objective } from '../services/goalService';
import { fromInput, toInput } from '../utils/number';

const EMPTY_OBJECTIVE: Objective = {
    goalType: null,
    targetWeightKg: null,
    weeklyPaceKg: null,
    heightCm: null,
    birthYear: null,
    sex: null,
    activityLevel: null,
    goalKcal: null,
    goalProteinG: null,
    rationale: null
};
const EMPTY_FIELDS = { target: '', height: '', birth: '', kcal: '', protein: '' };

export type ObjectiveFields = typeof EMPTY_FIELDS;
export type GoalsMessage = { text: string; isError: boolean };

export function useObjective(userId: string) {
    const [objective, setObjective] = useState<Objective>(EMPTY_OBJECTIVE);
    const [fields, setFields] = useState<ObjectiveFields>(EMPTY_FIELDS);
    const [warning, setWarning] = useState('');
    const [loadFailed, setLoadFailed] = useState(false);
    const [loaded, setLoaded] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const [calculating, setCalculating] = useState(false);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<GoalsMessage | null>(null);

    useEffect(() => {
        let cancelled = false;
        void (async () => {
            const result = await fetchObjective(userId);
            if (cancelled) return;
            setLoadFailed(!result.success);
            if (!result.success) return;
            setLoaded(true);
            if (!result.data) return;
            const stored = result.data;
            setObjective(stored);
            setFields({
                target: toInput(stored.targetWeightKg),
                height: toInput(stored.heightCm),
                birth: toInput(stored.birthYear),
                kcal: toInput(stored.goalKcal),
                protein: toInput(stored.goalProteinG)
            });
        })();
        return () => {
            cancelled = true;
        };
    }, [userId, attempt]);

    const draft = (): Objective => ({
        ...objective,
        targetWeightKg: fromInput(fields.target),
        heightCm: fromInput(fields.height),
        birthYear: fromInput(fields.birth),
        weeklyPaceKg: objective.goalType === 'mantener' ? 0 : objective.weeklyPaceKg
    });

    const calculate = async () => {
        setCalculating(true);
        setMessage(null);
        setWarning('');
        const result = await suggestGoals(draft());
        setCalculating(false);
        if (!result.success || !result.data) {
            setMessage({ text: result.error ?? 'No se pudo calcular la meta.', isError: true });
            return;
        }
        const { kcal, proteinG, explanation } = result.data;
        setFields((prev) => ({ ...prev, kcal: String(kcal), protein: String(proteinG) }));
        setWarning(result.data.warning);
        setObjective((prev) => ({ ...prev, rationale: explanation }));
        setMessage({ text: 'Propuesta lista. Ajusta los números si quieres y guarda.', isError: false });
    };

    const save = async () => {
        // Sin haber leído el objetivo, guardar lo reemplazaría con campos vacíos.
        if (!loaded) return;
        setSaving(true);
        const result = await saveObjective(userId, {
            ...draft(),
            goalKcal: fromInput(fields.kcal),
            goalProteinG: fromInput(fields.protein)
        });
        setSaving(false);
        setMessage(
            result.success ? { text: 'Metas guardadas.', isError: false } : { text: result.error ?? 'No se pudo guardar.', isError: true }
        );
    };

    return {
        objective,
        fields,
        warning,
        loadFailed,
        loaded,
        calculating,
        saving,
        message,
        setMessage,
        calculate,
        save,
        reload: () => setAttempt((value) => value + 1),
        change: (changes: Partial<Objective>) => setObjective((prev) => ({ ...prev, ...changes })),
        type: (changes: Partial<ObjectiveFields>) => setFields((prev) => ({ ...prev, ...changes }))
    };
}
