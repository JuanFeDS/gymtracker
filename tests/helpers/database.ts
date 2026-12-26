import { vi } from 'vitest';

type Result = { data?: unknown; error?: unknown; count?: number; status?: number };
type Call = { table: string; steps: Array<[string, unknown[]]> };

// Imita el encadenado de supabase-js: cualquier filtro devuelve la misma consulta y al esperarla entrega lo preparado.
export function fakeDatabase() {
    const queued: Record<string, Result[]> = {};
    const calls: Call[] = [];
    const from = vi.fn((table: string) => {
        const call: Call = { table, steps: [] };
        calls.push(call);
        const next = () => ({
            data: null,
            error: null,
            ...((queued[table]?.length ?? 0) > 1 ? queued[table].shift() : queued[table]?.[0])
        });
        const query: object = new Proxy(
            {},
            {
                get(_, name: string) {
                    if (name === 'then') return (resolve: (value: unknown) => unknown) => resolve(next());
                    return (...args: unknown[]) => {
                        call.steps.push([name, args]);
                        return query;
                    };
                }
            }
        );
        return query;
    });
    return {
        from,
        calls,
        answer(table: string, ...results: Result[]) {
            queued[table] = results;
        },
        used: (table: string, step: string) =>
            calls
                .filter((call) => call.table === table)
                .flatMap((call) => call.steps.filter(([name]) => name === step).map(([, args]) => args)),
        reset() {
            Object.keys(queued).forEach((table) => delete queued[table]);
            calls.length = 0;
        }
    };
}
