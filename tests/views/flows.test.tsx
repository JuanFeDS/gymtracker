// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const workout = {
    addSet: vi.fn(),
    createExercise: vi.fn(),
    deleteSet: vi.fn(),
    fetchActiveWorkout: vi.fn(),
    fetchExercises: vi.fn(),
    fetchHistory: vi.fn(),
    fetchGymGoal: vi.fn(),
    fetchLastSet: vi.fn(),
    fetchWorkoutsSince: vi.fn(),
    saveGymGoal: vi.fn(),
    finishWorkout: vi.fn(),
    startWorkout: vi.fn()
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
    localStorage.clear();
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
            data: {
                id: 'w1',
                startedAt: new Date().toISOString(),
                endedAt: null,
                sets: [{ id: 's1', workoutId: 'w1', exerciseId: 'e1', setNumber: 1, reps: 8, weightKg: 60, rir: null, loggedAt: '' }]
            }
        });
        workout.addSet.mockResolvedValue({
            success: true,
            data: { id: 's2', workoutId: 'w1', exerciseId: 'e1', setNumber: 2, reps: 10, weightKg: 62.5, rir: null, loggedAt: '' }
        });
        const user = userEvent.setup();
        render(<WorkoutView userId="ana" onNotify={vi.fn()} />);
        await user.type(await screen.findByLabelText('Peso (kg)'), '62,5');
        await user.type(screen.getByLabelText('Repeticiones'), '10');
        await user.click(screen.getByRole('button', { name: 'Guardar serie 2' }));
        expect(workout.addSet).toHaveBeenCalledWith('ana', 'w1', {
            id: expect.any(String),
            exerciseId: 'e1',
            setNumber: 2,
            reps: 10,
            weightKg: 62.5,
            rir: null,
            loggedAt: expect.any(String)
        });
        await screen.findByRole('button', { name: 'Guardar serie 3' });
    });
});

