// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const estimateMeal = vi.fn();
const generateDailyReport = vi.fn();
const push = { getPushState: vi.fn(), enablePush: vi.fn(), disablePush: vi.fn(), sendTestPush: vi.fn() };
vi.mock('../../src/services/mealService', () => ({ estimateMeal }));
vi.mock('../../src/services/reportService', () => ({ generateDailyReport }));
vi.mock('../../src/services/pushService', () => push);

const { default: CompareMealsModal } = await import('../../src/components/CompareMealsModal');
const { default: DailyReportModal } = await import('../../src/components/DailyReportModal');
const { default: PushSettings } = await import('../../src/components/PushSettings');
const { default: ConfirmDialog } = await import('../../src/components/ConfirmDialog');
const { default: MealCard } = await import('../../src/components/MealCard');
const { default: WelcomeModal } = await import('../../src/components/WelcomeModal');
const { default: Toast } = await import('../../src/components/Toast');
const { default: ErrorBoundary } = await import('../../src/components/ErrorBoundary');

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);
const click = (name: string | RegExp) => userEvent.setup().click(screen.getByRole('button', { name }));

describe('comparar comidas', () => {
    it('señala la de mejor proteína por caloría y la registra', async () => {
        estimateMeal.mockResolvedValueOnce({ success: true, data: { kcal: 400, proteinG: 40, items: [] } });
        estimateMeal.mockResolvedValueOnce({ success: true, data: { kcal: 400, proteinG: 10, items: [] } });
        const onRegister = vi.fn().mockResolvedValue(true);
        render(<CompareMealsModal open onClose={vi.fn()} onRegister={onRegister} saving={false} error={null} />);
        const user = userEvent.setup();
        const [first, second] = screen.getAllByRole('textbox');
        await user.type(first, 'pollo');
        await user.type(second, 'pan');
        await click('Comparar');
        await screen.findByText('Mejor proteína por caloría');
        await user.click(screen.getAllByRole('button', { name: 'Registrar esta' })[0]);
        expect(onRegister).toHaveBeenCalledWith('pollo', expect.objectContaining({ proteinG: 40 }));
    });
});

describe('resumen del día', () => {
    const content = {
        resumen: 'Buen día',
        balance: 'En meta',
        aciertos: ['Proteína'],
        plan_comida: [{ momento: 'cena', sugerencia: 'huevos' }],
        plan_entrenamiento: 'pierna',
        plan_descanso: '22:30'
    };
    const props = { open: true, onClose: vi.fn(), day: '2026-12-24', goalKcal: 2500, goalProteinG: 120, onGenerated: vi.fn() };

    it('pregunta por mañana, muestra el error y entrega el resumen', async () => {
        render(<DailyReportModal {...props} mode="close" report={null} />);
        generateDailyReport.mockResolvedValueOnce({ success: false, error: 'Sin cupo' });
        await click('No');
        await click('Generar resumen');
        await screen.findByText('Sin cupo');
        generateDailyReport.mockResolvedValueOnce({ success: true, data: { day: 'd', gymAvailable: false, note: null, content } });
        await click('Generar resumen');
        expect(props.onGenerated).toHaveBeenCalled();
    });

    it('muestra el resumen guardado o el plan', () => {
        const report = { day: 'd', gymAvailable: true, note: null, content };
        const { rerender } = render(<DailyReportModal {...props} mode="close" report={report} />);
        screen.getByText('Buen día');
        rerender(<DailyReportModal {...props} mode="plan" report={report} />);
        screen.getByText('Qué hacer hoy');
        expect(screen.queryByText('Buen día')).toBeNull();
    });
});

describe('avisos', () => {
    it('activa, prueba y desactiva', async () => {
        push.getPushState.mockResolvedValue('off');
        push.enablePush.mockResolvedValue('on');
        push.sendTestPush.mockResolvedValue(true);
        push.disablePush.mockResolvedValue('off');
        render(<PushSettings userId="a" />);
        await click('Activar avisos');
        await click('Probar aviso');
        await screen.findByText('Aviso enviado.');
        await click('Desactivar');
        await screen.findByRole('button', { name: 'Activar avisos' });
    });

    it('muestra por qué no se pudo activar', async () => {
        push.getPushState.mockResolvedValue('off');
        push.enablePush.mockRejectedValue(new Error('No se pudo guardar este dispositivo.'));
        render(<PushSettings userId="a" />);
        await click('Activar avisos');
        await screen.findByText('No se pudo guardar este dispositivo.');
    });
});

describe('otros', () => {
    it('confirmar ejecuta y cierra', async () => {
        const onConfirm = vi.fn();
        const onClose = vi.fn();
        render(<ConfirmDialog open title="Eliminar" message="¿Seguro?" confirmText="Sí" onConfirm={onConfirm} onClose={onClose} />);
        await click('Sí');
        expect(onConfirm).toHaveBeenCalled();
        expect(onClose).toHaveBeenCalled();
    });

    it('permite corregir una comida', async () => {
        const onCorrect = vi.fn().mockResolvedValue(true);
        const onDelete = vi.fn();
        const meal = {
            id: 'm',
            date: 'd',
            time: '08:00',
            moment: 'desayuno' as const,
            description: 'arepa',
            kcal: null,
            proteinG: null,
            isEstimated: true
        };
        render(
            <ul>
                <MealCard meal={meal} onCorrect={onCorrect} onDelete={onDelete} />
            </ul>
        );
        await click('Eliminar');
        expect(onDelete).toHaveBeenCalledWith('m');
        await click('Corregir');
        const user = userEvent.setup();
        await user.type(screen.getByLabelText('kcal'), '250');
        await user.type(screen.getByLabelText('Proteína (g)'), '8');
        await click('Guardar corrección');
        expect(onCorrect).toHaveBeenCalledWith('m', { kcal: 250, proteinG: 8 });
    });

    it('saluda y cierra los avisos solos', async () => {
        render(<WelcomeModal open onClose={vi.fn()} username="Ana" />);
        screen.getByText('Hola, Ana');
        vi.useFakeTimers();
        const onClose = vi.fn();
        render(<Toast message="Listo" type="success" onClose={onClose} />);
        act(() => vi.advanceTimersByTime(4000));
        expect(onClose).toHaveBeenCalled();
        vi.useRealTimers();
    });

    it('ofrece recargar cuando una pantalla se rompe', () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const Broken = (): never => {
            throw new Error('x');
        };
        render(
            <ErrorBoundary>
                <Broken />
            </ErrorBoundary>
        );
        screen.getByRole('button', { name: 'Recargar' });
    });
});

describe('foco en las ventanas', () => {
    it('Tab da la vuelta sin salirse', async () => {
        const user = userEvent.setup();
        render(<ConfirmDialog open title="¿Seguro?" message="Prueba" onClose={vi.fn()} onConfirm={vi.fn()} />);
        const cancel = screen.getByRole('button', { name: 'Cancelar' });
        const accept = screen.getByRole('button', { name: 'Confirmar' });
        await user.tab();
        expect(document.activeElement).toBe(cancel);
        await user.tab();
        await user.tab();
        expect(document.activeElement).toBe(cancel);
        await user.tab({ shift: true });
        expect(document.activeElement).toBe(accept);
    });
});
