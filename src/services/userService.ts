import type { UserProfile } from '../types';
import type { ServiceResult } from '../types/service';
import { supabase } from './supabaseClient';
import { logError } from './errorReporting';

const DEFAULT_AVATAR_COLOR = '#40E0D0';

const mapRowToProfile = (row: Record<string, unknown>, email: string, fallbackAlias: string): UserProfile => ({
    id: row.user_id as string,
    alias: (row.display_name as string | null) ?? fallbackAlias,
    email,
    avatarColor: DEFAULT_AVATAR_COLOR,
    termsVersion: (row.terms_version as string | null) ?? null
});

// La zona del celular decide a qué hora local llegan los avisos.
export async function saveTimezone(userId: string): Promise<void> {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!timezone) return;
    const { error } = await supabase.from('profiles').update({ timezone }).eq('user_id', userId).neq('timezone', timezone);
    if (error) logError('No se guardó la zona horaria:', error.message);
}

export async function fetchRemoteProfile(userId: string): Promise<ServiceResult<UserProfile>> {
    const { data: userData } = await supabase.auth.getUser();
    const email = userData.user?.email ?? '';
    const signupAlias = (userData.user?.user_metadata?.alias as string | undefined)?.trim();
    const fallbackAlias = signupAlias || email.split('@')[0] || 'Sin alias';

    const { data, error } = await supabase
        .from('profiles')
        .select('user_id, display_name, terms_version')
        .eq('user_id', userId)
        .maybeSingle();

    if (error) {
        logError('Error al obtener el perfil de Supabase:', error.message);
        return { success: false, error: 'No se pudo cargar el perfil.' };
    }

    if (!data) {
        return { success: false, error: 'Usuario no encontrado.' };
    }

    if (!data.display_name && signupAlias) {
        await supabase.from('profiles').update({ display_name: signupAlias }).eq('user_id', userId);
    }

    return { success: true, data: mapRowToProfile(data, email, fallbackAlias) };
}

export async function updateRemoteProfile(
    userId: string,
    changes: Partial<{ alias: string }>
): Promise<ServiceResult<UserProfile>> {
    if (changes.alias !== undefined) {
        const { error } = await supabase
            .from('profiles')
            .update({ display_name: changes.alias })
            .eq('user_id', userId);

        if (error) {
            logError('Error al actualizar el perfil en Supabase:', error.message);
            return { success: false, error: 'No se pudo actualizar el perfil.' };
        }
    }

    return fetchRemoteProfile(userId);
}
