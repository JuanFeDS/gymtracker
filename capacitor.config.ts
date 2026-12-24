import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
    appId: 'com.juanfeds.root',
    appName: 'Root',
    webDir: 'dist',
    plugins: {
        // Sin esto Android no muestra el aviso cuando la app está abierta.
        PushNotifications: { presentationOptions: ['alert', 'sound'] },
    },
};

export default config;
