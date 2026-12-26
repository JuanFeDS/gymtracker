// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDatabase } from '../helpers/database';

const db = fakeDatabase();
const auth = {
    getUser: vi.fn(),
    signUp: vi.fn(),
    signInWithPassword: vi.fn(),
    signOut: vi.fn(),
    resend: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    updateUser: vi.fn(),
    onAuthStateChange: vi.fn()
};
const invoke = vi.fn();
vi.mock('../../src/services/supabaseClient', () => ({ supabase: { from: db.from, auth, functions: { invoke } } }));
const logError = vi.fn();
vi.mock('../../src/services/errorReporting', () => ({ logError }));

const meals = await import('../../src/services/mealService');
const workouts = await import('../../src/services/workoutService');
const goals = await import('../../src/services/goalService');
const users = await import('../../src/services/userService');
const sleep = await import('../../src/services/sleepService');
const weights = await import('../../src/services/weightService');
const checks = await import('../../src/services/wellbeingService');
const reports = await import('../../src/services/reportService');
const accounts = await import('../../src/services/authService');

const broken = { error: { message: 'sin red' } };
const content = { resumen: 'x', balance: 'y', aciertos: [], plan_comida: [], plan_entrenamiento: 'z', plan_descanso: 'w' };

beforeEach(() => {
    db.reset();
    vi.clearAllMocks();
});

describe('comidas', () => {
    const row = {
        meal_id: 'm',
        day: '2026-12-24',
        eaten_at: '2026-12-24T13:00:00Z',
        moment: 'desayuno',
        description: 'arepa',
        kcal: 300,
        protein_g: '10',
        is_estimated: true
    };

    it('lee, guarda, corrige y borra con la cuenta de quien pide', async () => {
        db.answer('meals', { data: [row] });
        expect((await meals.fetchMeals('ana', '2026-12-24', '2026-12-24')).data?.[0].proteinG).toBe(10);
        db.answer('meals', { data: row });
        const input = { date: '2026-12-24', time: null, moment: 'desayuno' as const, description: ' arepa ' };
        expect((await meals.addRemoteMeal('ana', input, { kcal: 300.4, proteinG: 10, items: [] })).success).toBe(true);
        expect(db.used('meals', 'insert')[0][0]).toMatchObject({ user_id: 'ana', description: 'arepa', kcal: 300 });
        expect((await meals.correctRemoteMeal('ana', 'm', { kcal: 1, proteinG: 1 })).success).toBe(true);
        expect((await meals.deleteRemoteMeal('ana', 'm')).success).toBe(true);
        expect(db.used('meals', 'eq')).toContainEqual(['user_id', 'ana']);
    });

    it('devuelve un mensaje claro cuando la base falla', async () => {
        db.answer('meals', broken);
        const input = { date: '2026-12-24', time: '08:00', moment: 'desayuno' as const, description: 'a' };
        for (const result of [
            await meals.fetchMeals('a', '2026-12-23', '2026-12-24'),
            await meals.addRemoteMeal('a', input, null),
            await meals.correctRemoteMeal('a', 'm', { kcal: 1, proteinG: 1 }),
            await meals.deleteRemoteMeal('a', 'm')
        ]) {
            expect(result).toMatchObject({ success: false });
        }
        expect(logError).toHaveBeenCalledTimes(4);
    });
});

