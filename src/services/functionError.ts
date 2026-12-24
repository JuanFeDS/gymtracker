export const statusOf = (error: unknown) => (error as { context?: Response } | null)?.context?.status;

// Las funciones con IA responden 429 cuando la persona agota su cupo del día.
export async function functionErrorMessage(error: unknown, fallback: string): Promise<string> {
    const response = (error as { context?: Response } | null)?.context;
    return response?.status === 429 ? 'Llegaste al límite de hoy. Vuelve a intentarlo mañana.' : fallback;
}
