import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    coverage: { include: ['src/**/*.{ts,tsx}', 'supabase/functions/**/*.ts'], exclude: ['**/*.d.ts'], thresholds: { lines: 23, statements: 22 } },
    env: { VITE_SUPABASE_URL: 'http://localhost:54321', VITE_SUPABASE_ANON_KEY: 'clave-de-prueba' }
  }
});
