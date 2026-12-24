import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { errorReporter } from "../_shared/report.ts";

const logError = errorReporter("delete-account");

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (req.method !== "POST") return jsonResponse({ error: "Método no permitido" }, 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  // El id sale siempre de la sesión, nunca del cuerpo: cada quien solo puede borrarse a sí mismo.
  const { data, error: userError } = await admin.auth.getUser(token);
  if (userError || !data.user) return jsonResponse({ error: "Debes iniciar sesión" }, 401);

  const { error } = await admin.auth.admin.deleteUser(data.user.id);
  if (error) {
    logError("No se eliminó la cuenta:", error.message);
    return jsonResponse({ error: "No se pudo eliminar la cuenta" }, 500);
  }
  return jsonResponse({ deleted: true });
});
