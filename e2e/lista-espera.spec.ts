import { test, expect, Page } from '@playwright/test';
const api = 'http://127.0.0.1:8000';

test.beforeEach(async ({ context, request }) => {
  expect((await (await request.get(`${api}/__sprint5/status`)).json()).entorno).toBe(
    'sprint5-postgres-aislado',
  );
  await context.route('**/*', (route) =>
    ['http://127.0.0.1:4200', api].includes(new URL(route.request().url()).origin)
      ? route.continue()
      : route.abort(),
  );
});
async function abrir(page: Page, usuario = 1) {
  const { token } = await (await page.request.get(`${api}/__sprint5/session/${usuario}`)).json();
  await page.addInitScript(
    ({ token }) => {
      localStorage.setItem('access_token', token);
      sessionStorage.setItem(
        'sesion_empresa',
        JSON.stringify({
          codigo: 'SPRINT5-LOCAL',
          nombre: 'Clínica de pruebas aisladas',
          tenantId: 1,
        }),
      );
    },
    { token },
  );
  await page.goto('/lista-espera');
}
test('solicitudes, filtros, ofertas, trazabilidad y diseño responsive con HTTP real', async ({
  page,
}) => {
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  await abrir(page);
  await expect(page.locator('tbody tr')).toHaveCount(4);
  await expect(page.locator('.indicador strong')).toHaveText(['3', '1', '1', '0', '0', '0']);
  await expect(page.locator('app-sidebar a[href="/lista-espera"]')).toHaveCount(1);
  await page.screenshot({
    path: 'docs/evidencias/lista-espera-solicitudes.png',
    animations: 'disabled',
  });
  await page.getByLabel('Estado', { exact: true }).selectOption('CUMPLIDA');
  await page.getByRole('button', { name: 'Aplicar filtros' }).click();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByRole('button', { name: 'Ofertas', exact: true }).click();
  await expect(page.locator('tbody tr')).toHaveCount(2);
  await expect(page.locator('.contador')).toHaveCount(1);
  await page.screenshot({
    path: 'docs/evidencias/lista-espera-ofertas.png',
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Reasignaciones', exact: true }).click();
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByRole('button', { name: /Ver oferta/ }).click();
  await expect(page.locator('dialog')).toContainText('Cita generada');
  await page.screenshot({
    path: 'docs/evidencias/lista-espera-detalle.png',
    animations: 'disabled',
  });
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog')).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByRole('button', { name: 'Abrir menú' })).toBeVisible();
  await expect
    .poll(() => page.locator('app-sidebar aside').evaluate((e) => e.getBoundingClientRect().right))
    .toBeLessThanOrEqual(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(await page.locator('.panel').evaluate((e) => e.getBoundingClientRect().height > 500)).toBe(
    true,
  );
  await page.screenshot({ path: 'docs/evidencias/lista-espera-movil.png', animations: 'disabled' });
  await page.locator('.resumen-tabla').scrollIntoViewIfNeeded();
  await page.screenshot({
    path: 'docs/evidencias/lista-espera-movil-tabla.png',
    animations: 'disabled',
  });
  await page.getByRole('button', { name: 'Abrir menú' }).click();
  await expect
    .poll(() => page.locator('app-sidebar aside').evaluate((e) => e.getBoundingClientRect().left))
    .toBe(0);
  await page.locator('app-sidebar .sidebar__close').click();
  await expect
    .poll(() => page.locator('app-sidebar aside').evaluate((e) => e.getBoundingClientRect().right))
    .toBeLessThanOrEqual(0);
  expect(errores).toEqual([]);
});
test('LECTURA consulta pero API y UI impiden cancelación', async ({ page }) => {
  await abrir(page, 60);
  await expect(page.locator('tbody tr')).toHaveCount(4);
  await expect(page.locator('button[aria-label^="Cancelar solicitud"]')).toHaveCount(0);
  const { cancelar_id } = await (await page.request.get(`${api}/__sprint5/status`)).json();
  const token = await page.evaluate(() => localStorage.getItem('access_token'));
  expect(
    (
      await page.request.patch(
        `${api}/agenda-citas/lista-espera/solicitudes/${cancelar_id}/cancelar`,
        { headers: { Authorization: `Bearer ${token}` } },
      )
    ).status(),
  ).toBe(403);
});
test('paciente sin permiso administrativo no accede por URL', async ({ page }) => {
  await abrir(page, 10);
  await expect(page).toHaveURL(/inicio\?acceso=lista-espera-denegado/);
  await expect(page.locator('app-lista-espera')).toHaveCount(0);
});
test('cancelación administrativa persiste y reasigna oferta en PostgreSQL', async ({ page }) => {
  await abrir(page);
  await expect(page.locator('tbody tr')).toHaveCount(4);
  const { cancelar_id } = await (await page.request.get(`${api}/__sprint5/status`)).json();
  await page
    .getByRole('button', { name: `Cancelar solicitud ${cancelar_id}`, exact: true })
    .click();
  await expect(page.locator('dialog')).toContainText(`#${cancelar_id}`);
  await page.screenshot({
    path: 'docs/evidencias/lista-espera-confirmacion.png',
    animations: 'disabled',
  });
  const patch = page.waitForResponse((r) => r.request().method() === 'PATCH');
  await page
    .locator('dialog')
    .getByRole('button', { name: /Confirmar/ })
    .click();
  expect((await patch).status()).toBe(200);
  await expect(page.locator('dialog')).toHaveCount(0);
  await expect(
    page.getByRole('status').filter({ hasText: 'cancelada correctamente' }),
  ).toBeVisible();
  await expect(page.locator('tbody tr').filter({ hasText: `#${cancelar_id}` })).toContainText(
    'Cancelada',
  );
  await expect(page.locator('.indicador strong').first()).toHaveText('2');
  await page.getByRole('button', { name: 'Ofertas', exact: true }).click();
  await expect(page.locator('tbody tr')).toHaveCount(3);
  await expect(page.locator('tbody .estado').filter({ hasText: 'Pendiente' })).toHaveCount(1);
});