describe('entreno en curso', () => {
    const set = { id: 's1', workoutId: 'w1', exerciseId: 'e1', setNumber: 1, reps: 8, weightKg: 60, rir: 2, loggedAt: '' };
    const open = { id: 'w1', startedAt: new Date().toISOString(), endedAt: null, sets: [set] };

    it('cambia de unidad, borra una serie y descarta el entreno vacío', async () => {
        workout.fetchActiveWorkout.mockResolvedValue({ success: true, data: open });
        workout.deleteSet.mockResolvedValue({ success: true });
        workout.finishWorkout.mockResolvedValue({ success: true });
        const notify = vi.fn();
        const user = userEvent.setup();
        render(<WorkoutView userId="ana" onNotify={notify} />);
        await user.click(await screen.findByRole('button', { name: 'lb' }));
        screen.getByText('132,3 lb × 8');
        screen.getByText('RIR 2');
        await user.click(screen.getByRole('button', { name: 'Borrar serie' }));
        expect(workout.deleteSet).toHaveBeenCalledWith('s1');
        await user.click(screen.getByRole('button', { name: 'Terminar' }));
        screen.getByText('No tiene series, así que se descartará.');
        await user.click(screen.getAllByRole('button', { name: 'Terminar' }).at(-1)!);
        expect(workout.finishWorkout).toHaveBeenCalledWith('w1', false);
        expect(notify).toHaveBeenCalledWith('Entreno vacío descartado.', 'success');
    });

    it('dos toques guardan una sola serie, numerada después de la mayor', async () => {
        workout.fetchActiveWorkout.mockResolvedValue({ success: true, data: { ...open, sets: [{ ...set, setNumber: 3 }] } });
        let finish: (value: unknown) => void = () => undefined;
        workout.addSet.mockReset().mockReturnValue(new Promise((resolve) => (finish = resolve)));
        const user = userEvent.setup();
        render(<WorkoutView userId="ana" onNotify={vi.fn()} />);
        await user.type(await screen.findByLabelText('Peso (kg)'), '60');
        await user.type(screen.getByLabelText('Repeticiones'), '8');
        const save = screen.getByRole('button', { name: 'Guardar serie 2' });
        fireEvent.click(save);
        fireEvent.click(save);
        expect(workout.addSet).toHaveBeenCalledTimes(1);
        expect(workout.addSet.mock.calls[0][2].setNumber).toBe(4);
        await act(async () => finish({ success: true, data: { ...set, id: 's2', setNumber: 4 } }));
        screen.getByRole('button', { name: 'Guardar serie 3' });
    });

    it('avisa si la serie no es válida y deja elegir el descanso', async () => {
        workout.fetchActiveWorkout.mockResolvedValue({ success: true, data: open });
        const notify = vi.fn();
        const user = userEvent.setup();
        render(<WorkoutView userId="ana" onNotify={notify} />);
        await user.click(await screen.findByRole('button', { name: 'Guardar serie 2' }));
        expect(notify).toHaveBeenCalledWith('Revisa el peso y las repeticiones.', 'error');
        await user.click(screen.getByRole('button', { name: '2:00' }));
        expect(screen.getByRole('button', { name: '2:00' }).getAttribute('aria-pressed')).toBe('true');
    });

    it('añade un ejercicio del catálogo y crea uno nuevo', async () => {
        workout.fetchActiveWorkout.mockResolvedValue({ success: true, data: { ...open, sets: [] } });
        workout.fetchLastSet.mockResolvedValue({ weightKg: 40, reps: 12 });
        workout.createExercise.mockResolvedValue({ success: true, data: { id: 'e2', name: 'Remo', muscleGroup: 'Dorsales' } });
        const user = userEvent.setup();
        render(<WorkoutView userId="ana" onNotify={vi.fn()} />);
        await user.click(await screen.findByRole('button', { name: '+ Añadir ejercicio' }));
        await user.click(screen.getByRole('button', { name: /Sentadilla/ }));
        expect(((await screen.findByLabelText('Peso (kg)')) as HTMLInputElement).value).toBe('40');
        await user.click(screen.getByRole('button', { name: '+ Añadir ejercicio' }));
        await user.type(screen.getByPlaceholderText('Busca o crea un ejercicio'), 'Remo');
        await user.selectOptions(screen.getByRole('combobox'), 'Dorsales');
        await user.click(screen.getByRole('button', { name: '+ Crear y añadir' }));
        expect(workout.createExercise).toHaveBeenCalledWith('ana', 'Remo', 'Dorsales');
        await screen.findByRole('heading', { name: /Remo/ });
    });

    it('lista los entrenos anteriores y guarda la meta semanal', async () => {
        workout.fetchHistory.mockResolvedValue({
            success: true,
            data: [{ ...open, endedAt: new Date(Date.now() + 3600000).toISOString() }]
        });
        workout.saveGymGoal.mockResolvedValue({ success: false, error: 'sin red' });
        workout.fetchGymGoal.mockResolvedValue(3);
        workout.fetchWorkoutsSince.mockResolvedValue({ success: true, data: [open] });
        const notify = vi.fn();
        const user = userEvent.setup();
        render(<WorkoutView userId="ana" onNotify={notify} />);
        await screen.findByText('¿Listo para entrenar?');
        screen.getByText('1 series · 480 kg · 60 min');
        screen.getByText('60×8');
        await user.click(screen.getByRole('button', { name: 'Más días' }));
        expect(workout.saveGymGoal).toHaveBeenCalledWith('ana', 4);
        expect(notify).toHaveBeenCalledWith('sin red', 'error');
        screen.getByText('3', { selector: '.wk-goal strong' });
    });
});

