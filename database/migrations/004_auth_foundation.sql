-- ============================================================================
-- Fundamento para Supabase Auth (RFC-003, fase 3a)
-- Descripción: cambios aditivos que no afectan al cliente actual. Las
--              políticas RLS y el borrado de users.password van en la 005.
-- ============================================================================

-- El login pasa a Supabase Auth: la contraseña deja de vivir en esta tabla.
ALTER TABLE users ALTER COLUMN password DROP NOT NULL;

-- Crea el perfil público cuando se registra un usuario en auth.users.
-- Si el alias ya existe se le añade un sufijo para no romper el registro.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  final_alias text;
  requested_goal text := new.raw_user_meta_data ->> 'goal';
BEGIN
  final_alias := coalesce(nullif(trim(new.raw_user_meta_data ->> 'alias'), ''), split_part(new.email, '@', 1));

  IF EXISTS (SELECT 1 FROM public.users WHERE username = final_alias) THEN
    final_alias := final_alias || '-' || substr(new.id::text, 1, 4);
  END IF;

  INSERT INTO public.users (user_id, username, user_email, user_goal, created_at, updated_at)
  VALUES (
    new.id,
    final_alias,
    new.email,
    CASE WHEN requested_goal IN ('fuerza', 'hipertrofia', 'resistencia') THEN requested_goal END,
    current_date,
    current_date
  );

  RETURN new;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
