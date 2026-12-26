import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { askGemini } from '../_shared/gemini.ts';
import { sessionUserId, userClient } from '../_shared/clients.ts';
import { jsonResponse, preflight } from '../_shared/http.ts';
import { takeQuota } from '../_shared/quota.ts';
import { errorReporter } from '../_shared/report.ts';

const logError = errorReporter('estimate-meal');

const MAX_DESCRIPTION_LENGTH = 600;
const MAX_KCAL = 5000;
const MAX_PROTEIN_G = 300;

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
    type: 'OBJECT',
    properties: {
        items: {
            type: 'ARRAY',
            items: {
                type: 'OBJECT',
                properties: {
                    name: { type: 'STRING' },
                    kcal: { type: 'NUMBER' },
                    protein_g: { type: 'NUMBER' }
                },
                required: ['name', 'kcal', 'protein_g']
            }
        }
    },
    required: ['items']
};

interface FoodItem {
    name: string;
    kcal: number;
    protein_g: number;
}

// Gemini a veces devuelve tildes como entidades HTML (&#237;) en los nombres.
const decodeHtmlEntities = (value: string) =>
    value
        .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
        .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
        .replace(/&amp;/g, '&');

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max);

const readItems = (estimate: Record<string, unknown>): FoodItem[] => {
    if (!Array.isArray(estimate.items)) throw new Error('Estimación sin items');
    const items = estimate.items.map((item: Record<string, unknown>) => ({
        name: decodeHtmlEntities(String(item.name)),
        kcal: Number(item.kcal),
        protein_g: Number(item.protein_g)
    }));
    if (items.some((item) => !Number.isFinite(item.kcal) || !Number.isFinite(item.protein_g)))
        throw new Error('Estimación sin números válidos');
    return items;
};

Deno.serve(async (req: Request) => {
    if (req.method === 'OPTIONS') return preflight();
    if (req.method !== 'POST') return jsonResponse({ error: 'Método no permitido' }, 405);

    // verify_jwt también acepta la anon key, que es pública: aquí se exige una sesión de persona.
    const userId = await sessionUserId(req, userClient(req));
    if (!userId) return jsonResponse({ error: 'Debes iniciar sesión' }, 401);

    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) {
        logError('GEMINI_API_KEY no está configurada');
        return jsonResponse({ error: 'Servicio no configurado' }, 500);
    }

    let description: string;
    try {
        const body = await req.json();
        description = typeof body?.description === 'string' ? body.description.trim() : '';
    } catch {
        return jsonResponse({ error: 'Cuerpo inválido' }, 400);
    }

    if (!description || description.length > MAX_DESCRIPTION_LENGTH) {
        return jsonResponse({ error: `La descripción debe tener entre 1 y ${MAX_DESCRIPTION_LENGTH} caracteres` }, 400);
    }

    const denied = await takeQuota(userId, 'comida', logError);
    if (denied) return denied;

    const items = await askGemini({ apiKey, system: SYSTEM_PROMPT, user: description, schema: RESPONSE_SCHEMA, read: readItems, logError });
    if (!items) return jsonResponse({ error: 'No se pudo estimar la comida' }, 502);

    const totalKcal = items.reduce((sum, item) => sum + item.kcal, 0);
    const totalProteinG = items.reduce((sum, item) => sum + item.protein_g, 0);

    return jsonResponse({
        kcal: Math.round(clamp(totalKcal, MAX_KCAL)),
        protein_g: Math.round(clamp(totalProteinG, MAX_PROTEIN_G) * 10) / 10,
        items: items.map((item) => `${item.name} (~${Math.round(item.kcal)} kcal, ${Math.round(item.protein_g * 10) / 10} g proteína)`)
    });
});
