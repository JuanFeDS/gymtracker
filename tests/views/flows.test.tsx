// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const workout = {
    addSet: vi.fn(), createExercise: vi.fn(), deleteSet: vi.fn(), fetchActiveWorkout: vi.fn(), fetchExercises: vi.fn(), fetchHistory: vi.fn(),
    fetchGymGoal: vi.fn(), fetchLastSet: vi.fn(), fetchWorkoutsSince: vi.fn(), saveGymGoal: vi.fn(), finishWorkout: vi.fn(), startWorkout: vi.fn()
};
const sleep = { fetchSleepGoal: vi.fn(), fetchSleepLogs: vi.fn(), saveSleepLog: vi.fn() };
const pulse = { fetchChecks: vi.fn(), saveCheck: vi.fn() };
vi.mock('../../src/services/workoutService', () => workout);
vi.mock('../../src/services/sleepService', () => sleep);
vi.mock('../../src/services/goalService', () => ({ fetchObjective: vi.fn().mockResolvedValue({ success: false }) }));
vi.mock('../../src/services/wellbeingService', async (original) => ({ ...(await original<object>()), ...pulse }));

const { default: WorkoutView } = await import('../../src/views/WorkoutView');
const { default: SleepCard } = await import('../../src/components/SleepCard');
const { default: PulseCard } = await import('../../src/components/PulseCard');
const { default: Modal } = await import('../../src/components/Modal');

beforeEach(() => {
    workout.fetchExercises.mockResolvedValue({ success: true, data: [{ id: 'e1', name: 'Sentadilla', muscleGroup: 'Piernas' }] });
    workout.fetchActiveWorkout.mockResolvedValue({ success: true, data: null });
    workout.fetchHistory.mockResolvedValue({ success: true, data: [] });
    workout.fetchWorkoutsSince.mockResolvedValue({ success: true, data: [] });
    workout.fetchGymGoal.mockResolvedValue(null);
    sleep.fetchSleepLogs.mockResolvedValue({ success: true, data: [] });
    sleep.fetchSleepGoal.mockResolvedValue(null);
    sleep.saveSleepLog.mockResolvedValue({ success: true });
    pulse.fetchChecks.mockResolvedValue({ success: true, data: [] });
    pulse.saveCheck.mockResolvedValue({ success: true, data: { dimension: 'animo', value: 4, answeredAt: new Date().toISOString() } });
});
afterEach(cleanup);

describe('entreno', () => {
    it('no ofrece empezar otro si no pudo saber si hay uno abierto', async () => {
        workout.fetchActiveWorkout.mockResolvedValue({ success: false, error: 'sin red' });
        render(<WorkoutView userId="ana" onNotify={vi.fn()} />);
        await screen.findByRole('button', { name: 'Reintentar' });
        expect(screen.queryByRole('button', { name: 'Empezar entreno' })).toBeNull();
    });

    it('registra una serie', async () => {
        workout.fetchActiveWorkout.mockResolvedValue({
            success: true,
            data: { id: 'w1', startedAt: new Date().toISOString(), endedAt: null, sets: [{ id: 's1', workoutId: 'w1', exerciseId: 'e1', setNumber: 1, reps: 8, weightKg: 60, rir: null, loggedAt: '' }] }
        });
        workout.addSet.mockResolvedValue({ success: true, data: { id: 's2', workoutId: 'w1', exerciseId: 'e1', setNumber: 2, reps: 10, weightKg: 62.5, rir: null, loggedAt: '' } });
        const user = userEvent.setup();
        render(<WorkoutView userId="ana" onNotify={vi.fn()} />);
        await user.type(await screen.findByLabelText('Peso (kg)'), '62,5');
        await user.type(screen.getByLabelText('Repeticiones'), '10');
        await user.click(screen.getByRole('button', { name: 'Guardar serie 2' }));
        expect(workout.addSet).toHaveBeenCalledWith('ana', 'w1', { exerciseId: 'e1', setNumber: 2, reps: 10, weightKg: 62.5, rir: null });
        await screen.findByRole('button', { name: 'Guardar serie 3' });
    });
});

describe('sueño y pulso', () => {
    it('guarda la noche con las horas calculadas', async () => {
        const user = userEvent.setup();
        render(<SleepCard userId="ana" today="2026-12-24" />);
        await user.click(await screen.findByRole('button', { name: 'Registrar' }));
        await user.click(screen.getByRole('button', { name: 'Guardar' }));
        expect(sleep.saveSleepLog).toHaveBeenCalledWith('ana', expect.objectContaining({ day: '2026-12-24', hours: 7.5 }));
    });

    it('no dice «sin registros» cuando el sueño no cargó', async () => {
        sleep.fetchSleepLogs.mockResolvedValue({ success: false });
        render(<SleepCard userId="ana" today="2026-12-24" />);
        await screen.findByRole('button', { name: 'Reintentar' });
        expect(screen.queryByText('Sin registros')).toBeNull();
    });

    it('responde una pregunta del pulso', async () => {
        const user = userEvent.setup();
        render(<PulseCard userId="ana" today="2026-12-24" request={{ dimension: 'animo', promptId: null }} onRequestHandled={vi.fn()} />);
        await user.click(screen.getByRole('button', { name: '4' }));
        expect(pulse.saveCheck).toHaveBeenCalledWith('ana', expect.objectContaining({ dimension: 'animo', value: 4 }));
    });
});

describe('ventanas', () => {
    it('toman el foco, cierran con Escape y no roban el foco al escribir', async () => {
        const onClose = vi.fn();
        const user = userEvent.setup();
        const view = () => <Modal open onClose={() => onClose()} label="Prueba"><input aria-label="nota" /></Modal>;
        const { rerender } = render(view());
        expect(document.activeElement).toBe(screen.getByRole('dialog', { name: 'Prueba' }));
        await user.click(screen.getByLabelText('nota'));
        rerender(view());
        expect(document.activeElement).toBe(screen.getByLabelText('nota'));
        await user.keyboard('{Escape}');
        expect(onClose).toHaveBeenCalled();
    });
});
