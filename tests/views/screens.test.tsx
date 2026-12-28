// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDatabase } from '../helpers/database';
import { activeDay, toLocalDateString } from '../../src/utils/date';

const db = fakeDatabase();
const session = { user: { id: 'ana' } };
let listener: (event: string, current: unknown) => void;
const auth = {
    getUser: vi.fn(),
    signOut: vi.fn(),
    signInWithPassword: vi.fn(),
    updateUser: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    resend: vi.fn(),
    signUp: vi.fn(),
    onAuthStateChange: vi.fn((next) => {
        listener = next;
        queueMicrotask(() => listener('INITIAL_SESSION', session));
        return { data: { subscription: { unsubscribe: vi.fn() } } };
    })
};
const invoke = vi.fn();
const rpc = vi.fn();
vi.mock('../../src/services/supabaseClient', () => ({ supabase: { from: db.from, auth, functions: { invoke }, rpc } }));

const { default: App } = await import('../../src/App');
const { goBack } = await import('../../src/utils/backStack');

const profile = {
    user_id: 'ana',
    display_name: 'Ana',
    terms_version: '2026-12-24',
    goal_type: 'subir',
    goal_kcal: 2500,
    goal_protein_g: 120,
    gym_days_per_week: 3,
    sleep_goal_hours: 8
};
const user = () => userEvent.setup();
const click = async (name: string | RegExp) => user().click(await screen.findByRole('button', { name }));
const open = async (tab: string) => click(new RegExp(`^${tab}$`));

beforeEach(() => {
    db.reset();
    localStorage.clear();
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    auth.getUser.mockResolvedValue({ data: { user: { email: 'ana@example.test', user_metadata: {} } } });
    auth.signOut.mockImplementation(async () => {
        listener('SIGNED_OUT', null);
        return { error: null };
    });
    window.scrollTo = vi.fn();
    window.matchMedia = vi.fn().mockReturnValue({ matches: false }) as never;
    db.answer('profiles', { data: profile });
    db.answer('meals', {
        data: [
            {
                meal_id: 'm',
                day: activeDay(new Date(), null),
                eaten_at: new Date().toISOString(),
                moment: 'desayuno',
                description: 'arepa con huevo',
                kcal: 300,
                protein_g: 12,
                is_estimated: true
            }
        ]
    });
    db.answer('measurements', {
        data: [70, 69.5].map((value, index) => ({
            measurement_id: String(index),
            value,
            measured_at: new Date(Date.now() - index * 86400000).toISOString()
        }))
    });
    db.answer('sleep_logs', { data: [{ day: toLocalDateString(), bedtime: '23:00', wake_time: '07:00', hours: 8, quality: 4 }] });
    db.answer('exercises', { data: [] });
    db.answer('workouts', { data: [] });
    db.answer('daily_reports', { data: [] });
    db.answer('wellbeing_checks', { data: [] });
});
afterEach(cleanup);

describe('sesión', () => {
    it('si el perfil no carga ofrece reintentar, no crear otra cuenta', async () => {
        db.answer('profiles', { error: { message: 'sin red' } }, { data: profile });
        render(<App />);
        await screen.findByText(/No pudimos cargar tu cuenta/);
        expect(screen.queryByText('Crea tu cuenta')).toBeNull();
        await click('Reintentar');
        await screen.findByText('Lo último de hoy');
    });

    it('si no se puede cerrar sesión sin señal, sigue dentro y lo dice', async () => {
        auth.signOut.mockResolvedValue({ error: { message: 'Failed to fetch' } });
        db.answer('profiles', { data: { ...profile, terms_version: null } });
        render(<App />);
        await click('Cerrar sesión');
        expect(auth.signOut).toHaveBeenCalled();
        expect(screen.getByRole('button', { name: /autorizo/ })).toBeTruthy();
        expect(screen.queryByText('Crea tu cuenta')).toBeNull();
    });

    it('pide el consentimiento a las cuentas que no lo tienen', async () => {
        db.answer('profiles', { data: { ...profile, terms_version: null } });
        rpc.mockResolvedValue({ error: null });
        render(<App />);
        await click(/autorizo/);
        await screen.findByText('Lo último de hoy');
    });
});

