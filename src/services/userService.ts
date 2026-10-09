import type { UserProfile } from '../types';
import type { ServiceResult } from '../types/service';
import { supabase } from './supabaseClient';

const today = () => new Date().toISOString().slice(0, 10);

const normalizeGoal = (goal?: string | null): UserProfile['goal'] => {
    if (!goal) return undefined;
    const allowed = ['fuerza', 'hipertrofia', 'resistencia'] as const;
    return allowed.includes(goal as typeof allowed[number]) ? goal as UserProfile['goal'] : undefined;
};

const mapRowToProfile = (row: Record<string, unknown>): UserProfile => ({
    id: row.user_id as string,
    alias: (row.username as string) ?? 'Sin alias',
    email: (row.user_email as string) ?? '',
    goal: normalizeGoal(row.user_goal as string | null),
    avatarColor: (row.avatar_color as string) ?? '#40E0D0'
});

export async function fetchRemoteProfile(userId: string): Promise<ServiceResult<UserProfile>> {
    const { data, error } = await supabase
        .from('users')
        .select('user_id, username, user_email, user_goal, avatar_color')
        .eq('user_id', userId)
        .maybeSingle();

    if (error) {
        console.error('Error al obtener usuario de Supabase:', error.message);
        return { success: false, error: 'No se pudo cargar el perfil.' };
    }

    if (!data) {
        return { success: false, error: 'Usuario no encontrado.' };
    }

    return { success: true, data: mapRowToProfile(data) };
}

export async function updateRemoteProfile(
    userId: string,
    changes: Partial<{ alias: string; goal: UserProfile['goal']; avatarColor: string }>
): Promise<ServiceResult<UserProfile>> {
    const mapped: Record<string, string | undefined> = {
        username: changes.alias,
        user_goal: changes.goal,
        avatar_color: changes.avatarColor,
        updated_at: today()
    };

    Object.keys(mapped).forEach(key => {
        if (mapped[key] === undefined) {
            delete mapped[key];
        }
    });

    const { data, error } = await supabase
        .from('users')
        .update(mapped)
        .eq('user_id', userId)
        .select('user_id, username, user_email, user_goal, avatar_color')
        .single();

    if (error) {
        console.error('Error al actualizar usuario en Supabase:', error.message);
        const isDuplicate = error.code === '23505';
        return {
            success: false,
            error: isDuplicate ? 'Ese alias ya está en uso.' : 'No se pudo actualizar el perfil.'
        };
    }

    return { success: true, data: mapRowToProfile(data) };
}
