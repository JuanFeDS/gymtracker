import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { instantAt, localParts, safeZone } from "./time.ts";
import { errorReporter } from "../_shared/report.ts";

const logError = errorReporter("daily-report");

const MODEL = "gemini-3.5-flash-lite";
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
const MAX_NOTE_LENGTH = 300;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SYSTEM_PROMPT = `Eres el coach de hábitos de una app personal de comida, peso y gimnasio. Recibes los datos reales de un día y el contexto del día siguiente, y devuelves un cierre del día y un plan para mañana, en español.

Tono: calmo, directo y sin culpa ni regaños. Habla en segunda persona ("hoy llevaste..."). No des consejo médico.

Reglas:
- Usa solo los datos recibidos; no inventes comidas, pesos ni entrenos. Si falta un dato, dilo en una frase.
- "resumen": 3 o 4 frases con números concretos del día (calorías, proteína, peso, entreno) comparados con las metas.
- "balance": una frase sobre cómo quedó el día frente a la meta de calorías y de proteína.
- "aciertos": hasta 3 cosas que sí salieron bien, concretas.
- "plan_comida": 3 a 5 elementos, uno por momento del día, usando alimentos que la persona ya come según su historial, con cantidades en gramos, y buscando cerrar la meta de proteína del día.
- "plan_entrenamiento": una recomendación para mañana. Si "disponibilidad_gimnasio" es false, NO planees gimnasio: propón una pausa activa o una caminata corta, o descanso. Si es true y la última sesión fue ayer o hoy, prioriza recuperar; si pasaron 2 días o más, propone el siguiente día de la rutina con ejercicios del historial.
- "meta_gimnasio" trae la meta semanal de días de gimnasio, los días ya entrenados esta semana (de lunes a hoy) y los días que quedan de la semana contando mañana. Si faltan días para la meta y quedan casi justos, prioriza ir mañana (si hay disponibilidad); si ya cumplió la meta, descansar o hacer movilidad es válido y dilo; si no hay meta, ignora este dato. Menciónalo en "plan_entrenamiento" en una frase, sin presionar.
- "plan_descanso": hora sugerida para acostarse y levantarse. Usa "sueno" (meta de horas y últimas noches con horas y calidad 1-5) y "horas_dormidas_anoche"; si las últimas noches quedaron por debajo de la meta, propone acostarse antes y dilo con el dato; apunta a la meta de horas (7 si no hay meta).
- Respeta cualquier restricción de la nota de mañana.`;

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    resumen: { type: "STRING" },
    balance: { type: "STRING" },
    aciertos: { type: "ARRAY", items: { type: "STRING" } },
    plan_comida: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { momento: { type: "STRING" }, sugerencia: { type: "STRING" } },
        required: ["momento", "sugerencia"],
      },
    },
    plan_entrenamiento: { type: "STRING" },
    plan_descanso: { type: "STRING" },
  },
  required: ["resumen", "balance", "aciertos", "plan_comida", "plan_entrenamiento", "plan_descanso"],
};

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });

const shiftDay = (day: string, delta: number) => new Date(Date.parse(`${day}T12:00:00Z`) + delta * 86400000).toISOString().slice(0, 10);

const round1 = (value: number) => Math.round(value * 10) / 10;