describe('entreno', () => {
    const workout = { workout_id: 'w', started_at: '2026-12-24T12:00:00Z', ended_at: '2026-12-24T13:00:00Z' };
    const set = { set_id: 's', workout_id: 'w', exercise_id: 'e', set_number: 1, reps: 8, weight_kg: '60', rir: null, logged_at: 'x' };

    it('arma cada entreno con sus series', async () => {
        db.answer('workouts', { data: [workout] });
        db.answer('workout_sets', { data: [set] });
        expect((await workouts.fetchHistory('ana')).data?.[0].sets[0].weightKg).toBe(60);
        expect((await workouts.fetchWorkoutsSince('ana', 'x')).data).toHaveLength(1);
        expect((await workouts.fetchActiveWorkout('ana')).data?.id).toBe('w');
        expect(await workouts.fetchLastSet('ana', 'e')).toEqual({ weightKg: 60, reps: 8 });
    });

    it('no da un entreno por vacío si fallan sus series', async () => {
        db.answer('workouts', { data: [workout] });
        db.answer('workout_sets', broken);
        for (const result of [
            await workouts.fetchHistory('a'),
            await workouts.fetchWorkoutsSince('a', 'x'),
            await workouts.fetchActiveWorkout('a')
        ]) {
            expect(result.success).toBe(false);
        }
    });

    it('trae todas las series aunque pasen de mil', async () => {
        db.answer('workouts', { data: [workout] });
        db.answer('workout_sets', { data: Array(1000).fill(set) }, { data: Array(5).fill(set) });
        expect((await workouts.fetchHistory('ana')).data?.[0].sets).toHaveLength(1005);
        expect(db.used('workout_sets', 'range')).toEqual([
            [0, 999],
            [1000, 1999]
        ]);
    });

    it('distingue una serie repetida de una sin conexión', async () => {
        const input = { id: 's9', exerciseId: 'e', setNumber: 1, reps: 8, weightKg: 60, rir: null, loggedAt: '2026-01-01T00:00:00Z' };
        db.answer('workout_sets', { error: { code: '23505', message: 'duplicada' } });
        expect((await workouts.addSet('a', 'w', input)).success).toBe(true);
        db.answer('workout_sets', { error: { message: 'Failed to fetch' }, status: 0 });
        expect((await workouts.addSet('a', 'w', input)).offline).toBe(true);
        db.answer('workout_sets', { error: { code: '23514', message: 'check' }, status: 400 });
        expect((await workouts.addSet('a', 'w', input)).rejected).toBe(true);
        // Sin permiso puede ser la sesión sin refrescar: no es definitivo.
        db.answer('workout_sets', { error: { code: '42501', message: 'denegado' }, status: 401 });
        expect((await workouts.addSet('a', 'w', input)).rejected).toBeUndefined();
    });

    it('crea, registra y cierra', async () => {
        db.answer('exercises', { data: { exercise_id: 'e', name: 'Remo', muscle_group: null } });
        expect((await workouts.createExercise('a', ' Remo ', 'Espalda')).data?.muscleGroup).toBe('Espalda');
        db.answer('workouts', { data: workout });
        expect((await workouts.startWorkout('a')).success).toBe(true);
        db.answer('workout_sets', { data: set });
        expect(
            (
                await workouts.addSet('a', 'w', {
                    id: 's9',
                    exerciseId: 'e',
                    setNumber: 1,
                    reps: 8,
                    weightKg: 60,
                    rir: null,
                    loggedAt: '2026-01-01T00:00:00Z'
                })
            ).success
        ).toBe(true);
        expect((await workouts.deleteSet('s')).success).toBe(true);
        expect((await workouts.finishWorkout('w', false)).success).toBe(true);
        expect(db.used('workouts', 'update')[0][0]).toHaveProperty('deleted_at');
        db.answer('exercises', { data: [{ exercise_id: 'e', name: 'Remo', muscle_group: 'Espalda' }] });
        expect((await workouts.fetchExercises()).data).toHaveLength(1);
        db.answer('profiles', { data: { gym_days_per_week: 3 } });
        expect(await workouts.fetchGymGoal('a')).toBe(3);
        expect((await workouts.saveGymGoal('a', 4)).success).toBe(true);
    });
});