describe('pantallas', () => {
    it('Hoy resume comida, peso y sueño', async () => {
        render(<App />);
        expect(await screen.findByText('arepa con huevo')).toBeTruthy();
        screen.getByText('+0,5 kg');
        await click('Proteína');
        await click('Cerrar el día');
        screen.getByRole('dialog');
    });

    it('Comida registra, cambia de día y ajusta la meta', async () => {
        invoke.mockResolvedValue({ data: { kcal: 200, protein_g: 5 }, error: null });
        render(<App />);
        await screen.findByText('Lo último de hoy');
        await open('Comida');
        await user().type(await screen.findByPlaceholderText(/2 huevos/), 'café');
        await click('Registrar');
        await waitFor(() => expect(db.used('meals', 'insert')).toHaveLength(1));
        await click('Cambiar meta');
        await click('Guardar meta');
        await screen.findByRole('button', { name: 'Cambiar meta' });
        await click('Día anterior');
        await screen.findByText(/Comidas de ayer/i);
    });

    it('Peso valida, guarda y borra', async () => {
        render(<App />);
        await screen.findByText('Lo último de hoy');
        await open('Peso');
        await click('Guardar');
        await screen.findByText('Ingresa un valor de peso');
        await user().type(screen.getByLabelText('Peso en kilogramos'), '71');
        db.answer('measurements', { error: { message: 'sin red' } });
        await click('Guardar');
        await screen.findByText(/No se pudo guardar el peso/);
        await user().click(screen.getAllByRole('button', { name: 'Eliminar' })[0]);
        await user().click(screen.getAllByRole('button', { name: 'Eliminar' }).at(-1)!);
        await screen.findByText(/No se pudo eliminar/);
    });

    it('Entreno empieza una sesión', async () => {
        render(<App />);
        await screen.findByText('Lo último de hoy');
        await open('Entreno');
        await screen.findByRole('button', { name: 'Empezar entreno' });
        db.answer('workouts', { data: { workout_id: 'w', started_at: new Date().toISOString() } });
        await click('Empezar entreno');
        await click(/Añadir ejercicio/);
        await click('Terminar');
    });

    it('Perfil guarda metas, nombre y contraseña, y cierra sesión', async () => {
        invoke.mockResolvedValue({ data: { kcal: 2600, protein_g: 140, explicacion: 'Calculado', advertencia: 'Ojo' }, error: null });
        auth.signInWithPassword.mockResolvedValue({ error: null });
        auth.updateUser.mockResolvedValue({ error: null });
        render(<App />);
        await screen.findByText('Lo último de hoy');
        await open('Perfil');
        await click('Mantener');
        await click(/Calcular/);
        await screen.findByText('Calculado');
        await user().click(screen.getByRole('button', { name: '4' }));
        await user().click(screen.getByRole('button', { name: '7,5' }));
        await click(/Guardar (mis )?metas/);
        await screen.findByText('Metas guardadas.');
        const name = screen.getByLabelText('Nombre');
        await user().clear(name);
        await user().type(name, 'Anita{Enter}');
        await user().type(screen.getByLabelText('Contraseña actual'), 'vieja1234');
        await user().type(screen.getByLabelText(/Nueva contraseña/), 'nueva1234');
        await click('Cambiar contraseña');
        await screen.findByText('Contraseña actualizada.');
        await click('Cerrar sesión');
        await click('Sí, cerrar sesión');
        await screen.findByRole('button', { name: 'Ya tengo cuenta' });
    });

    it('sin sesión permite entrar y recuperar la contraseña', async () => {
        auth.onAuthStateChange.mockImplementationOnce((next) => {
            listener = next;
            queueMicrotask(() => next('INITIAL_SESSION', null));
            return { data: { subscription: { unsubscribe: vi.fn() } } };
        });
        auth.signInWithPassword.mockResolvedValue({ error: { code: 'invalid_credentials', message: 'x' } });
        auth.resetPasswordForEmail.mockResolvedValue({ error: null });
        render(<App />);
        await click('Ya tengo cuenta');
        await user().type(screen.getByPlaceholderText('tu@correo.com'), 'ana@example.test');
        await user().type(screen.getByPlaceholderText('••••••••'), 'clave1234{Enter}');
        await screen.findAllByText('Correo o contraseña incorrectos.');
        await click(/Olvid/);
        await user().keyboard('{Tab}');
        await click(/Enviar/);
        expect(auth.resetPasswordForEmail).toHaveBeenCalled();
    });

    it('el enlace de recuperación pide una contraseña nueva', async () => {
        auth.updateUser.mockResolvedValue({ error: null });
        render(<App />);
        await screen.findByText('Lo último de hoy');
        listener('PASSWORD_RECOVERY', session);
        const [first, second] = await screen.findAllByPlaceholderText('••••••••');
        await user().type(first, 'nueva1234');
        await user().type(second, 'nueva1234');
        await click('Guardar contraseña');
        await screen.findByText('Lo último de hoy');
    });
});

