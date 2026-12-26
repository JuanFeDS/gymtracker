import { disableNativePush, enableNativePush, getNativePushState, isNativeApp } from './nativePush';
import { supabase } from './supabaseClient';

// Llave pública VAPID: identifica al remitente de los avisos; la privada vive como secreto de la función.
const PUBLIC_KEY = 'BH6S5KS9XyFUDmWja7v8Sz7wnmRG4FNWs4VAh1FS920iOgXdVDbQHV4C3HM1oJMyaZbncOYv6ljC2LAO5K27GiI';

export type PushState = 'unsupported' | 'needs-install' | 'denied' | 'off' | 'on';

const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isInstalled = () =>
    window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const isSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const toKey = (base64Url: string) => {
    const padded = base64Url + '='.repeat((4 - (base64Url.length % 4)) % 4);
    const raw = atob(padded.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(raw, (char) => char.charCodeAt(0));
};

async function currentSubscription() {
    const registration = await navigator.serviceWorker.getRegistration();
    return registration ? registration.pushManager.getSubscription() : null;
}

export async function getPushState(): Promise<PushState> {
    if (isNativeApp) return getNativePushState();
    if (isIos && !isInstalled()) return 'needs-install';
    if (!isSupported()) return 'unsupported';
    if (Notification.permission === 'denied') return 'denied';
    if (Notification.permission !== 'granted') return 'off';
    return (await currentSubscription()) ? 'on' : 'off';
}

export async function enablePush(userId: string): Promise<PushState> {
    if (isNativeApp) return enableNativePush(userId);
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off';

    const registration = await navigator.serviceWorker.getRegistration();
    if (!registration) throw new Error('La app todavía no terminó de instalarse. Recárgala e intenta de nuevo.');
    const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(PUBLIC_KEY) }));
    const { endpoint, keys } = subscription.toJSON();
    if (!endpoint || !keys) return 'off';

    const { error } = await supabase
        .from('push_subscriptions')
        .upsert(
            { endpoint, user_id: userId, p256dh: keys.p256dh, auth: keys.auth, user_agent: navigator.userAgent },
            { onConflict: 'endpoint' }
        );
    if (error) throw new Error('No se pudo guardar este dispositivo.');
    return 'on';
}

export async function disablePush(): Promise<PushState> {
    if (isNativeApp) return disableNativePush();
    const subscription = await currentSubscription();
    if (subscription) {
        await supabase.from('push_subscriptions').delete().eq('endpoint', subscription.endpoint);
        await subscription.unsubscribe();
    }
    return 'off';
}

export async function sendTestPush(): Promise<boolean> {
    const { data, error } = await supabase.functions.invoke('send-notifications', { body: { test: true } });
    return !error && Number(data?.sent) > 0;
}
