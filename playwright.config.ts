import { defineConfig, devices } from '@playwright/test';

// La prueba crea y borra cuentas: solo contra un Supabase local. La variable de entorno manda sobre .env.
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(process.env.VITE_SUPABASE_URL ?? '')) {
    throw new Error('El recorrido necesita VITE_SUPABASE_URL apuntando a un Supabase local.');
}

export default defineConfig({
    testDir: 'e2e',
    testMatch: '*.e2e.ts',
    timeout: 120_000,
    expect: { timeout: 20_000 },
    reporter: [['list']],
    use: {
        ...devices['Pixel 7'],
        baseURL: 'http://localhost:4173/gymtracker/',
        locale: 'es-CO',
        contextOptions: { reducedMotion: 'reduce' },
        screenshot: 'only-on-failure',
        trace: 'retain-on-failure'
    },
    webServer: {
        command: 'npm run build && npx vite preview --port 4173 --strictPort',
        url: 'http://localhost:4173/gymtracker/',
        timeout: 180_000
    }
});
