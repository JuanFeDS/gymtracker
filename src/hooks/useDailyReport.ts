import { useState } from 'react';
import { generateDailyReport } from '../services/reportService';
import type { DailyReport } from '../types';

export function useDailyReport(onGenerated: (report: DailyReport) => void) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Devuelve si salió bien, para que la ventana cierre el formulario.
    const generate = async (input: Parameters<typeof generateDailyReport>[0]) => {
        setLoading(true);
        setError(null);
        const result = await generateDailyReport(input);
        setLoading(false);
        if (!result.success || !result.data) {
            setError(result.error ?? 'No se pudo generar el resumen.');
            return false;
        }
        onGenerated(result.data);
        return true;
    };

    return { loading, error, generate };
}
