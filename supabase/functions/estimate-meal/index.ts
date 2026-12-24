import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { errorReporter } from "../_shared/report.ts";

const logError = errorReporter("estimate-meal");

const MODEL = "gemini-3.5-flash-lite";
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
const MAX_DESCRIPTION_LENGTH = 600;
const MAX_KCAL = 5000;
const MAX_PROTEIN_G = 300;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SYSTEM_PROMPT = `Eres un asistente que estima calorías y proteína de una comida a partir de su descripción en español.

Reglas:
- Suma TODOS los alimentos y bebidas con calorías de la descripción, incluidos jugos, gaseosas, salsas y aceite de cocción.
- Interpreta las porciones en medidas caseras colombianas (taza, cucharada, mediana, grande). Si no hay porción, asume una porción promedio de un adulto.
- Usa valores típicos de la comida colombiana (arepa, fríjoles, arroz, carne asada, plátano, sancocho, bandeja paisa, etc.).
- Devuelve un elemento en "items" por cada alimento o bebida, con la porción asumida en "name" (por ejemplo "arroz blanco, 1 taza") y su aporte en kcal y gramos de proteína. No calcules totales.
- Un solo valor por alimento, no rangos.
- Si la descripción trae calorías o proteína de la etiqueta de un producto (por ejemplo "215 kcal" o "3,8 g de proteína por porción"), úsalas tal cual para ese alimento en lugar de estimarlas. Si la cifra es por porción y se indican varias porciones, multiplícala.
- Si la descripción no contiene comida o bebida, devuelve "items" vacío.`;

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          kcal: { type: "NUMBER" },
          protein_g: { type: "NUMBER" },
        },
        required: ["name", "kcal", "protein_g"],
      },
    },
  },
  required: ["items"],
};

interface FoodItem {
  name: string;
  kcal: number;
  protein_g: number;
}

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });

// Gemini a veces devuelve tildes como entidades HTML (&#237;) en los nombres.
const decodeHtmlEntities = (value: string) =>
  value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, "&");

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max);

// verify_jwt también acepta la anon key, que es pública: aquí se exige el JWT de un usuario con sesión.
const isAuthenticatedUser = (req: Request): boolean => {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return false;
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return payload.role === "authenticated" && typeof payload.sub === "string";
  } catch {
    return false;
  }
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Método no permitido" }, 405);
  }
  if (!isAuthenticatedUser(req)) {
    return jsonResponse({ error: "Debes iniciar sesión" }, 401);
  }

  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) {
    logError("GEMINI_API_KEY no está configurada");
    return jsonResponse({ error: "Servicio no configurado" }, 500);
  }

  let description: string;
  try {
    const body = await req.json();
    description = typeof body?.description === "string" ? body.description.trim() : "";
  } catch {
    return jsonResponse({ error: "Cuerpo inválido" }, 400);
  }

  if (!description || description.length > MAX_DESCRIPTION_LENGTH) {
    return jsonResponse({ error: `La descripción debe tener entre 1 y ${MAX_DESCRIPTION_LENGTH} caracteres` }, 400);
  }

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: allowed, error: quotaError } = await supabase.rpc("consume_ai_quota", { quota_kind: "comida" });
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
      contents: [{ role: "user", parts: [{ text: description }] }],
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
    return jsonResponse({ error: "No se pudo estimar la comida" }, 502);
  }

  try {
    const payload = await geminiResponse.json();
    const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    const estimate = JSON.parse(text);

    if (!Array.isArray(estimate.items)) {
      throw new Error("Estimación sin items");
    }
    const items: FoodItem[] = estimate.items.map((item: Record<string, unknown>) => ({
      name: decodeHtmlEntities(String(item.name)),
      kcal: Number(item.kcal),
      protein_g: Number(item.protein_g),
    }));
    if (items.some((item) => !Number.isFinite(item.kcal) || !Number.isFinite(item.protein_g))) {
      throw new Error("Estimación sin números válidos");
    }

    const totalKcal = items.reduce((sum, item) => sum + item.kcal, 0);
    const totalProteinG = items.reduce((sum, item) => sum + item.protein_g, 0);

    return jsonResponse({
      kcal: Math.round(clamp(totalKcal, MAX_KCAL)),
      protein_g: Math.round(clamp(totalProteinG, MAX_PROTEIN_G) * 10) / 10,
      items: items.map((item) => `${item.name} (~${Math.round(item.kcal)} kcal, ${Math.round(item.protein_g * 10) / 10} g proteína)`),
    });
  } catch (error) {
    // El mensaje de un JSON mal formado cita la respuesta, que puede nombrar lo que la persona comió.
    logError("Respuesta de Gemini no interpretable:", error instanceof SyntaxError ? error.name : (error as Error).message);
    return jsonResponse({ error: "No se pudo estimar la comida" }, 502);
  }
});
