-- ============================================================================
-- RLS por usuario con Supabase Auth (RFC-003, fase 3b)
-- Descripción: reemplaza las políticas abiertas (true) por políticas que
--              exigen auth.uid(), quita el acceso del rol anon y elimina la
--              contraseña en texto plano.
-- Requisito:   antes de aplicarla, public.users no puede tener filas que no
--              existan en auth.users (la llave foránea nueva lo exigiría).
-- Advertencia: rompe el cliente anterior (alias + PIN). Se aplica junto con
--              el despliegue del cliente con Supabase Auth.
-- ============================================================================

-- Eliminar todas las políticas existentes de las tablas de la app.
DO $$
DECLARE
  existing_policy record;
BEGIN
  FOR existing_policy IN
    SELECT policyname, tablename
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('users', 'weights', 'sessions', 'session_exercises',
                        'user_missions', 'meals', 'exercises', 'missions')
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', existing_policy.policyname, existing_policy.tablename);
  END LOOP;
END
$$;

-- El perfil público pertenece a una cuenta de Auth y se borra con ella.
ALTER TABLE users
  ADD CONSTRAINT users_user_id_auth_fkey
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE users DROP COLUMN IF EXISTS password;

-- users: solo se lee y edita la fila propia. La fila la crea el trigger.
CREATE POLICY "users_select_own" ON users
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "users_update_own" ON users
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

-- Tablas con user_id: acceso completo solo a las filas propias.
CREATE POLICY "weights_select_own" ON weights
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "weights_insert_own" ON weights
  FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "weights_update_own" ON weights
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "weights_delete_own" ON weights
  FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE POLICY "sessions_select_own" ON sessions
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "sessions_insert_own" ON sessions
  FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "sessions_update_own" ON sessions
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "sessions_delete_own" ON sessions
  FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE POLICY "user_missions_select_own" ON user_missions
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "user_missions_insert_own" ON user_missions
  FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "user_missions_update_own" ON user_missions
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "user_missions_delete_own" ON user_missions
  FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE POLICY "meals_select_own" ON meals
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "meals_insert_own" ON meals
  FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "meals_update_own" ON meals
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "meals_delete_own" ON meals
  FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

-- session_exercises no tiene user_id: hereda el dueño de su sesión.
CREATE POLICY "session_exercises_select_own" ON session_exercises
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.sessions s
    WHERE s.session_id = session_exercises.session_id AND s.user_id = (SELECT auth.uid())
  ));
CREATE POLICY "session_exercises_insert_own" ON session_exercises
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.sessions s
    WHERE s.session_id = session_exercises.session_id AND s.user_id = (SELECT auth.uid())
  ));
CREATE POLICY "session_exercises_update_own" ON session_exercises
  FOR UPDATE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.sessions s
    WHERE s.session_id = session_exercises.session_id AND s.user_id = (SELECT auth.uid())
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.sessions s
    WHERE s.session_id = session_exercises.session_id AND s.user_id = (SELECT auth.uid())
  ));
CREATE POLICY "session_exercises_delete_own" ON session_exercises
  FOR DELETE TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.sessions s
    WHERE s.session_id = session_exercises.session_id AND s.user_id = (SELECT auth.uid())
  ));

-- Catálogos: solo lectura para usuarios con sesión.
CREATE POLICY "exercises_select_authenticated" ON exercises
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "missions_select_authenticated" ON missions
  FOR SELECT TO authenticated USING (true);

-- Sin sesión no se ve nada: se retira todo acceso al rol anon.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
