import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const THEME_COLOR = '#0e2a1d';
const BACKGROUND_COLOR = '#0b0c0e';

const originOf = (url?: string) => (url ? new URL(url).origin : '');

// Solo en la web publicada: en desarrollo rompería la recarga en vivo y en Android el puente nativo.
const contentSecurityPolicy = (env: Record<string, string>): Plugin => ({
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => {
        const api = originOf(env.VITE_SUPABASE_URL);
        const policy = [
            "default-src 'self'",
            "script-src 'self'",
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
            "font-src 'self' https://fonts.gstatic.com",
            "img-src 'self' data: blob:",
            `connect-src 'self' ${api} ${api.replace(/^http/, 'ws')} ${originOf(env.VITE_SENTRY_DSN)} https://fonts.googleapis.com https://fonts.gstatic.com`,
            "worker-src 'self'",
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'"
        ].join('; ');
        return [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' }];
    }
});

// El modo "app" empaqueta las pantallas dentro de Android: sin service worker y servidas desde la raíz.
export default defineConfig(({ mode }) => ({
    plugins: [
        react(),
        mode !== 'app' && contentSecurityPolicy(loadEnv(mode, process.cwd())),
        mode !== 'app' &&
            VitePWA({
                registerType: 'autoUpdate',
                // El registro va en src/services/serviceWorker.ts para capturar su fallo.
                injectRegister: false,
                includeAssets: ['icons/apple-touch-icon.png', 'icons/logo.png'],
                manifest: {
                    name: 'Root',
                    short_name: 'Root',
                    description: 'Registro de comidas, peso y entrenamiento.',
                    lang: 'es',
                    start_url: '.',
                    scope: '.',
                    display: 'standalone',
                    orientation: 'portrait',
                    theme_color: THEME_COLOR,
                    background_color: BACKGROUND_COLOR,
                    icons: [
                        { src: 'icons/pwa-192.png', sizes: '192x192', type: 'image/png' },
                        { src: 'icons/pwa-512.png', sizes: '512x512', type: 'image/png' },
                        { src: 'icons/pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
                    ]
                },
                workbox: {
                    skipWaiting: true,
                    clientsClaim: true,
                    importScripts: ['push-sw.js'],
                    globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
                    navigateFallback: 'index.html',
                    runtimeCaching: [
                        {
                            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/,
                            handler: 'StaleWhileRevalidate',
                            options: { cacheName: 'google-fonts' }
                        }
                    ]
                }
            })
    ],
    base: mode === 'app' ? '/' : '/gymtracker/',
    // El repositorio es público: publicar los mapas no expone nada y deja legibles los errores en Sentry.
    build: {
        // En la app los mapas se suben a Sentry y se borran antes de empaquetar (release-android.ps1).
        sourcemap: mode !== 'app' || 'hidden',
        // Las librerías cambian poco: aparte, el navegador las conserva entre versiones de la app.
        rollupOptions: {
            output: {
                manualChunks: (id: string) =>
                    /node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id)
                        ? 'react'
                        : /node_modules[\\/]@supabase[\\/]/.test(id)
                          ? 'supabase'
                          : undefined
            }
        }
    }
}));
