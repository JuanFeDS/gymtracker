// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import OnboardingView from '../../src/views/OnboardingView';
import ConsentGate from '../../src/components/ConsentGate';

afterEach(cleanup);

const noop = vi.fn();
const onboarding = (onRegister = noop) => (
    <OnboardingView
        onRegister={onRegister}
        onLogin={noop}
        onRequestReset={noop}
        onResendConfirmation={noop}
        onCancelPending={noop}
        pendingConfirmation={null}
        authError={null}
    />
);

describe('registro', () => {
    it('no deja crear la cuenta sin autorizar el tratamiento de datos', async () => {
        const onRegister = vi.fn().mockResolvedValue({ success: true });
        const user = userEvent.setup();
        render(onboarding(onRegister));

        await user.type(screen.getByPlaceholderText('Cómo quieres que te llame'), 'Ana');
        await user.type(screen.getByPlaceholderText('tu@correo.com'), 'ana@example.test');
        await user.type(screen.getByPlaceholderText('••••••••'), 'clave1234');
        const button = screen.getByRole('button', { name: 'Crear cuenta' });
        expect((button as HTMLButtonElement).disabled).toBe(true);

        await user.click(screen.getByRole('checkbox'));
        await user.click(button);
        expect(onRegister).toHaveBeenCalledWith({ alias: 'Ana', email: 'ana@example.test', password: 'clave1234' });
    });

    it('las cuentas previas pueden cerrar sesión sin aceptar', async () => {
        const onLogout = vi.fn();
        render(<ConsentGate onAccepted={noop} onLogout={onLogout} />);
        await userEvent.setup().click(screen.getByRole('button', { name: 'Cerrar sesión' }));
        expect(onLogout).toHaveBeenCalled();
    });
});
