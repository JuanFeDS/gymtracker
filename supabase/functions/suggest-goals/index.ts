import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { errorReporter } from "../_shared/report.ts";

const logError = errorReporter("suggest-goals");

const MODEL = "gemini-3.5-flash-lite";
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
const GOAL_TYPES = ["subir", "mantener", "bajar"];
const SEXES = ["hombre", "mujer"];
const ACTIVITY_LEVELS = ["sedentario", "ligero", "moderado", "alto"];
const MIN_KCAL = 1200;
const MAX_KCAL = 6000;
const MIN_PROTEIN_G = 40;
const MAX_PROTEIN_G = 300;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SYSTEM_PROMPT = `Eres un asistente de nutrición deportiva. Recibes el objetivo de peso de una persona y sus datos, y propones una meta diaria de calorías y de proteína, en español.

Cómo calcular:
- Gasto diario: si hay estatura, edad y sexo, usa Mifflin-St Jeor para la tasa metabólica basal; si falta alguno, estima con el peso y dilo. Multiplica por el factor de actividad: sedentario 1,2; ligero 1,375; moderado 1,55; alto 1,725. Si no hay nivel de actividad, usa 1,4.
- Ajuste por objetivo: "subir" suma un superávit y "bajar" resta un déficit equivalentes al ritmo pedido (kg por semana x 7700 / 7 kcal al día); "mantener" no ajusta.
- Límites de seguridad: el déficit no pasa del 25 % del gasto y el superávit no pasa del 20 %. Si el ritmo pedido los supera, usa el límite y explícalo en "advertencia".
- Proteína: 2,0 g por kg de peso actual para subir, 2,2 para bajar y 1,8 para mantener.

Reglas:
- "explicacion": 3 o 4 frases, calmas y claras, con los supuestos (qué dato usaste y cuál faltó).
- "advertencia": una frase si el ritmo era demasiado agresivo o faltan datos clave; si no hay nada que advertir, cadena vacía.
- Esto no es consejo médico; no lo repitas en cada frase.`;

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    kcal: { type: "NUMBER" },
    protein_g: { type: "NUMBER" },
    explicacion: { type: "STRING" },
    advertencia: { type: "STRING" },
  },
  required: ["kcal", "protein_g", "explicacion", "advertencia"],
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
const optionalNumber = (value: unknown) => (Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : null);
const optionalChoice = (value: unknown, options: string[]) => (typeof value === "string" && options.includes(value) ? value : null);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (req.method !== "POST") return jsonResponse({ error: "Método no permitido" }, 405);

  const authorization = req.headers.get("Authorization") ?? "";
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authorization } },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser(authorization.replace(/^Bearer\s+/i, ""));
  if (userError || !userData.user) return jsonResponse({ error: "Debes iniciar sesión" }, 401);

  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) {
    logError("GEMINI_API_KEY no está configurada");
    return jsonResponse({ error: "Servicio no configurado" }, 500);
  }

  let input: Record<string, unknown>;
  try {
    input = await req.json();
  } catch {
    return jsonResponse({ error: "Cuerpo inválido" }, 400);
  }

  const goalType = optionalChoice(input.goal_type, GOAL_TYPES);
  if (!goalType) return jsonResponse({ error: "Falta el objetivo" }, 400);

  const { data: weights, error: weightError } = await supabase
    .from("measurements")
    .select("value")
    .eq("kind", "weight")
    .is("deleted_at", null)
    .order("measured_at", { ascending: false })
    .limit(1);
  if (weightError) {
    logError("No se pudo leer el peso:", weightError.message);
    return jsonResponse({ error: "No se pudo leer tu peso" }, 500);
  }
  const currentWeight = weights && weights.length > 0 ? Number(weights[0].value) : null;
  if (currentWeight === null) return jsonResponse({ error: "Registra tu peso primero" }, 422);

  const birthYear = optionalNumber(input.birth_year);
  const payload = {
    objetivo: goalType,
    peso_actual_kg: currentWeight,
    peso_objetivo_kg: optionalNumber(input.target_weight_kg),
    ritmo_kg_por_semana: goalType === "mantener" ? 0 : optionalNumber(input.weekly_pace_kg),
    estatura_cm: optionalNumber(input.height_cm),
    edad: birthYear ? new Date().getFullYear() - birthYear : null,
    sexo: optionalChoice(input.sex, SEXES),
    actividad: optionalChoice(input.activity_level, ACTIVITY_LEVELS),
  };

  const { data: allowed, error: quotaError } = await supabase.rpc("consume_ai_quota", { quota_kind: "meta" });
  if (quotaError) {
    logError("No se pudo revisar el cupo:", quotaError.message);
    return jsonResponse({ error: "No se pudo revisar el límite de hoy. Intenta de nuevo." }, 500);
  }
  if (allowed !== true) return jsonResponse({ error: "Llegaste al límite de hoy. Vuelve a intentarlo mañana." }, 429);

  const geminiResponse = await fetch(GEMINI_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: "user", parts: [{ text: JSON.stringify(payload) }] }],
      generationConfig: {
        temperature: 0,
        maxOutputTokens: 1024,
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
      },
    }),
  }).catch((error) => {
    logError("Fallo de red al llamar a Gemini:", error.message);
    return null;
  });

  if (!geminiResponse || !geminiResponse.ok) {
    logError("Gemini respondió con error:", geminiResponse?.status, await geminiResponse?.text());
    return jsonResponse({ error: "No se pudo calcular la meta" }, 502);
  }

  try {
    const result = await geminiResponse.json();
    const suggestion = JSON.parse(result?.candidates?.[0]?.content?.parts?.[0]?.text);
    const kcal = Number(suggestion.kcal);
    const proteinG = Number(suggestion.protein_g);
    if (!Number.isFinite(kcal) || !Number.isFinite(proteinG) || typeof suggestion.explicacion !== "string") {
      throw new Error("Sugerencia inválida");
    }
    return jsonResponse({
      kcal: Math.round(clamp(kcal, MIN_KCAL, MAX_KCAL)),
      protein_g: Math.round(clamp(proteinG, MIN_PROTEIN_G, MAX_PROTEIN_G)),
      explicacion: suggestion.explicacion,
      advertencia: typeof suggestion.advertencia === "string" ? suggestion.advertencia : "",
      peso_actual_kg: currentWeight,
    });
  } catch (error) {
    // El mensaje de un JSON mal formado cita la respuesta, que puede nombrar lo que la persona comió.
    logError("Respuesta de Gemini no interpretable:", error instanceof SyntaxError ? error.name : (error as Error).message);
    return jsonResponse({ error: "No se pudo calcular la meta" }, 502);
  }
});
