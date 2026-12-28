const MODEL = 'gemini-3.5-flash-lite';
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;
const SLOW_MS = 15000;
const TIMEOUT_MS = 45000;
const RETRY_MS = 1000;

type LogError = (...parts: unknown[]) => void;

interface Request<T> {
    apiKey: string;
    system: string;
    user: string;
    schema: Record<string, unknown>;
    temperature?: number;
    maxOutputTokens?: number;
    // Lanza un error si la respuesta no trae lo esperado.
    read: (value: Record<string, unknown>) => T;
    logError: LogError;
}

export async function askGemini<T>({
    apiKey,
    system,
    user,
    schema,
    temperature = 0,
    maxOutputTokens = 1024,
    read,
    logError
}: Request<T>): Promise<T | null> {
    const startedAt = Date.now();
    const call = () =>
        fetch(GEMINI_URL, {
            method: 'POST',
            signal: AbortSignal.timeout(TIMEOUT_MS),
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
            body: JSON.stringify({
                systemInstruction: { parts: [{ text: system }] },
                contents: [{ role: 'user', parts: [{ text: user }] }],
                generationConfig: { temperature, maxOutputTokens, responseMimeType: 'application/json', responseSchema: schema }
            })
        }).catch((error) => {
            logError('Fallo de red al llamar a Gemini:', error.message);
            return null;
        });

    let response = await call();
    // 503 es saturación pasajera del servicio: un segundo intento suele bastar.
    if (response?.status === 503) {
        await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
        response = await call();
    }
    if (Date.now() - startedAt > SLOW_MS) logError('Gemini tardó más de lo normal (ms):', Date.now() - startedAt);

    if (!response || !response.ok) {
        logError('Gemini respondió con error:', response?.status, await response?.text());
        return null;
    }

    try {
        const result = await response.json();
        return read(JSON.parse(result?.candidates?.[0]?.content?.parts?.[0]?.text));
    } catch (error) {
        // El mensaje de un JSON mal formado cita la respuesta, que puede nombrar lo que la persona comió.
        logError('Respuesta de Gemini no interpretable:', error instanceof SyntaxError ? error.name : (error as Error).message);
        return null;
    }
}
