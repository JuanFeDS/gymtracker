import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { adminClient } from '../_shared/clients.ts';
import { bearer, jsonResponse, preflight } from '../_shared/http.ts';
import { errorReporter } from '../_shared/report.ts';

const logError = errorReporter('delete-account');

Deno.serve(async (req: Request) => {
    if (req.method === 'OPTIONS') return preflight();
    if (req.method !== 'POST') return jsonResponse({ error: 'Método no permitido' }, 405);

    const admin = adminClient();
    const token = bearer(req);
    // El id sale siempre de la sesión, nunca del cuerpo: cada quien solo puede borrarse a sí mismo.
    const { data, error: userError } = await admin.auth.getUser(token);
    if (userError || !data.user) return jsonResponse({ error: 'Debes iniciar sesión' }, 401);

    const { error } = await admin.auth.admin.deleteUser(data.user.id);
    if (error) {
        logError('No se eliminó la cuenta:', error.message);
        return jsonResponse({ error: 'No se pudo eliminar la cuenta' }, 500);
    }
    return jsonResponse({ deleted: true });
});