describe('entreno sin internet', () => {
    const offline = { success: false, offline: true, error: 'Sin conexión.' };

    it('guarda la serie en el teléfono, no deja terminar y la envía al volver la conexión', async () => {
        workout.fetchActiveWorkout.mockResolvedValue({
            success: true,
            data: { id: 'w1', startedAt: new Date().toISOString(), endedAt: null, sets: [] }
        });
        workout.fetchExercises.mockResolvedValue({ success: true, data: [{ id: 'e1', name: 'Sentadilla', muscleGroup: 'Cuádriceps' }] });
        workout.fetchLastSet.mockResolvedValue(null);
        workout.addSet.mockReset().mockResolvedValue(offline);
        workout.finishWorkout.mockReset().mockResolvedValue({ success: true });
        const notify = vi.fn();
        const user = userEvent.setup();
        render(<WorkoutView userId="ana" onNotify={notify} />);
        await user.click(await screen.findByRole('button', { name: /ejercicio/i }));
        await user.click(screen.getByRole('button', { name: /Sentadilla/ }));
        await user.type(await screen.findByLabelText('Peso (kg)'), '60');
        await user.type(screen.getByLabelText('Repeticiones'), '8');
        await user.click(screen.getByRole('button', { name: 'Guardar serie 1' }));
        await screen.findByText('sin enviar');

        await user.click(screen.getByRole('button', { name: 'Terminar' }));
        await user.click(screen.getAllByRole('button', { name: 'Terminar' }).at(-1)!);
        expect(workout.finishWorkout).not.toHaveBeenCalled();
        expect(notify).toHaveBeenCalledWith('Hay series sin enviar: reintenta con conexión o bórralas para terminar.', 'error');

        // La conexión vuelve pero el servidor falla: la serie no se pierde ni se puede terminar.
        workout.addSet.mockResolvedValue({ success: false, error: 'sesión vencida' });
        await act(async () => {
            window.dispatchEvent(new Event('online'));
        });
        await user.click(screen.getByRole('button', { name: 'Terminar' }));
        await user.click(screen.getAllByRole('button', { name: 'Terminar' }).at(-1)!);
        expect(workout.finishWorkout).not.toHaveBeenCalled();
        expect(localStorage.getItem('pendingSets:ana')).toContain('e1');
        screen.getByText('sin enviar');

        workout.addSet.mockResolvedValue({ success: true });
        await act(async () => {
            window.dispatchEvent(new Event('online'));
        });
        expect(screen.queryByText('sin enviar')).toBeNull();
        expect(workout.addSet.mock.calls.at(-1)![2].id).toBe(workout.addSet.mock.calls[0][2].id);
        expect(localStorage.getItem('pendingSets:ana')).toBeNull();
    });
});

describe('abrir sin señal', () => {
    const set = { id: 's1', workoutId: 'w1', exerciseId: 'e1', setNumber: 1, reps: 8, weightKg: 60, rir: null, loggedAt: '' };
    const open = { id: 'w1', startedAt: new Date().toISOString(), endedAt: null, sets: [set] };
    const catalog = [{ id: 'e1', name: 'Sentadilla', muscleGroup: 'Cuádriceps' }];

    it('muestra el entreno guardado en el teléfono cuando la carga falla', async () => {
        localStorage.setItem('offlineWorkout', JSON.stringify({ userId: 'ana', catalog, active: open }));
        workout.fetchActiveWorkout.mockResolvedValue({ success: false, error: 'sin red' });
        workout.fetchExercises.mockResolvedValue({ success: false, error: 'sin red' });
        render(<WorkoutView userId="ana" onNotify={vi.fn()} />);
        expect(await screen.findByText('Sentadilla')).toBeTruthy();
        expect(screen.queryByText('No se pudo cargar tu entreno.')).toBeNull();
    });

    it('con mala señal muestra la copia sin esperar a la red, y luego la actualiza', async () => {
        localStorage.setItem('offlineWorkout', JSON.stringify({ userId: 'ana', catalog, active: open }));
        let answer: (value: unknown) => void = () => undefined;
        workout.fetchActiveWorkout.mockReturnValue(new Promise((resolve) => (answer = resolve)));
        workout.fetchExercises.mockResolvedValue({ success: true, data: catalog });
        render(<WorkoutView userId="ana" onNotify={vi.fn()} />);
        expect(await screen.findByText('Sentadilla')).toBeTruthy();
        await act(async () => answer({ success: true, data: null }));
        expect(screen.queryByText('Sentadilla')).toBeNull();
    });

    it('deja descartar las series que el servidor rechazó', async () => {
        localStorage.setItem('pendingSets:ana', JSON.stringify([{ ...set, id: 's9', workoutId: 'viejo', rejected: true }]));
        workout.addSet.mockReset().mockResolvedValue({ success: false, rejected: true });
        const user = userEvent.setup();
        render(<WorkoutView userId="ana" onNotify={vi.fn()} />);
        await user.click(await screen.findByRole('button', { name: 'Descartarlas' }));
        expect(screen.queryByRole('alert')).toBeNull();
        expect(localStorage.getItem('pendingSets:ana')).toBeNull();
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
        const view = () => (
            <Modal open onClose={() => onClose()} label="Prueba">
                <input aria-label="nota" />
            </Modal>
        );
        const { rerender } = render(view());
        expect(document.activeElement).toBe(screen.getByRole('dialog', { name: 'Prueba' }));
        await user.click(screen.getByLabelText('nota'));
        rerender(view());
        expect(document.activeElement).toBe(screen.getByLabelText('nota'));
        await user.keyboard('{Escape}');
        expect(onClose).toHaveBeenCalled();
    });
});
