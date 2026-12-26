import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// Recorre la app contra un Supabase desechable: nunca se ejecuta contra la base real.
const email = `e2e-${Date.now()}@example.test`;
const password = 'clave-de-prueba-123';

const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/pantallas/${name}.png`, fullPage: true });
// Solo lo grave: etiquetas, roles y contraste que impiden usar la pantalla.
const accessible = async (page: Page, name: string) => {
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const serious = violations.filter((item) => item.impact === 'serious' || item.impact === 'critical');
    expect
        .soft(
            serious.map((item) => `${item.id}: ${item.nodes.map((node) => node.target.join(' ')).join(', ')}`),
            name
        )
        .toEqual([]);
};
const tab = (page: Page, name: string) => page.getByRole('navigation', { name: 'Secciones' }).getByRole('button', { name }).click();

test('una persona crea su cuenta, registra y la borra', async ({ page }) => {
    const blocked: string[] = [];
    page.on('console', (message) => {
        if (message.text().includes('Content Security Policy')) blocked.push(message.text());
    });

    await page.goto('./');
    await shot(page, '01-entrada');
    await accessible(page, 'entrada');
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
    await accessible(page, 'hoy');

    // La estimación va con el modelo simulado: la prueba no llama a Gemini.
    await page.route('**/functions/v1/estimate-meal', (route) =>
        route.fulfill({
            json: { kcal: 250, protein_g: 6, items: ['arepa (~250 kcal, 6 g proteína)'] },
            headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
        })
    );

    await tab(page, 'Peso');
    await page.getByLabel('Peso en kilogramos').fill('70,4');
    await page.getByRole('button', { name: 'Guardar', exact: true }).click();
    await expect(page.getByText('70,4').first()).toBeVisible();
    await shot(page, '03-peso');
    await accessible(page, 'peso');

    await tab(page, 'Comida');
    await page.getByPlaceholder(/2 huevos revueltos/).fill('arepa de prueba');
    await page.getByRole('button', { name: 'Registrar' }).click();
    await expect(page.getByText('arepa de prueba').first()).toBeVisible();
    await shot(page, '04-comida');
    await accessible(page, 'comida');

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
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    // Sin internet la serie se queda en el teléfono y sale sola al volver la conexión.
    await page.context().setOffline(true);
    await page.getByRole('button', { name: 'Guardar serie 2' }).click();
    await expect(page.getByText('sin enviar')).toBeVisible();
    await shot(page, '05-entreno');
    await accessible(page, 'entreno');
    // Cerrar y volver a abrir sin señal, con la sesión ya vencida: el caso del gimnasio.
    await page.evaluate(() => {
        const key = Object.keys(localStorage).find((item) => item.endsWith('-auth-token'))!;
        localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key)!), expires_at: 1 }));
    });
    await page.reload();
    await tab(page, 'Entreno');
    await expect(page.getByText('sin enviar')).toBeVisible();
    await expect(page.getByText('Remo de prueba')).toBeVisible();
    await shot(page, '05b-sin-senal');
    await page.context().setOffline(false);
    await expect(page.getByText('sin enviar')).toHaveCount(0);
    await page.getByRole('button', { name: 'Terminar' }).click();
    await page.getByRole('button', { name: 'Terminar' }).last().click();
    await expect(page.getByText(/2 series/)).toBeVisible();

    await tab(page, 'Perfil');
    await expect(page.getByRole('button', { name: 'Guardar metas' })).toBeEnabled();
    await shot(page, '06-perfil');
    await accessible(page, 'perfil');
    // El service worker debe quedar activo en un navegador normal.
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));

    expect(blocked).toEqual([]);

    await page.getByText('Eliminar mi cuenta').click();
    await page.getByLabel(/Escribe ELIMINAR/).fill('ELIMINAR');
    await page.getByRole('button', { name: 'Eliminar todo' }).click();
    await expect(page.getByPlaceholder('tu@correo.com')).toBeVisible();
});