interface WorkoutRow {
  started_at: string;
  notes: string | null;
  workout_sets: Array<{ reps: number; weight_kg: number; exercises: { name: string } | null }> | null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS_HEADERS });
  if (req.method !== "POST") return jsonResponse({ error: "Método no permitido" }, 405);

  const authorization = req.headers.get("Authorization") ?? "";
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authorization } },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser(authorization.replace(/^Bearer\s+/i, ""));
  if (userError || !userData.user) return jsonResponse({ error: "Debes iniciar sesión" }, 401);
  const userId = userData.user.id;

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

  const day = typeof input.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.day) ? input.day : null;
  const gymAvailable = typeof input.gym_available === "boolean" ? input.gym_available : null;
  const note = typeof input.tomorrow_note === "string" ? input.tomorrow_note.trim().slice(0, MAX_NOTE_LENGTH) : "";
  const sleepHours = Number.isFinite(Number(input.sleep_hours)) && Number(input.sleep_hours) > 0 ? Number(input.sleep_hours) : null;
  const goals = {
    kcal: Number(input.goal_kcal) > 0 ? Number(input.goal_kcal) : null,
    proteina_g: Number(input.goal_protein_g) > 0 ? Number(input.goal_protein_g) : null,
  };
  if (!day || gymAvailable === null) return jsonResponse({ error: "Faltan el día o la disponibilidad para mañana" }, 400);

  const { data: zoneRow } = await supabase.from("profiles").select("timezone").eq("user_id", userId).maybeSingle();
  const zone = safeZone(zoneRow?.timezone);
  const startOf = (value: string) => instantAt(value, 0, zone).toISOString();
  const localDay = (iso: string) => localParts(new Date(iso), zone).day;
  const localTime = (iso: string) => {
    const { minute } = localParts(new Date(iso), zone);
    return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
  };

  const tomorrow = shiftDay(day, 1);
  const weekStart = shiftDay(day, -6);

  const dayOfWeek = new Date(`${day}T12:00:00Z`).getUTCDay();
  const daysSinceMonday = (dayOfWeek + 6) % 7;
  const weekMonday = shiftDay(day, -daysSinceMonday);

  const [mealsResult, weightsResult, workoutsResult, profileResult, sleepResult] = await Promise.all([
    supabase
      .from("meals")
      .select("eaten_at, moment, description, kcal, protein_g")
      .is("deleted_at", null)
      .gte("eaten_at", startOf(weekStart))
      .lt("eaten_at", startOf(tomorrow))
      .order("eaten_at"),
    supabase
      .from("measurements")
      .select("value, measured_at")
      .eq("kind", "weight")
      .is("deleted_at", null)
      .order("measured_at", { ascending: false })
      .limit(10),
    supabase
      .from("workouts")
      .select("started_at, ended_at, notes, workout_sets(reps, weight_kg, exercises(name))")
      .is("deleted_at", null)
      .is("workout_sets.deleted_at", null)
      .gte("started_at", startOf(shiftDay(day, -13)))
      .lt("started_at", startOf(tomorrow))
      .order("started_at", { ascending: false }),
    supabase.from("profiles").select("gym_days_per_week, sleep_goal_hours").eq("user_id", userId).maybeSingle(),
    supabase
      .from("sleep_logs")
      .select("day, hours, quality")
      .gte("day", weekStart)
      .lte("day", day)
      .order("day"),
  ]);

  if (mealsResult.error || weightsResult.error || workoutsResult.error) {
    logError("Error leyendo datos:", mealsResult.error?.message, weightsResult.error?.message, workoutsResult.error?.message);
    return jsonResponse({ error: "No se pudieron leer tus datos" }, 500);
  }

  const meals = mealsResult.data ?? [];
  const todayMeals = meals
    .filter((meal) => localDay(meal.eaten_at) === day)
    .map((meal) => ({ hora: localTime(meal.eaten_at), momento: meal.moment, descripcion: meal.description, kcal: meal.kcal, proteina_g: meal.protein_g }));

  const totalsByDay: Record<string, { kcal: number; proteina_g: number }> = {};
  meals.forEach((meal) => {
    const key = localDay(meal.eaten_at);
    totalsByDay[key] ??= { kcal: 0, proteina_g: 0 };
    totalsByDay[key].kcal += meal.kcal ?? 0;
    totalsByDay[key].proteina_g = round1(totalsByDay[key].proteina_g + Number(meal.protein_g ?? 0));
  });

  const frequentFoods = [...new Set(meals.map((meal) => meal.description))].slice(-12);

  const workouts = ((workoutsResult.data ?? []) as unknown as WorkoutRow[]).map((workout) => {
    const grouped: Record<string, string[]> = {};
    (workout.workout_sets ?? []).forEach((set) => {
      const name = set.exercises?.name ?? "Ejercicio";
      grouped[name] ??= [];
      grouped[name].push(`${set.reps}x${set.weight_kg}kg`);
    });
    return { dia: localDay(workout.started_at), notas: workout.notes, ejercicios: grouped };
  });

  const gymGoalDays = profileResult.data?.gym_days_per_week ? Number(profileResult.data.gym_days_per_week) : null;
  const trainedThisWeek = new Set(workouts.filter((workout) => workout.dia >= weekMonday && workout.dia <= day).map((workout) => workout.dia)).size;

  const sleepNights = (sleepResult.data ?? []).map((night) => ({ dia: night.day as string, horas: Number(night.hours), calidad: night.quality as number | null }));

  const payload = {
    dia: day,
    meta_gimnasio: {
      dias_por_semana: gymGoalDays,
      dias_entrenados_esta_semana: trainedThisWeek,
      dias_que_quedan_contando_manana: 6 - daysSinceMonday,
    },
    metas: goals,
    comidas_de_hoy: todayMeals,
    totales_ultimos_7_dias: totalsByDay,
    comidas_habituales: frequentFoods,
    pesos_recientes: (weightsResult.data ?? []).map((weight) => ({ dia: localDay(weight.measured_at), kg: Number(weight.value) })),
    entrenamientos_ultimos_14_dias: workouts,
    sueno: {
      meta_horas: profileResult.data?.sleep_goal_hours ? Number(profileResult.data.sleep_goal_hours) : null,
      ultimas_noches: sleepNights,
    },
    horas_dormidas_anoche: sleepHours ?? sleepNights.find((night) => night.dia === day)?.horas ?? null,
    manana: { dia: tomorrow, disponibilidad_gimnasio: gymAvailable, nota: note || null },
  };

  const { data: allowed, error: quotaError } = await supabase.rpc("consume_ai_quota", { quota_kind: "resumen" });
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
        temperature: 0.4,
        maxOutputTokens: 2048,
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
    return jsonResponse({ error: "No se pudo generar el resumen" }, 502);
  }

  let content: Record<string, unknown>;
  try {
    const result = await geminiResponse.json();
    content = JSON.parse(result?.candidates?.[0]?.content?.parts?.[0]?.text);
    if (typeof content.resumen !== "string" || !Array.isArray(content.plan_comida)) throw new Error("Respuesta incompleta");
  } catch (error) {
    // El mensaje de un JSON mal formado cita la respuesta, que puede nombrar lo que la persona comió.
    logError("Respuesta de Gemini no interpretable:", error instanceof SyntaxError ? error.name : (error as Error).message);
    return jsonResponse({ error: "No se pudo generar el resumen" }, 502);
  }

  const { error: reportError } = await supabase.from("daily_reports").upsert(
    { user_id: userId, day, tomorrow_gym_available: gymAvailable, tomorrow_note: note || null, content, updated_at: new Date().toISOString() },
    { onConflict: "user_id,day" },
  );
  if (reportError) {
    logError("No se guardó el resumen:", reportError.message);
    return jsonResponse({ error: "No se pudo guardar el resumen" }, 500);
  }

  return jsonResponse({ day, tomorrow_gym_available: gymAvailable, tomorrow_note: note || null, content });
});
