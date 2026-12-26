import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { supabase } from './supabaseClient';

const TOKEN_KEY = 'root:push-token';
const REGISTER_TIMEOUT_MS = 15000;

export const OPEN_PUSH_EVENT = 'root:push-open';
export const isNativeApp = Capacitor.isNativePlatform();

export function listenNativeTaps() {
    if (!isNativeApp) return;
    void PushNotifications.addListener('pushNotificationActionPerformed', ({ notification }) => {
        const url = (notification.data as { url?: string } | undefined)?.url;
        if (!url?.startsWith('./?')) return;
        window.history.replaceState(null, '', url.slice(1));
        window.dispatchEvent(new Event(OPEN_PUSH_EVENT));
    });
}

async function requestToken() {
    await PushNotifications.createChannel({ id: 'avisos', name: 'Avisos', importance: 4 });
    return new Promise<string>((resolve, reject) => {
        const fail = () => reject(new Error('No se pudo registrar el celular. Intenta de nuevo.'));
        const timer = window.setTimeout(fail, REGISTER_TIMEOUT_MS);
        void Promise.all([
            PushNotifications.addListener('registration', ({ value }) => {
                window.clearTimeout(timer);
                resolve(value);
            }),
            PushNotifications.addListener('registrationError', () => {
                window.clearTimeout(timer);
                fail();
            })
        ]).then(() => PushNotifications.register());
    });
}

async function saveToken(userId: string) {
    const token = await requestToken();
    const { error } = await supabase
        .from('push_subscriptions')
        .upsert({ endpoint: token, user_id: userId, platform: 'android', user_agent: navigator.userAgent }, { onConflict: 'endpoint' });
    if (error) throw new Error('No se pudo guardar este dispositivo.');
    localStorage.setItem(TOKEN_KEY, token);
}

export async function getNativePushState() {
    const { receive } = await PushNotifications.checkPermissions();
    if (receive === 'denied') return 'denied' as const;
    return receive === 'granted' && localStorage.getItem(TOKEN_KEY) ? ('on' as const) : ('off' as const);
}

export async function enableNativePush(userId: string) {
    const { receive } = await PushNotifications.requestPermissions();
    if (receive !== 'granted') return receive === 'denied' ? ('denied' as const) : ('off' as const);
    await saveToken(userId);
    return 'on' as const;
}

export async function disableNativePush() {
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) await supabase.from('push_subscriptions').delete().eq('endpoint', token);
    localStorage.removeItem(TOKEN_KEY);
    await PushNotifications.unregister();
    return 'off' as const;
}

// Firebase puede cambiar el token: al abrir la app se vuelve a guardar.
export async function refreshNativePush(userId: string) {
    if (isNativeApp && (await getNativePushState()) === 'on') await saveToken(userId);
}
