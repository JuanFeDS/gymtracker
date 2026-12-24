import * as Sentry from '@sentry/react';

const DSN = import.meta.env.VITE_SENTRY_DSN as string | undefined;

// Las URL llevan identificadores y la dimensión del pulso: nunca salen del celular.
export const stripQuery = (url: string) => url.split('?')[0];

export function initErrorReporting() {
    if (!DSN) return;
    Sentry.init({
        dsn: DSN,
        // Sin migas de consola ni de red: podrían llevar datos de salud.
        beforeBreadcrumb: () => null,
        beforeSend(event) {
            delete event.user;
            if (event.request?.url) event.request = { url: stripQuery(event.request.url) };
            return event;
        }
    });
}

export function logError(message: string, detail?: unknown) {
    console.error(message, detail ?? '');
    if (!DSN) return;
    if (detail instanceof Error) Sentry.captureException(detail, { extra: { message } });
    else Sentry.captureMessage(typeof detail === 'string' ? `${message} ${detail}`.slice(0, 300) : message, 'error');
}