describe('metas, sueño, peso y pulso', () => {
    it('convierte los números de la base', async () => {
        db.answer('profiles', {
            data: { goal_type: 'subir', target_weight_kg: '75', goal_kcal: null, goal_protein_g: 120, sleep_goal_hours: '8' }
        });
        expect((await goals.fetchObjective('a')).data?.targetWeightKg).toBe(75);
        expect((await goals.fetchDailyGoals('a')).data).toEqual({ kcal: null, proteinG: 120 });
        expect(await sleep.fetchSleepGoal('a')).toBe(8);
        db.answer('sleep_logs', { data: [{ day: 'd', bedtime: '23:00:00', wake_time: null, hours: '7', quality: null }] });
        expect((await sleep.fetchSleepLogs('a', 'b', 'c')).data?.[0]).toMatchObject({ bedtime: '23:00', hours: 7 });
        db.answer('measurements', { data: [{ measurement_id: '1', value: '70', measured_at: '2026-12-24T12:00:00Z' }] });
        expect((await weights.fetchWeightLogs('a')).data?.[0].weight).toBe(70);
        db.answer('measurements', { data: { measurement_id: '1', value: 70, measured_at: '2026-12-24T12:00:00Z' } });
        expect((await weights.addRemoteWeightLog('a', 70)).success).toBe(true);
        expect((await weights.deleteRemoteWeightLog('a', '1')).success).toBe(true);
    });

    it('marca la pregunta como respondida', async () => {
        db.answer('wellbeing_checks', { data: [{ dimension: 'animo', value: '4', answered_at: 'x' }] });
        expect((await checks.fetchChecks('a', 'x')).data?.[0].value).toBe(4);
        db.answer('wellbeing_checks', {});
        expect((await checks.saveCheck('a', { dimension: 'animo', value: 4, note: ' ', promptId: 'p' })).success).toBe(true);
        expect(db.used('prompts', 'update')).toHaveLength(1);
    });

    it('falla con mensaje en cada lectura y escritura', async () => {
        ['profiles', 'sleep_logs', 'measurements', 'wellbeing_checks'].forEach((table) => db.answer(table, broken));
        const objective = {
            goalType: null,
            targetWeightKg: null,
            weeklyPaceKg: null,
            heightCm: null,
            birthYear: null,
            sex: null,
            activityLevel: null,
            goalKcal: null,
            goalProteinG: null,
            rationale: null
        };
        const results = [
            await goals.fetchObjective('a'),
            await goals.saveObjective('a', objective),
            await goals.saveDailyGoals('a', 1, 1),
            await goals.fetchDailyGoals('a'),
            await sleep.fetchSleepLogs('a', 'b', 'c'),
            await sleep.saveSleepGoal('a', 8),
            await sleep.saveSleepLog('a', { day: 'd', bedtime: null, wakeTime: null, hours: 7, quality: null }),
            await weights.fetchWeightLogs('a'),
            await weights.addRemoteWeightLog('a', 70),
            await weights.deleteRemoteWeightLog('a', '1'),
            await checks.fetchChecks('a', 'x'),
            await checks.saveCheck('a', { dimension: 'animo', value: 1, note: 'n', promptId: null })
        ];
        results.forEach((result) => expect(result.success).toBe(false));
    });
});

describe('perfil', () => {
    beforeEach(() => auth.getUser.mockResolvedValue({ data: { user: { email: 'ana@example.test', user_metadata: { alias: 'Ana' } } } }));

    it('usa el nombre del registro si el perfil no lo tiene', async () => {
        db.answer('profiles', { data: { user_id: 'a', display_name: null, terms_version: 'v1' } });
        expect((await users.fetchRemoteProfile('a')).data).toMatchObject({ alias: 'Ana', termsVersion: 'v1' });
        expect((await users.updateRemoteProfile('a', { alias: 'Anita' })).success).toBe(true);
        await users.saveTimezone('a');
        expect(db.used('profiles', 'update').length).toBeGreaterThanOrEqual(3);
    });

    it('distingue un fallo de un perfil inexistente', async () => {
        db.answer('profiles', broken);
        expect((await users.fetchRemoteProfile('a')).success).toBe(false);
        expect((await users.updateRemoteProfile('a', { alias: 'x' })).success).toBe(false);
        db.answer('profiles', { data: null });
        expect((await users.fetchRemoteProfile('a')).error).toBe('Usuario no encontrado.');
    });
});

