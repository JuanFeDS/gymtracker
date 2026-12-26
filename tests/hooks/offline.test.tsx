// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import {
    cachedProfile,
    cachedWorkout,
    clearOfflineCache,
    saveProfileCache,
    saveWorkoutCache,
    storedSessionUserId
} from '../../src/services/offlineCache';

const profile = { id: 'ana', alias: 'Ana', email: 'ana@example.test', termsVersion: null };
const workout = { id: 'w1', startedAt: '2026-12-24T10:00:00Z', endedAt: null, sets: [] };
const signIn = (id: string) => localStorage.setItem('sb-proyecto-auth-token', JSON.stringify({ user: { id } }));

describe('copias para abrir sin señal', () => {
    afterEach(() => localStorage.clear());

    it('solo entrega el perfil si la sesión guardada es de esa persona', () => {
        saveProfileCache(profile);
        expect(storedSessionUserId()).toBeNull();
        expect(cachedProfile()).toBeNull();
        signIn('beto');
        expect(cachedProfile()).toBeNull();
        signIn('ana');
        expect(cachedProfile()).toEqual(profile);
    });

    it('guarda el entreno abierto por cuenta y se borra al salir', () => {
        saveWorkoutCache({ userId: 'ana', catalog: [], active: workout });
        expect(cachedWorkout('beto')).toBeNull();
        expect(cachedWorkout('ana')?.active).toEqual(workout);
        clearOfflineCache();
        expect(cachedWorkout('ana')).toBeNull();
    });
});