describe('ventanas de comida', () => {
    const row = (id: string) => ({
        meal_id: id,
        day: activeDay(new Date(), null),
        eaten_at: new Date().toISOString(),
        moment: 'cena',
        description: 'sándwich de jamón',
        kcal: 345,
        protein_g: 20,
        is_estimated: true
    });

    it('un atajo pide confirmación antes de guardar', async () => {
        db.answer('meals', { data: ['a', 'b', 'c'].map(row) });
        render(<App />);
        await open('Comida');
        await click(/sándwich de jamón\s*345 kcal/);
        expect(db.used('meals', 'insert')).toHaveLength(0);
        // La ventana cuelga del body para no quedar fuera de la pantalla.
        expect(screen.getByRole('dialog').parentElement?.parentElement).toBe(document.body);
        await click('Agregar');
        await waitFor(() => expect(db.used('meals', 'insert')).toHaveLength(1));
    });
});

describe('ver todas las comidas', () => {
    const row = (id: string, description: string, kcal: number) => ({
        meal_id: id,
        day: activeDay(new Date(), null),
        eaten_at: new Date().toISOString(),
        moment: 'cena',
        description,
        kcal,
        protein_g: 10,
        is_estimated: true
    });
    const prepare = async () => {
        db.answer('meals', { data: [row('a', 'sándwich de jamón', 345), row('b', 'chocolate en leche', 213), row('c', 'arepa', 200)] });
        render(<App />);
        await open('Comida');
        await click('Ver todas');
        await user().click(await screen.findByRole('checkbox', { name: /sándwich/ }));
        await user().type(screen.getByLabelText('Buscar en tus comidas'), 'choco');
        expect(screen.queryByRole('checkbox', { name: /arepa/ })).toBeNull();
        await user().click(screen.getByRole('checkbox', { name: /chocolate/ }));
    };

    it('agrega varias de una sola vez y cierra la ventana', async () => {
        await prepare();
        await click(/Agregar 2 comidas · 558 kcal/);
        await waitFor(() => expect(db.used('meals', 'insert')).toHaveLength(1));
        expect((db.used('meals', 'insert')[0] as unknown[]).flat()).toHaveLength(2);
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });
});

describe('comparar opciones', () => {
    it('conserva lo escrito si no se puede guardar', async () => {
        render(<App />);
        await open('Comida');
        await click(/comparar/i);
        const [first, second] = screen.getByRole('dialog').querySelectorAll('textarea');
        await user().type(first, 'arroz con pollo');
        await user().type(second, 'arepa con queso');
        db.answer('meals', { error: { message: 'sin red' } });
        await click('Comparar');
        await user().click((await screen.findAllByRole('button', { name: 'Registrar esta' }))[0]);
        expect(await screen.findAllByText(/No se pudo guardar la comida/)).not.toHaveLength(0);
        expect(screen.getByRole('dialog').textContent).toContain('arroz con pollo');
    });
});

describe('botón atrás', () => {
    it('cierra la ventana, vuelve a Hoy y después ya no queda nada', async () => {
        render(<App />);
        await open('Comida');
        await click(/comparar/i);
        act(() => void goBack());
        expect(screen.queryByRole('dialog')).toBeNull();
        act(() => void goBack());
        expect(await screen.findByRole('heading', { name: 'Hoy' })).toBeTruthy();
        expect(goBack()).toBe(false);
    });
});
