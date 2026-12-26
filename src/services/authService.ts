import type { SignUpInput } from '../types';
import { Capacitor } from '@capacitor/core';
import type { ServiceResult } from '../types/service';
import { TERMS_VERSION } from '../constants';
import { supabase } from './supabaseClient';
import { logError } from './errorReporting';

// Las provoca la persona al usar la app: no se reportan como fallos.
const EXPECTED_CODES = [
    'invalid_credentials',
    'email_not_confirmed',
    'weak_password',
    'email_address_invalid',
    'same_password',
    'over_email_send_rate_limit',
    'over_request_rate_limit'
];

// Solo el código: el mensaje de Supabase puede repetir el correo que escribió la persona.
const reportAuthError = (message: string, error: { code?: string; message: string }) => {
    if (!EXPECTED_CODES.includes(error.code ?? '')) logError(message, error.code ?? 'sin_codigo');
};

// Desde la app Android los enlaces del correo deben abrir la web, no el origen interno de la app.
const redirectUrl = () =>
    Capacitor.isNativePlatform() ? 'https://juanfeds.com/gymtracker/' : `${window.location.origin}${import.meta.env.BASE_URL}`;

const translateAuthError = (error: { code?: string; message: string }): string => {
    switch (error.code) {
        case 'invalid_credentials':
            return 'Correo o contraseña incorrectos.';
        case 'email_not_confirmed':
            return 'Confirma tu correo antes de iniciar sesión. Revisa tu bandeja de entrada.';
        case 'weak_password':
            return 'La contraseña es muy débil. Usa al menos 8 caracteres con letras y números.';
        case 'over_email_send_rate_limit':
        case 'over_request_rate_limit':
            return 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.';
        case 'email_address_invalid':
            return 'Ese correo no es válido. Revisa que esté bien escrito.';
        case 'email_address_not_authorized':
            return 'No pudimos enviar el correo a esa dirección. Escríbenos a rootgymtracker@gmail.com.';
        case 'same_password':
            return 'La nueva contraseña debe ser distinta de la actual.';
        default:
            return 'No se pudo completar la operación. Intenta nuevamente.';
    }
};

export function onAuthChange(callback: (event: string, userId: string | null) => void) {
    const { data } = supabase.auth.onAuthStateChange((event, session) => callback(event, session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
}

export async function signUp(input: SignUpInput): Promise<ServiceResult<{ needsConfirmation: boolean }>> {
    const { data, error } = await supabase.auth.signUp({
        email: input.email,
        password: input.password,
        options: {
            data: { alias: input.alias, goal: input.goal, terms_version: TERMS_VERSION },
            emailRedirectTo: redirectUrl()
        }
    });

    if (error) {
        reportAuthError('Error al registrar usuario:', error);
        return { success: false, error: translateAuthError(error) };
    }

    return { success: true, data: { needsConfirmation: !data.session } };
}

export async function signIn(email: string, password: string): Promise<ServiceResult<null>> {
    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
        reportAuthError('Error al iniciar sesión:', error);
        return { success: false, error: translateAuthError(error) };
    }

    return { success: true, data: null };
}

// Sin red, Supabase conserva la sesión: quien llama debe saber que sigue abierta.
export async function signOut(): Promise<boolean> {
    const { error } = await supabase.auth.signOut();
    if (error) logError('Error al cerrar sesión:', error.message);
    return !error;
}

export async function deleteAccount(): Promise<ServiceResult<null>> {
    const { data, error } = await supabase.functions.invoke('delete-account', { body: {} });
    if (error || !data?.deleted) {
        logError('Error al eliminar la cuenta:', error?.message);
        return { success: false, error: 'No se pudo eliminar la cuenta. Intenta de nuevo.' };
    }
    return { success: true, data: null };
}

export async function resendConfirmation(email: string): Promise<ServiceResult<null>> {
    const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: redirectUrl() }
    });

    if (error) {
        reportAuthError('Error al reenviar la confirmación:', error);
        return { success: false, error: translateAuthError(error) };
    }

    return { success: true, data: null };
}

export async function requestPasswordReset(email: string): Promise<ServiceResult<null>> {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: redirectUrl() });

    if (error) {
        reportAuthError('Error al solicitar recuperación de contraseña:', error);
        return { success: false, error: translateAuthError(error) };
    }

    return { success: true, data: null };
}

export async function setNewPassword(newPassword: string): Promise<ServiceResult<null>> {
    const { error } = await supabase.auth.updateUser({ password: newPassword });

    if (error) {
        reportAuthError('Error al actualizar la contraseña:', error);
        return { success: false, error: translateAuthError(error) };
    }

    return { success: true, data: null };
}

export async function changePassword(email: string, currentPassword: string, newPassword: string): Promise<ServiceResult<null>> {
    const { error: verifyError } = await supabase.auth.signInWithPassword({ email, password: currentPassword });
    if (verifyError) {
        return { success: false, error: 'La contraseña actual no es correcta.' };
    }

    return setNewPassword(newPassword);
}
