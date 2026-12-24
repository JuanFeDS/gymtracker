import { Capacitor } from '@capacitor/core';

// Si el navegador no deja registrarlo (modo privado, rastreadores), la app funciona igual sin él.
export function registerServiceWorker() {
    if (!import.meta.env.PROD || Capacitor.isNativePlatform() || !('serviceWorker' in navigator)) return;
    window.addEventListener('load', () => {
        navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => undefined);
    });
}
