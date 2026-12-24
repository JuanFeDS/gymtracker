import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
    testDir: 'e2e',
    testMatch: '*.e2e.ts',
    timeout: 120_000,
    expect: { timeout: 20_000 },
    reporter: [['list']],
    use: { ...devices['Pixel 7'], baseURL: 'http://localhost:4173/gymtracker/', locale: 'es-CO', screenshot: 'only-on-failure', trace: 'retain-on-failure' },
    webServer: { command: 'npm run build && npx vite preview --port 4173 --strictPort', url: 'http://localhost:4173/gymtracker/', timeout: 180_000 }
});
