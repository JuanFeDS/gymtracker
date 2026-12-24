import { vi } from 'vitest';

type Handler = (request: Request) => Promise<Response>;

export const environment: Record<string, string | undefined> = {};

// Las funciones registran su manejador con Deno.serve: se captura para llamarlo directamente.
export async function loadFunction(load: () => Promise<unknown>): Promise<Handler> {
    let handler: Handler | undefined;
    vi.stubGlobal('Deno', { serve: (next: Handler) => (handler = next), env: { get: (name: string) => environment[name] } });
    vi.resetModules();
    await load();
    return handler!;
}

export const post = (body?: unknown, headers: Record<string, string> = {}) =>
    new Request('http://local/fn', { method: 'POST', headers, body: body === undefined ? undefined : JSON.stringify(body) });

export const session = (role = 'authenticated') => ({ Authorization: `Bearer x.${btoa(JSON.stringify({ role, sub: 'ana' }))}.y` });

export const gemini = (content: unknown) =>
    new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(content) }] } }] }), { status: 200 });
