import { useEffect } from 'react';
import { App as NativeApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { goBack } from '../utils/backStack';

export const useAndroidBack = () => {
    useEffect(() => {
        if (!Capacitor.isNativePlatform()) return;
        const listener = NativeApp.addListener('backButton', () => {
            if (!goBack()) void NativeApp.minimizeApp();
        });
        return () => {
            void listener.then((handle) => handle.remove());
        };
    }, []);
};
