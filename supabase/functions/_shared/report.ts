// El DSN es público: solo permite enviar informes, no leerlos.
const DSN = new URL('https://77cc51f09c372d4575a46449d961dabb@o4512658078171136.ingest.us.sentry.io/4512658092720128');
const ENDPOINT = `${DSN.protocol}//${DSN.host}/api${DSN.pathname}/envelope/?sentry_key=${DSN.username}&sentry_version=7`;
const MAX_PART = 150;
// Supabase la numera en cada despliegue: así se sabe qué versión de la función falló.
const release = () => (typeof Deno === 'undefined' ? undefined : Deno.env.get('DENO_DEPLOYMENT_ID'));

declare const EdgeRuntime: { waitUntil(task: Promise<unknown>): void } | undefined;

// Solo salen mensajes cortos y códigos. Lo que va entre comillas puede ser un dato de la persona.
export const describe = (parts: unknown[]) =>
    parts
        .filter((part) => typeof part === 'number' || (typeof part === 'string' && part.length <= MAX_PART))
        .map((part) => String(part).replace(/"[^"]*"/g, '"…"'))
        .join(' ');

const newId = () => crypto.randomUUID().replaceAll('-', '');

// La pila local (pruebas y CI) usa http: sus errores no van al Sentry de producción.
const isLocal = () => typeof Deno !== 'undefined' && (Deno.env.get('SUPABASE_URL') ?? '').startsWith('http://');

function send(type: 'event' | 'check_in', id: string, item: unknown) {
    if (isLocal()) return;
    const body = `${JSON.stringify({ event_id: id })}\n${JSON.stringify({ type })}\n${JSON.stringify(item)}`;
    const sending = fetch(ENDPOINT, { method: 'POST', body }).catch(() => console.warn('No se pudo enviar el informe a Sentry'));
    if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(sending);
}

// Sentry avisa por correo si una tarea programada falla o deja de reportarse.
export const checkIn = (monitor: string, crontab: string, ok: boolean) => {
    const id = newId();
    send('check_in', id, {
        check_in_id: id,
        monitor_slug: monitor,
        status: ok ? 'ok' : 'error',
        monitor_config: {
            schedule: { type: 'crontab', value: crontab },
            checkin_margin: 10,
            max_runtime: 5,
            timezone: 'UTC',
            failure_issue_threshold: 2
        }
    });
};

export const errorReporter =
    (fn: string) =>
    (...parts: unknown[]) => {
        console.error(...parts);
        const eventId = newId();
        const event = {
            event_id: eventId,
            platform: 'javascript',
            level: 'error',
            server_name: fn,
            release: release(),
            tags: { funcion: fn },
            message: `${fn}: ${describe(parts)}`
        };
        send('event', eventId, event);
    };
