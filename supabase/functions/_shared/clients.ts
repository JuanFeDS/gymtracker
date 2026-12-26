import { createClient } from 'npm:@supabase/supabase-js@2';
import { bearer } from './http.ts';

export const adminClient = () => createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

// Cliente con la sesión de quien llama: las políticas de la base deciden qué puede leer.
export const userClient = (req: Request) =>
    createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
        global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } }
    });

export async function sessionUserId(req: Request, client: ReturnType<typeof userClient>) {
    const { data, error } = await client.auth.getUser(bearer(req));
    return error || !data.user ? null : data.user.id;
}
