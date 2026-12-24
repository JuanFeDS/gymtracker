import { useCallback, useEffect, useState } from 'react';
import type { UserProfile } from '../types';
import type { ServiceResult } from '../types/service';
import { loadJSON, removeKey, saveJSON } from '../utils/storage';
import {
    changePassword as changeRemotePassword,
    requestPasswordReset,
    resendConfirmation as resendRemoteConfirmation,
    setNewPassword,
    signIn,
    signOut,
    onAuthChange,
    deleteAccount as deleteRemoteAccount,
    signUp,
    type SignUpInput
} from '../services/authService';
import { TERMS_VERSION } from '../services/consentService';
import { disablePush } from '../services/pushService';
import { fetchRemoteProfile, updateRemoteProfile } from '../services/userService';

const LEGACY_PROFILE_KEY = 'userProfile';
const WELCOME_KEY = 'welcomePending';

export type UpdateProfile = Partial<Pick<UserProfile, 'alias'>>;

export const useUserProfile = () => {
    const [userId, setUserId] = useState<string | null>(null);
    const [loadedProfile, setLoadedProfile] = useState<UserProfile | null>(null);
    const [initializing, setInitializing] = useState(true);
    const [syncing, setSyncing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [recovering, setRecovering] = useState(false);
    const [pendingConfirmation, setPendingConfirmation] = useState<string | null>(null);
    const [welcomePending, setWelcomePending] = useState(() => loadJSON<boolean>(WELCOME_KEY, false));
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        removeKey(LEGACY_PROFILE_KEY);

        return onAuthChange((event, sessionUserId) => {
            setUserId(sessionUserId);
            if (event === 'INITIAL_SESSION') setInitializing(false);
            if (event === 'PASSWORD_RECOVERY') setRecovering(true);
            if (event === 'SIGNED_OUT') setRecovering(false);
        });
    }, []);

    useEffect(() => {
        if (!userId) return;
        let cancelled = false;

        (async () => {
            setSyncing(true);
            const result = await fetchRemoteProfile(userId);
            if (cancelled) return;
            if (result.success && result.data) {
                setLoadedProfile(result.data);
                setError(null);
            } else {
                setError(result.error || 'No se pudo cargar el perfil.');
            }
            setSyncing(false);
        })();

        return () => {
            cancelled = true;
        };
    }, [userId, attempt]);

    const profile = userId && loadedProfile?.id === userId ? loadedProfile : null;
    const loadingProfile = userId !== null && profile === null && error === null;
    // Hay sesión pero no llegó el perfil: se reintenta, no se ofrece crear otra cuenta.
    const profileFailed = userId !== null && profile === null && error !== null;

    const retryProfile = useCallback(() => {
        setError(null);
        setAttempt((value) => value + 1);
    }, []);

    const register = useCallback(async (input: SignUpInput): Promise<ServiceResult<{ needsConfirmation: boolean }>> => {
        setSyncing(true);
        setError(null);
        const result = await signUp(input);
        setSyncing(false);

        if (!result.success) {
            setError(result.error ?? null);
            return result;
        }

        saveJSON(WELCOME_KEY, true);
        setWelcomePending(true);
        if (result.data?.needsConfirmation) {
            setPendingConfirmation(input.email);
        }
        return result;
    }, []);

    const login = useCallback(async (email: string, password: string): Promise<ServiceResult<null>> => {
        setSyncing(true);
        setError(null);
        const result = await signIn(email, password);
        setSyncing(false);
        if (!result.success) setError(result.error ?? null);
        return result;
    }, []);

    const logout = useCallback(async () => {
        // Antes de cerrar sesión: así este celular deja de recibir los avisos de la cuenta.
        await disablePush().catch(() => undefined);
        await signOut();
        setLoadedProfile(null);
        setPendingConfirmation(null);
        setError(null);
    }, []);

    const deleteAccount = useCallback(async () => {
        await disablePush().catch(() => undefined);
        const result = await deleteRemoteAccount();
        if (result.success) await logout();
        else setError(result.error ?? null);
        return result;
    }, [logout]);

    const updateProfile = useCallback(async (changes: UpdateProfile) => {
        if (!profile) return;
        const previous = profile;
        setLoadedProfile({ ...profile, ...changes });
        setError(null);
        setSyncing(true);

        const result = await updateRemoteProfile(profile.id, changes);
        if (result.success && result.data) {
            setLoadedProfile(result.data);
        } else {
            setLoadedProfile(previous);
            setError(result.error ?? 'No se pudo actualizar el perfil.');
        }
        setSyncing(false);
    }, [profile]);

    const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
        if (!profile) return { success: false, error: 'Debes iniciar sesión.' } as ServiceResult<null>;
        return changeRemotePassword(profile.email, currentPassword, newPassword);
    }, [profile]);

    const completeRecovery = useCallback(async (newPassword: string) => {
        const result = await setNewPassword(newPassword);
        if (result.success) setRecovering(false);
        return result;
    }, []);

    const markTermsAccepted = useCallback(() => {
        setLoadedProfile((current) => (current ? { ...current, termsVersion: TERMS_VERSION } : current));
    }, []);

    const dismissWelcome = useCallback(() => {
        removeKey(WELCOME_KEY);
        setWelcomePending(false);
    }, []);

    const cancelPendingConfirmation = useCallback(() => setPendingConfirmation(null), []);

    return {
        profile,
        initializing: initializing || loadingProfile,
        syncing,
        profileFailed,
        retryProfile,
        authError: error,
        recovering,
        pendingConfirmation,
        showWelcome: welcomePending && Boolean(profile),
        register,
        login,
        logout,
        markTermsAccepted,
        deleteAccount,
        updateProfile,
        changePassword,
        completeRecovery,
        requestPasswordReset,
        resendConfirmation: resendRemoteConfirmation,
        cancelPendingConfirmation,
        dismissWelcome
    };
};
