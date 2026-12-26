import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
    plugins: [react()],
    // Las funciones de Supabase importan con prefijos de Deno: en las pruebas se sustituyen.
    resolve: {
        alias: {
            'npm:@supabase/supabase-js@2': '@supabase/supabase-js',
            'jsr:@supabase/functions-js/edge-runtime.d.ts': here('./tests/helpers/empty.ts'),
            'npm:web-push@3.6.7': here('./tests/helpers/webpush.ts'),
            'npm:google-auth-library@9': here('./tests/helpers/googleAuth.ts')
        }
    },
    test: {
        include: ['tests/**/*.test.{ts,tsx}'],
        coverage: {
            include: ['src/**/*.{ts,tsx}', 'supabase/functions/**/*.ts'],
            exclude: ['**/*.d.ts'],
            thresholds: { lines: 85, statements: 80, functions: 78, branches: 72 }
        },
        env: { VITE_SUPABASE_URL: 'http://localhost:54321', VITE_SUPABASE_ANON_KEY: 'clave-de-prueba' }
    }
});
