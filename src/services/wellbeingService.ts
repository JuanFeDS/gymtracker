import type { ServiceResult } from '../types/service';
import { supabase } from './supabaseClient';
import { logError } from './errorReporting';

export const DIMENSIONS = [
    { id: 'animo', label: 'Ánimo', icon: 'animo', question: '¿Cómo está tu ánimo?', low: 'muy bajo', high: 'muy bueno' },
    { id: 'energia', label: 'Energía', icon: 'energia', question: '¿Cuánta energía tienes?', low: 'nada', high: 'a tope' },
    { id: 'estres', label: 'Estrés', icon: 'estres', question: '¿Cuánto estrés sientes?', low: 'nada', high: 'muchísimo' },
    { id: 'apetito', label: 'Apetito', icon: 'apetito', question: '¿Cuánta hambre has tenido?', low: 'nada', high: 'mucha' },
    {
        id: 'dolor_muscular',
        label: 'Dolor',
        icon: 'dolor-muscular',
        question: '¿Cuánto te duelen los músculos?',
        low: 'nada',
        high: 'mucho'
    },
    { id: 'motivacion', label: 'Motivación', icon: 'motivacion', question: '¿Cuánta motivación tienes?', low: 'ninguna', high: 'mucha' }
] as const;

export type Dimension = (typeof DIMENSIONS)[number]['id'];

export type WellbeingCheck = {
    dimension: Dimension;
    value: number;
    answeredAt: string;
};

export async function fetchChecks(userId: string, sinceISO: string): Promise<ServiceResult<WellbeingCheck[]>> {
    const { data, error } = await supabase
        .from('wellbeing_checks')
        .select('dimension, value, answered_at')
        .eq('user_id', userId)
        .not('answered_at', 'is', null)
        .gte('answered_at', sinceISO)
        .order('answered_at', { ascending: true });
    if (error) {
        logError('Error al cargar el pulso:', error.message);
        return { success: false, error: 'No se pudo cargar tu pulso.' };
    }
    return {
        success: true,
        data: (data ?? []).map((row) => ({
            dimension: row.dimension as Dimension,
            value: Number(row.value),
            answeredAt: row.answered_at as string
        }))
    };
}

export async function saveCheck(
    userId: string,
    input: { dimension: Dimension; value: number; note: string; promptId: string | null }
): Promise<ServiceResult<WellbeingCheck>> {
    const answeredAt = new Date().toISOString();
    const { error } = await supabase.from('wellbeing_checks').insert({
        user_id: userId,
        prompt_id: input.promptId,
        dimension: input.dimension,
        value: input.value,
        note: input.note.trim() || null,
        asked_at: answeredAt,
        answered_at: answeredAt
    });
    if (error) {
        logError('Error al guardar el pulso:', error.message);
        return { success: false, error: 'No se pudo guardar. Intenta de nuevo.' };
    }
    if (input.promptId) {
        await supabase.from('prompts').update({ status: 'respondido', responded_at: answeredAt }).eq('prompt_id', input.promptId);
    }
    return { success: true, data: { dimension: input.dimension, value: input.value, answeredAt } };
}
