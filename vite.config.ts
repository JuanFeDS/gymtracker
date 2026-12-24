import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const THEME_COLOR = '#0e2a1d'
const BACKGROUND_COLOR = '#0b0c0e'

// El modo "app" empaqueta las pantallas dentro de Android: sin service worker y servidas desde la raíz.
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    mode !== 'app' && VitePWA({
      registerType: 'autoUpdate',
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
  build: { sourcemap: mode !== 'app' },
}))
