import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { createDelivery, type Subscription } from "./delivery.ts";
import { dailyPlan, DIMENSIONS, dueSlot, pickDimension } from "./schedule.ts";
import { instantAt, localParts, safeZone } from "./time.ts";

const CLOSING_MINUTE = 21 * 60 + 30;
const TICK_MINUTES = 15;
const HISTORY_DAYS = 30;

type Deliver = Awaited<ReturnType<typeof createDelivery>>;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } });

async function createPrompt(admin: SupabaseClient, userId: string, kind: "pulso" | "cierre_dia", dimension?: string) {
  const { data, error } = await admin.from("prompts").insert({ user_id: userId, kind, dimension }).select("prompt_id").single();
  if (error) {
    console.error("No se registró el aviso:", error.message);
    return null;
  }
  return data.prompt_id as string;
}

async function sendPulse(admin: SupabaseClient, deliver: Deliver, userId: string, subscriptions: Subscription[], dimension: string) {
  const promptId = await createPrompt(admin, userId, "pulso", dimension);
  if (!promptId) return 0;
  return deliver(subscriptions, { body: "Pulso rápido, 10 segundos", url: `./?pulso=${dimension}&p=${promptId}`, tag: "pulso" });
}

async function notifyUser(admin: SupabaseClient, deliver: Deliver, userId: string, subscriptions: Subscription[], zone: string) {
  const { day, minute } = localParts(new Date(), zone);
  const dayStart = instantAt(day, 0, zone).toISOString();

  const slot = dueSlot(dailyPlan(userId, day), minute);
  if (slot !== undefined) {
    const since = new Date(Date.now() - HISTORY_DAYS * 86400000).toISOString();
    // Solo se consulta qué se preguntó o respondió, nunca el valor ni la nota.
    const [prompts, answered] = await Promise.all([
      admin.from("prompts").select("dimension, sent_at").eq("user_id", userId).eq("kind", "pulso").gte("sent_at", since),
      admin.from("wellbeing_checks").select("dimension").eq("user_id", userId).gte("answered_at", dayStart),
    ]);
    if (prompts.error || answered.error) return 0;
    const history = prompts.data.map((prompt) => ({ dimension: prompt.dimension as string, ...localParts(new Date(prompt.sent_at), zone) }));
    if (history.some((item) => item.day === day && item.minute >= slot)) return 0;
    const askedToday = history.filter((item) => item.day === day).map((item) => item.dimension);
    const dimension = pickDimension(history, new Set([...askedToday, ...answered.data.map((check) => check.dimension)]), minute);
    return dimension ? sendPulse(admin, deliver, userId, subscriptions, dimension) : 0;
  }

  if (minute >= CLOSING_MINUTE && minute < CLOSING_MINUTE + TICK_MINUTES) {
    const [already, meals, sleep] = await Promise.all([
      admin.from("prompts").select("prompt_id", { count: "exact", head: true })
        .eq("user_id", userId).eq("kind", "cierre_dia").gte("sent_at", dayStart),
      admin.from("meals").select("eaten_at", { count: "exact", head: true })
        .eq("user_id", userId).is("deleted_at", null).gte("eaten_at", dayStart),
      admin.from("sleep_logs").select("day", { count: "exact", head: true }).eq("user_id", userId).eq("day", day),
    ]);
    if (already.count !== 0 || (meals.count !== 0 && sleep.count !== 0)) return 0;
    if (!(await createPrompt(admin, userId, "cierre_dia"))) return 0;
    return deliver(subscriptions, { body: "Registro pendiente", url: "./", tag: "cierre" });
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

  // Con el secreto del cron, las pruebas exigen user_id: nunca se envían a todos.
  const body = await req.json().catch(() => null);
  const isManual = body?.test === true || DIMENSIONS.includes(body?.pulse);
  if (cronSecret && isManual) {
    if (typeof body.user_id !== "string") return jsonResponse({ error: "Falta user_id" }, 400);
    testUserId = body.user_id;
  }

  let query = admin.from("push_subscriptions").select("user_id, platform, endpoint, p256dh, auth");
  if (testUserId) query = query.eq("user_id", testUserId);
  const { data: rows, error } = await query;
  if (error) {
    console.error("No se leyeron los dispositivos:", error.message);
    return jsonResponse({ error: "No se pudieron leer los dispositivos" }, 500);
  }
  const subscriptions = (rows ?? []) as Subscription[];
  const users = [...new Set(subscriptions.map((subscription) => subscription.user_id))];
  const ofUser = (userId: string) => subscriptions.filter((subscription) => subscription.user_id === userId);
  const deliver = await createDelivery(admin);
  let sent = 0;

  // {pulse: "<dimensión>"} con el secreto del cron envía una pregunta real fuera de horario.
  if (cronSecret && DIMENSIONS.includes(body?.pulse)) {
    for (const userId of users) sent += await sendPulse(admin, deliver, userId, ofUser(userId), body.pulse);
  } else if (testUserId) {
    sent = await deliver(subscriptions, { body: "Los avisos funcionan", url: "./", tag: "prueba" });
  } else {
    const { data: profiles } = await admin.from("profiles").select("user_id, timezone").in("user_id", users);
    const zones = new Map((profiles ?? []).map((profile) => [profile.user_id as string, profile.timezone as string]));
    for (const userId of users) {
      try {
        sent += await notifyUser(admin, deliver, userId, ofUser(userId), safeZone(zones.get(userId)));
      } catch (error) {
        console.error("Falló el aviso de un usuario:", (error as Error).message);
      }
    }
  }
  return jsonResponse({ sent });
});
