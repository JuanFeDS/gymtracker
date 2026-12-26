import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
import { JWT } from 'npm:google-auth-library@9';
import { errorReporter } from '../_shared/report.ts';

const logError = errorReporter('send-notifications');

const PUBLIC_KEY = 'BH6S5KS9XyFUDmWja7v8Sz7wnmRG4FNWs4VAh1FS920iOgXdVDbQHV4C3HM1oJMyaZbncOYv6ljC2LAO5K27GiI';
const CONTACT = 'https://juanfeds.com/gymtracker/';
const TTL_SECONDS = 3600;
const TIMEOUT_MS = 10000;

export interface Subscription {
    user_id: string;
    platform: 'web' | 'android';
    endpoint: string;
    p256dh: string | null;
    auth: string | null;
}

export interface Notice {
    body: string;
    url: string;
    tag: string;
}

interface ServiceAccount {
    project_id: string;
    client_email: string;
    private_key: string;
}

type Sender = (subscription: Subscription, notice: Notice) => Promise<'sent' | 'gone' | 'failed'>;

// Sin credenciales no se envía nada y tampoco se cuentan fallos: el chequeo de salud las revisa aparte.
export function hasCredentials() {
    if (!Deno.env.get('VAPID_PRIVATE_KEY')) return false;
    try {
        const account = JSON.parse(Deno.env.get('FIREBASE_SERVICE_ACCOUNT') ?? '') as ServiceAccount;
        return Boolean(account.project_id && account.client_email && account.private_key);
    } catch {
        return false;
    }
}

function webSender(): Sender | null {
    const privateKey = Deno.env.get('VAPID_PRIVATE_KEY');
    if (!privateKey) return null;
    webpush.setVapidDetails(CONTACT, PUBLIC_KEY, privateKey);
    return async (subscription, notice) => {
        try {
            await webpush.sendNotification(
                { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh!, auth: subscription.auth! } },
                JSON.stringify({ title: 'Root', ...notice }),
                { TTL: TTL_SECONDS, urgency: 'high' }
            );
            return 'sent';
        } catch (error) {
            const status = (error as { statusCode?: number }).statusCode;
            if (status === 404 || status === 410) return 'gone';
            logError('No se pudo enviar el aviso web:', status);
            return 'failed';
        }
    };
}

async function androidSender(): Promise<Sender | null> {
    const secret = Deno.env.get('FIREBASE_SERVICE_ACCOUNT');
    if (!secret) return null;
    try {
        const account = JSON.parse(secret) as ServiceAccount;
        const client = new JWT({
            email: account.client_email,
            key: account.private_key,
            scopes: ['https://www.googleapis.com/auth/firebase.messaging']
        });
        const { access_token: token } = await client.authorize();
        return async (subscription, notice) => {
            const response = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
                method: 'POST',
                signal: AbortSignal.timeout(TIMEOUT_MS),
                headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                // Lleva bloque notification para que la muestre Android sin ejecutar la app.
                body: JSON.stringify({
                    message: {
                        token: subscription.endpoint,
                        notification: { title: 'Root', body: notice.body },
                        data: { url: notice.url },
                        android: { priority: 'HIGH', ttl: `${TTL_SECONDS}s`, notification: { channel_id: 'avisos', tag: notice.tag } }
                    }
                })
                // Un envío colgado o sin red no puede cortar los avisos de las demás personas.
            }).catch((error: Error) => error.name);
            if (typeof response === 'string') {
                logError('No se pudo enviar el aviso Android:', response);
                return 'failed';
            }
            if (response.ok) return 'sent';
            const detail = await response.text();
            if (detail.includes('UNREGISTERED')) return 'gone';
            logError('No se pudo enviar el aviso Android:', response.status);
            return 'failed';
        };
    } catch (error) {
        logError('La cuenta de servicio de Firebase no es válida:', (error as Error).name);
        return null;
    }
}

export async function createDelivery(admin: SupabaseClient, stats: { failed: number }) {
    const senders = { web: webSender(), android: await androidSender() };

    return async (subscriptions: Subscription[], notice: Notice) => {
        // Con la app Android activa, la web se omite para no avisar dos veces.
        const native = subscriptions.filter((subscription) => subscription.platform === 'android');
        const targets =
            native.length > 0 && senders.android ? native : subscriptions.filter((subscription) => subscription.platform === 'web');
        let sent = 0;
        for (const subscription of targets) {
            const result = await senders[subscription.platform]?.(subscription, notice);
            if (result === 'sent') sent += 1;
            if (result === 'failed') stats.failed += 1;
            if (result === 'gone') await admin.from('push_subscriptions').delete().eq('endpoint', subscription.endpoint);
        }
        return sent;
    };
}
