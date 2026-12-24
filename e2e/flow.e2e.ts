import { expect, test, type Page } from '@playwright/test';

// Recorre la app contra un Supabase desechable: nunca se ejecuta contra la base real.
const email = `e2e-${Date.now()}@example.test`;
const password = 'clave-de-prueba-123';

const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/pantallas/${name}.png`, fullPage: true });
const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Secciones' }).getByRole('button', { name }).click();

test('una persona crea su cuenta, registra y la borra', async ({ page }) => {
    const blocked: string[] = [];
    page.on('console', (message) => {
        if (message.text().includes('Content Security Policy')) blocked.push(message.text());
    });

    await page.goto('./');
    await shot(page, '01-entrada');
    await page.getByPlaceholder('Cómo quieres que te llame').fill('Prueba');
    await page.getByPlaceholder('tu@correo.com').fill(email);
    await page.getByPlaceholder('••••••••').fill(password);
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Crear cuenta' }).click();

    const start = page.getByRole('button', { name: 'Empezar', exact: true });
    const consent = page.getByRole('button', { name: /Acepto/ });
    await expect(start.or(consent)).toBeVisible();
    if (await consent.isVisible()) {
        await page.getByRole('checkbox').check();
        await consent.click();
    }
    await start.click();
    await shot(page, '02-hoy');

    await tab(page, 'Peso');
    await page.getByLabel('Peso en kilogramos').fill('70,4');
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(page.getByText('70,4').first()).toBeVisible();
    await shot(page, '03-peso');

    await tab(page, 'Comida');
    await page.getByPlaceholder(/2 huevos revueltos/).fill('arepa de prueba');
    await page.getByRole('button', { name: 'Registrar' }).click();
    await expect(page.getByText('arepa de prueba').first()).toBeVisible();
    await shot(page, '04-comida');

    await tab(page, 'Entreno');
    await page.getByRole('button', { name: 'Empezar entreno' }).click();
    await page.getByRole('button', { name: '+ Añadir ejercicio' }).click();
    await page.getByPlaceholder('Busca o crea un ejercicio').fill('Remo de prueba');
    await page.getByRole('combobox').selectOption('Dorsales');
    await page.getByRole('button', { name: '+ Crear y añadir' }).click();
    await page.getByLabel('Peso (kg)').fill('40');
    await page.getByLabel('Repeticiones').fill('10');
    await page.getByRole('button', { name: 'Guardar serie 1' }).click();
    await expect(page.getByRole('button', { name: 'Guardar serie 2' })).toBeEnabled();
    // Sin internet la serie se queda en el teléfono y sale sola al volver la conexión.
    await page.context().setOffline(true);
    await page.getByRole('button', { name: 'Guardar serie 2' }).click();
    await expect(page.getByText('sin enviar')).toBeVisible();
    await shot(page, '05-entreno');
    await page.context().setOffline(false);
    await expect(page.getByText('sin enviar')).toHaveCount(0);
    await page.getByRole('button', { name: 'Terminar' }).click();
    await page.getByRole('button', { name: 'Terminar' }).last().click();
    await expect(page.getByText(/2 series/)).toBeVisible();

    await tab(page, 'Perfil');
    await expect(page.getByRole('button', { name: 'Guardar metas' })).toBeEnabled();
    await shot(page, '06-perfil');
    // El service worker debe quedar activo en un navegador normal.
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));

    expect(blocked).toEqual([]);

    await page.getByText('Eliminar mi cuenta').click();
    await page.getByLabel(/Escribe ELIMINAR/).fill('ELIMINAR');
    await page.getByRole('button', { name: 'Eliminar todo' }).click();
    await expect(page.getByPlaceholder('tu@correo.com')).toBeVisible();
});
