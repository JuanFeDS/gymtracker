import type { ServiceResult } from '../types/service';
import { supabase } from './supabaseClient';
import { logError } from './errorReporting';

export type SleepLog = {
    day: string;
    bedtime: string | null;
    wakeTime: string | null;
    hours: number;
    quality: number | null;
};

const clock = (value: unknown) => (typeof value === 'string' ? value.slice(0, 5) : null);

export async function fetchSleepLogs(userId: string, fromDay: string, toDay: string): Promise<ServiceResult<SleepLog[]>> {
    const { data, error } = await supabase
        .from('sleep_logs')
        .select('day, bedtime, wake_time, hours, quality')
        .eq('user_id', userId)
        .gte('day', fromDay)
        .lte('day', toDay)
        .order('day', { ascending: true });
    if (error) {
        logError('Error al cargar el sueño:', error.message);
        return { success: false, error: 'No se pudo cargar tu sueño.' };
    }
    return {
        success: true,
        data: (data ?? []).map((row) => ({
            day: row.day as string,
            bedtime: clock(row.bedtime),
            wakeTime: clock(row.wake_time),
            hours: Number(row.hours),
            quality: row.quality === null ? null : Number(row.quality)
        }))
    };
}

export async function saveSleepLog(userId: string, log: SleepLog): Promise<ServiceResult<null>> {
    const { error } = await supabase
        .from('sleep_logs')
        .upsert(
            { user_id: userId, day: log.day, bedtime: log.bedtime, wake_time: log.wakeTime, hours: log.hours, quality: log.quality },
            { onConflict: 'user_id,day' }
        );
    if (error) {
        logError('Error al guardar el sueño:', error.message);
        return { success: false, error: 'No se pudo guardar. Intenta de nuevo.' };
    }
    return { success: true, data: null };
}

export async function fetchSleepGoal(userId: string): Promise<number | null> {
    const { data } = await supabase.from('profiles').select('sleep_goal_hours').eq('user_id', userId).maybeSingle();
    return data?.sleep_goal_hours === null || data?.sleep_goal_hours === undefined ? null : Number(data.sleep_goal_hours);
}

export async function saveSleepGoal(userId: string, hours: number): Promise<ServiceResult<null>> {
    const { error } = await supabase.from('profiles').update({ sleep_goal_hours: hours }).eq('user_id', userId);
    if (error) return { success: false, error: 'No se pudo guardar la meta de sueño.' };
    return { success: true, data: null };
}
