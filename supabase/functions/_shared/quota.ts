import { adminClient } from './clients.ts';
import { jsonResponse } from './http.ts';

type LogError = (...parts: unknown[]) => void;

// Devuelve la respuesta que corta la petición, o null si queda cupo.
export async function takeQuota(userId: string, kind: 'comida' | 'resumen' | 'meta', logError: LogError) {
    const { data, error } = await adminClient().rpc('consume_ai_quota_for', { target: userId, quota_kind: kind });
    if (error) {
        logError('No se pudo revisar el cupo:', error.message);
        return jsonResponse({ error: 'No se pudo revisar el límite de hoy. Intenta de nuevo.' }, 500);
    }
    if (data === 'near') logError('El cupo global de IA de hoy va en el 80 %');
    if (data === 'full') logError('Se agotó el cupo global de IA de hoy');
    if (data === 'ok' || data === 'near') return null;
    return jsonResponse({ error: 'Llegaste al límite de hoy. Vuelve a intentarlo mañana.' }, 429);
}
