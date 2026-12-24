// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DeleteAccount from '../../../src/components/profile/DeleteAccount';

afterEach(cleanup);

describe('eliminar la cuenta', () => {
    it('exige escribir ELIMINAR y muestra el fallo', async () => {
        const user = userEvent.setup();
        const remove = vi.fn().mockResolvedValue({ success: false, error: 'No se pudo eliminar.' });
        render(<DeleteAccount onDeleteAccount={remove} />);
        await user.click(screen.getByText('Eliminar mi cuenta'));
        const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Eliminar todo' });
        expect(button.disabled).toBe(true);
        await user.type(screen.getByLabelText('Escribe ELIMINAR para confirmar'), 'ELIMINAR');
        await user.click(button);
        expect(remove).toHaveBeenCalledOnce();
        expect(await screen.findByText('No se pudo eliminar.')).toBeTruthy();
    });
});
