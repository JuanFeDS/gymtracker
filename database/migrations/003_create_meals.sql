-- ============================================================================
-- TABLA: meals
-- Descripción: Comidas registradas en texto libre con calorías y proteína
--              estimadas (RFC-002). kcal y protein_g son NULL si la
--              estimación falla; la comida se guarda igual.
-- ============================================================================
CREATE TABLE IF NOT EXISTS meals (
  meal_id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  eaten_on DATE NOT NULL,
  eaten_at TIME,
  moment TEXT NOT NULL CHECK (moment IN ('desayuno', 'almuerzo', 'merienda', 'cena', 'otro')),
  description TEXT NOT NULL CHECK (length(trim(description)) > 0),
  kcal INTEGER CHECK (kcal >= 0 AND kcal <= 10000),
  protein_g NUMERIC(6,1) CHECK (protein_g >= 0 AND protein_g <= 1000),
  is_estimated BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_meals_user_eaten_on ON meals(user_id, eaten_on DESC);

-- RLS abierta, igual que weights/sessions: la app usa la anon key sin
-- Supabase Auth, así que no hay forma de filtrar por usuario en la política.
-- Se endurece con la migración a Supabase Auth (issue gymtracker#1).
ALTER TABLE meals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own meals"
  ON meals FOR SELECT
  USING (true);

CREATE POLICY "Users can insert own meals"
  ON meals FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Users can update own meals"
  ON meals FOR UPDATE
  USING (true);

CREATE POLICY "Users can delete own meals"
  ON meals FOR DELETE
  USING (true);