describe('resumen y metas con IA', () => {
    it('valida lo que responde el servidor', async () => {
        invoke.mockResolvedValue({ data: { day: 'd', tomorrow_gym_available: true, content }, error: null });
        const input = { day: 'd', gymAvailable: true, note: '', goalKcal: null, goalProteinG: null };
        expect((await reports.generateDailyReport(input)).data?.gymAvailable).toBe(true);
        invoke.mockResolvedValue({ data: {}, error: null });
        expect((await reports.generateDailyReport(input)).success).toBe(false);
        db.answer('daily_reports', {
            data: [
                { day: 'd', content },
                { day: 'e', content: {} }
            ]
        });
        expect((await reports.fetchDailyReports('a', ['d'])).data).toHaveLength(1);
        db.answer('daily_reports', broken);
        expect((await reports.fetchDailyReports('a', ['d'])).success).toBe(false);
    });

    it('no reporta como fallo el cupo agotado ni la falta de peso', async () => {
        const objective = {
            goalType: 'subir' as const,
            targetWeightKg: null,
            weeklyPaceKg: null,
            heightCm: null,
            birthYear: null,
            sex: null,
            activityLevel: null,
            goalKcal: null,
            goalProteinG: null,
            rationale: null
        };
        invoke.mockResolvedValue({ data: null, error: { message: 'x', context: { status: 422 } } });
        expect((await goals.suggestGoals(objective)).error).toContain('peso');
        invoke.mockResolvedValue({ data: null, error: { message: 'x', context: { status: 429 } } });
        await meals.estimateMeal('a');
        expect(logError).not.toHaveBeenCalled();
        invoke.mockResolvedValue({ data: { kcal: 2500, protein_g: 130, explicacion: 'e', advertencia: '' }, error: null });
        expect((await goals.suggestGoals(objective)).data?.kcal).toBe(2500);
    });
});

describe('cuenta', () => {
    it('no reporta una contraseña equivocada, sí un fallo real', async () => {
        auth.signInWithPassword.mockResolvedValue({ error: { code: 'invalid_credentials', message: 'x' } });
        expect((await accounts.signIn('a', 'b')).error).toBe('Correo o contraseña incorrectos.');
        expect(logError).not.toHaveBeenCalled();
        auth.signInWithPassword.mockResolvedValue({ error: { code: 'unexpected', message: 'x' } });
        await accounts.signIn('a', 'b');
        expect(logError).toHaveBeenCalledTimes(1);
    });

    it('cubre registro, recuperación y cambio de contraseña', async () => {
        auth.signUp.mockResolvedValue({ data: { session: null }, error: null });
        expect((await accounts.signUp({ email: 'a', password: 'b', alias: 'c' })).data?.needsConfirmation).toBe(true);
        auth.resend.mockResolvedValue({ error: null });
        auth.resetPasswordForEmail.mockResolvedValue({ error: { code: 'weak_password', message: 'x' } });
        auth.updateUser.mockResolvedValue({ error: null });
        auth.signOut.mockResolvedValue({ error: null });
        auth.signInWithPassword.mockResolvedValue({ error: null });
        expect((await accounts.resendConfirmation('a')).success).toBe(true);
        expect((await accounts.requestPasswordReset('a')).success).toBe(false);
        expect((await accounts.changePassword('a', 'b', 'c')).success).toBe(true);
        await accounts.signOut();
        auth.signInWithPassword.mockResolvedValue({ error: {} });
        expect((await accounts.changePassword('a', 'b', 'c')).error).toContain('actual');
        const unsubscribe = vi.fn();
        auth.onAuthStateChange.mockImplementation((listener) => {
            listener('SIGNED_IN', { user: { id: 'a' } });
            return { data: { subscription: { unsubscribe } } };
        });
        const listener = vi.fn();
        accounts.onAuthChange(listener)();
        expect(listener).toHaveBeenCalledWith('SIGNED_IN', 'a');
        expect(unsubscribe).toHaveBeenCalled();
    });
});

describe('errores de registro', () => {
    it('avisa a Sentry solo con el código, nunca con el correo', async () => {
        logError.mockClear();
        auth.signUp.mockResolvedValue({
            data: { session: null },
            error: { code: 'email_address_not_authorized', message: 'Email address "persona@ejemplo.com" cannot be used' }
        });
        const result = await accounts.signUp({ email: 'persona@ejemplo.com', password: 'b', alias: 'c' });
        expect(result.error).toContain('No pudimos enviar el correo');
        expect(logError).toHaveBeenCalledWith('Error al registrar usuario:', 'email_address_not_authorized');
    });
});
