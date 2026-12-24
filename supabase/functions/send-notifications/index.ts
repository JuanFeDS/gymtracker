import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const PUBLIC_KEY = "BH6S5KS9XyFUDmWja7v8Sz7wnmRG4FNWs4VAh1FS920iOgXdVDbQHV4C3HM1oJMyaZbncOYv6ljC2LAO5K27GiI";
const CONTACT = "https://juanfeds.com/gymtracker/";
const UTC_OFFSET_HOURS = -5;
const TICK_MINUTES = 15;
const PULSE_WINDOWS = [[9, 11], [14, 17], [19, 21]];
const CLOSING_MINUTE = 21 * 60 + 30;
const DIMENSIONS = ["animo", "energia", "estres", "apetito", "dolor_muscular", "motivacion"];

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface Subscription {
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

interface Notice {
  body: string;
  url: string;
  tag: string;
}

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } });

async function deliver(admin: SupabaseClient, subscriptions: Subscription[], notice: Notice) {
  let sent = 0;
  for (const subscription of subscriptions) {
    try {
      await webpush.sendNotification(
        { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
        JSON.stringify({ title: "Root", ...notice }),
        { TTL: 3600, urgency: "high" },
      );
      sent += 1;
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) await admin.from("push_subscriptions").delete().eq("endpoint", subscription.endpoint);
      else console.error("No se pudo enviar el aviso:", status);
    }
  }
  return sent;
}

async function createPrompt(admin: SupabaseClient, userId: string, kind: "pulso" | "cierre_dia") {
  const { data, error } = await admin.from("prompts").insert({ user_id: userId, kind }).select("prompt_id").single();
  if (error) {
    console.error("No se registró el aviso:", error.message);
    return null;
  }
  return data.prompt_id as string;
}

async function notifyUser(admin: SupabaseClient, userId: string, subscriptions: Subscription[]) {
  const local = new Date(Date.now() + UTC_OFFSET_HOURS * 3600 * 1000);
  const today = local.toISOString().slice(0, 10);
  const minute = local.getUTCHours() * 60 + local.getUTCMinutes();
  const at = (minutes: number) =>
    new Date(Date.parse(`${today}T00:00:00Z`) + (minutes - UTC_OFFSET_HOURS * 60) * 60000).toISOString();

  const window = PULSE_WINDOWS.find(([start, end]) => minute >= start * 60 && minute < end * 60);
  if (window) {
    const { count: sentInWindow } = await admin.from("prompts").select("prompt_id", { count: "exact", head: true })
      .eq("user_id", userId).eq("kind", "pulso").gte("sent_at", at(window[0] * 60));
    const remainingTicks = Math.max(1, Math.ceil((window[1] * 60 - minute) / TICK_MINUTES));
    if (sentInWindow !== 0 || Math.random() >= 1 / remainingTicks) return 0;

    // Solo se consulta qué se respondió, nunca el valor ni la nota.
    const { data: answered } = await admin.from("wellbeing_checks").select("dimension")
      .eq("user_id", userId).gte("answered_at", at(0));
    const pending = DIMENSIONS.filter((dimension) => !(answered ?? []).some((check) => check.dimension === dimension));
    if (pending.length === 0) return 0;
    const { count: total } = await admin.from("prompts").select("prompt_id", { count: "exact", head: true })
      .eq("user_id", userId).eq("kind", "pulso");
    const dimension = pending[(total ?? 0) % pending.length];
    const promptId = await createPrompt(admin, userId, "pulso");
    if (!promptId) return 0;
    return deliver(admin, subscriptions, { body: "Pulso rápido, 10 segundos", url: `./?pulso=${dimension}&p=${promptId}`, tag: "pulso" });
  }

  if (minute >= CLOSING_MINUTE && minute < CLOSING_MINUTE + TICK_MINUTES) {
    const [already, meals, sleep] = await Promise.all([
      admin.from("prompts").select("prompt_id", { count: "exact", head: true })
        .eq("user_id", userId).eq("kind", "cierre_dia").gte("sent_at", at(0)),
      admin.from("meals").select("eaten_at", { count: "exact", head: true })
        .eq("user_id", userId).is("deleted_at", null).gte("eaten_at", at(0)),
      admin.from("sleep_logs").select("day", { count: "exact", head: true }).eq("user_id", userId).eq("day", today),
    ]);
    if (already.count !== 0 || (meals.count !== 0 && sleep.count !== 0)) return 0;
    if (!(await createPrompt(admin, userId, "cierre_dia"))) return 0;
    return deliver(admin, subscriptions, { body: "Registro pendiente", url: "./", tag: "cierre" });
  }

  return 0;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (req.method !== "POST") return jsonResponse({ error: "Método no permitido" }, 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // verify_jwt está apagado: o llega el secreto del cron o la sesión de una persona, que solo puede probarse a sí misma.
  const cronSecret = req.headers.get("x-cron-secret");
  let testUserId: string | null = null;
  if (cronSecret) {
    const { data: valid } = await admin.rpc("check_cron_secret", { candidate: cronSecret });
    if (valid !== true) return jsonResponse({ error: "No autorizado" }, 401);
  } else {
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data } = await admin.auth.getUser(token);
    if (!data.user) return jsonResponse({ error: "Debes iniciar sesión" }, 401);
    testUserId = data.user.id;
  }

  const privateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  if (!privateKey) {
    console.error("VAPID_PRIVATE_KEY no está configurada");
    return jsonResponse({ error: "Servicio no configurado" }, 500);
  }
  webpush.setVapidDetails(CONTACT, PUBLIC_KEY, privateKey);

  let query = admin.from("push_subscriptions").select("user_id, endpoint, p256dh, auth");
  if (testUserId) query = query.eq("user_id", testUserId);
  const { data: rows, error } = await query;
  if (error) {
    console.error("No se leyeron los dispositivos:", error.message);
    return jsonResponse({ error: "No se pudieron leer los dispositivos" }, 500);
  }
  const subscriptions = (rows ?? []) as Subscription[];

  // Con el secreto del cron, {test: true} envía de una vez, sin horario ni sorteo, para probar con la app cerrada.
  const body = await req.json().catch(() => null);
  // {pulse: "<dimensión>"} con el secreto del cron envía una pregunta real fuera de horario.
  if (cronSecret && DIMENSIONS.includes(body?.pulse)) {
    let sent = 0;
    for (const userId of new Set(subscriptions.map((subscription) => subscription.user_id))) {
      const promptId = await createPrompt(admin, userId, "pulso");
      if (!promptId) continue;
      const own = subscriptions.filter((subscription) => subscription.user_id === userId);
      sent += await deliver(admin, own, { body: "Pulso rápido, 10 segundos", url: `./?pulso=${body.pulse}&p=${promptId}`, tag: "pulso" });
    }
    return jsonResponse({ sent });
  }

  if (testUserId || body?.test === true) {
    const sent = await deliver(admin, subscriptions, { body: "Los avisos funcionan", url: "./", tag: "prueba" });
    return jsonResponse({ sent });
  }

  let sent = 0;
  for (const userId of new Set(subscriptions.map((subscription) => subscription.user_id))) {
    sent += await notifyUser(admin, userId, subscriptions.filter((subscription) => subscription.user_id === userId));
  }
  return jsonResponse({ sent });
});
