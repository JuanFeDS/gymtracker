import * as Sentry from '@sentry/react';

const DSN = import.meta.env.VITE_SENTRY_DSN as string | undefined;

// Las URL llevan identificadores y la dimensión del pulso: nunca salen del celular.
export const stripQuery = (text: string) => text.replace(/\?[^\s"'?]*=[^\s"']*/g, '');

// Recorre el informe completo: las URL aparecen en nombres, descripciones y atributos.
export const scrub = <T>(value: T): T => {
    if (typeof value === 'string') return stripQuery(value) as T;
    if (Array.isArray(value)) return value.map(scrub) as T;
    if (value === null || typeof value !== 'object') return value;
    return Object.fromEntries(
        Object.entries(value)
            .filter(([key]) => !/query|fragment/i.test(key))
            .map(([key, item]) => [key, scrub(item)])
    ) as T;
};

export function initErrorReporting() {
    if (!DSN) return;
    Sentry.init({
        dsn: DSN,
        environment: import.meta.env.MODE,
        release: import.meta.env.VITE_SENTRY_RELEASE as string | undefined,
        integrations: [Sentry.browserTracingIntegration()],
        tracesSampleRate: import.meta.env.DEV ? 1 : 0.1,
        // En modo estático cada traza pasa entera por beforeSendTransaction y se puede limpiar.
        traceLifecycle: 'static',
        dataCollection: { userInfo: false, cookies: false, httpHeaders: false, httpBodies: [], urlQueryParams: false },
        // Sin migas de consola ni de red: podrían llevar datos de salud.
        beforeBreadcrumb: () => null,
        beforeSend(event) {
            delete event.user;
            return scrub(event);
        },
        beforeSendTransaction(event) {
            delete event.user;
            return scrub(event);
        }
    });
}

export function logError(message: string, detail?: unknown) {
    console.error(message, detail ?? '');
    if (!DSN) return;
    if (detail instanceof Error) Sentry.captureException(detail, { extra: { message } });
    else Sentry.captureMessage(typeof detail === 'string' ? `${message} ${detail}`.slice(0, 300) : message, 'error');
}
