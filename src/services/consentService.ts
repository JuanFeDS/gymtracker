import type { ServiceResult } from '../types/service';
import { logError } from './errorReporting';
import { supabase } from './supabaseClient';

export const TERMS_VERSION = '2026-12-24';
export const PRIVACY_URL = 'https://juanfeds.com/gymtracker/privacidad.html';

export async function acceptTerms(): Promise<ServiceResult<null>> {
    const { error } = await supabase.rpc('accept_terms', { version: TERMS_VERSION });
    if (error) {
        logError('No se guardó la autorización:', error.message);
        return { success: false, error: 'No se pudo guardar. Intenta de nuevo.' };
    }
    return { success: true, data: null };
}
