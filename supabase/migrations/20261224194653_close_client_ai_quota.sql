-- El cupo ya lo consume el servidor: una sesión no debe poder gastarlo por su cuenta.
revoke execute on function public.consume_ai_quota(text) from public, anon, authenticated;
