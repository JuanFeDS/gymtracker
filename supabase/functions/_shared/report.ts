// El DSN es público: solo permite enviar informes, no leerlos.
const DSN = new URL("https://77cc51f09c372d4575a46449d961dabb@o4512658078171136.ingest.us.sentry.io/4512658092720128");
const ENDPOINT = `${DSN.protocol}//${DSN.host}/api${DSN.pathname}/envelope/?sentry_key=${DSN.username}&sentry_version=7`;
const MAX_PART = 150;
// Supabase la numera en cada despliegue: así se sabe qué versión de la función falló.
const release = () => (typeof Deno === "undefined" ? undefined : Deno.env.get("DENO_DEPLOYMENT_ID"));

declare const EdgeRuntime: { waitUntil(task: Promise<unknown>): void } | undefined;

// Solo salen mensajes cortos y códigos. Lo que va entre comillas puede ser un dato de la persona.
export const describe = (parts: unknown[]) =>
  parts
    .filter((part) => typeof part === "number" || (typeof part === "string" && part.length <= MAX_PART))
    .map((part) => String(part).replace(/"[^"]*"/g, '"…"'))
    .join(" ");

export const errorReporter = (fn: string) => (...parts: unknown[]) => {
  console.error(...parts);
  const eventId = crypto.randomUUID().replaceAll("-", "");
  const event = { event_id: eventId, platform: "javascript", level: "error", server_name: fn, release: release(), tags: { funcion: fn }, message: `${fn}: ${describe(parts)}` };
  const body = `${JSON.stringify({ event_id: eventId })}\n${JSON.stringify({ type: "event" })}\n${JSON.stringify(event)}`;
  const sending = fetch(ENDPOINT, { method: "POST", body }).catch(() => console.warn("No se pudo enviar el informe del error"));
  if (typeof EdgeRuntime !== "undefined") EdgeRuntime.waitUntil(sending);
};
