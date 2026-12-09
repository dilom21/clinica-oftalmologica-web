const { chromium, expect } = require('@playwright/test');
const fs = require('node:fs');
(async () => {
  const browser = await chromium.launch({ channel: 'msedge' });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1050 } });
    const token = (
      await (await page.request.get('http://127.0.0.1:8000/__mediciones/session')).json()
    ).token;
    await page.addInitScript((token) => {
      localStorage.setItem('access_token', token);
      sessionStorage.setItem(
        'sesion_empresa',
        JSON.stringify({ codigo: 'TEST-1', nombre: 'Clínica sintética', tenantId: 1 }),
      );
    }, token);
    await page.route('**/seguridad/tenant/empresas', (r) =>
      r.fulfill({ json: [{ codigo: 'TEST-1', nombre: 'Clínica sintética' }] }),
    );
    await page.goto('http://127.0.0.1:4200/mediciones/101/consultas/1');
    await expect(
      page.getByRole('heading', { name: 'Registrar mediciones', exact: true }),
    ).toBeVisible({ timeout: 30000 });
    fs.mkdirSync('docs/evidencias/mediciones', { recursive: true });
    await page.screenshot({ path: 'docs/evidencias/mediciones/formulario.png', fullPage: true });
    const form = page.locator('app-formulario-mediciones');
    await form.locator('select[name=tipo]').selectOption('PRESION_INTRAOCULAR');
    await form.getByLabel('Presión (mmHg)').fill('15.50');
    await form.getByLabel('Observaciones profesionales privadas').fill('Nota sintética privada');
    await form.getByLabel('Observaciones destinadas al paciente').fill('Resultado revisado');
    await form.getByRole('button', { name: 'Añadir al lote' }).click();
    await page.getByRole('button', { name: 'Revisar y guardar lote' }).click();
    await page.getByRole('button', { name: 'Confirmar registro', exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Guardado' })).toContainText(
      'Guardado',
    );
    await expect(page.locator('tbody tr')).toHaveCount(1);
    await page.screenshot({ path: 'docs/evidencias/mediciones/registro.png', fullPage: true });
    await page.getByRole('button', { name: 'Autorizar', exact: true }).click();
    await page.getByLabel('Motivo', { exact: true }).fill('Revisado');
    await page.getByRole('button', { name: 'Confirmar autorización' }).click();
    await expect(page.locator('tbody tr')).toContainText('Autorizada');
    const paciente = (
      await (
        await page.request.get('http://127.0.0.1:8000/__mediciones/session?user=10&rol=3')
      ).json()
    ).token;
    const own = () =>
      page.request.get('http://127.0.0.1:8000/historial-clinico/mis-mediciones', {
        headers: { Authorization: 'Bearer ' + paciente },
      });
    const visible = await (await own()).json();
    if (visible.total !== 1 || JSON.stringify(visible).includes('Nota sintética privada'))
      throw Error('Publicación incorrecta');
    await page.screenshot({ path: 'docs/evidencias/mediciones/autorizacion.png', fullPage: true });
    await page.getByRole('button', { name: 'Revocar', exact: true }).click();
    await page.getByLabel('Motivo', { exact: true }).fill('Retirada de prueba');
    await page.getByRole('button', { name: 'Confirmar revocación' }).click();
    await expect(page.locator('tbody tr')).toContainText('Privada');
    if ((await (await own()).json()).total !== 0) throw Error('Revocación incorrecta');
    await page.getByRole('button', { name: 'Corregir', exact: true }).click();
    const correction = page.getByRole('dialog');
    await correction.getByLabel('Presión (mmHg)').fill('16.00');
    await correction.getByRole('button', { name: 'Revisar corrección' }).click();
    await correction.getByLabel('Motivo de corrección').fill('Corrección sintética');
    await correction.getByRole('button', { name: 'Confirmar corrección' }).click();
    await expect(page.locator('tbody tr')).toContainText('16.00');
    await page.getByRole('button', { name: 'Detalle y versiones' }).click();
    await expect(page.getByRole('dialog')).toContainText('REEMPLAZADA');
    await page.screenshot({ path: 'docs/evidencias/mediciones/versiones.png', fullPage: true });
    await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
    await page.getByRole('link', { name: 'Evolución oftalmológica', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Evolución oftalmológica', exact: true }),
    ).toBeVisible();
    await page.locator('select[name=tipo]').selectOption('PRESION_INTRAOCULAR');
    await page.getByRole('button', { name: 'Aplicar filtros' }).click();
    await expect(page.locator('app-grafico-evolucion circle')).toHaveCount(1);
    await page.screenshot({ path: 'docs/evidencias/mediciones/evolucion.png', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(()=>page.locator('app-sidebar aside').evaluate(e=>e.getBoundingClientRect().right)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: 'docs/evidencias/mediciones/responsive.png', fullPage: true });
    await page.goto('http://127.0.0.1:4200/mediciones/101/consultas/2');
    await expect(
      page.getByRole('heading', { name: 'Registrar mediciones', exact: true }),
    ).toBeVisible();
    await page.getByLabel('Fecha de medición').fill('2026-12-10T10:00');
    const second = page.locator('app-formulario-mediciones');
    await second.locator('select[name=tipo]').selectOption('PRESION_INTRAOCULAR');
    for (const eye of ['OD', 'OI']) {
      await second.locator('select[name=ojo]').selectOption(eye);
      await second.getByLabel('Presión (mmHg)').fill(eye === 'OD' ? '17.25' : '18.00');
      await second.getByRole('button', { name: 'Añadir al lote' }).click();
    }
    await page.getByRole('button', { name: 'Revisar y guardar lote' }).click();
    await page.getByRole('button', { name: 'Confirmar registro', exact: true }).click();
    await expect(page.locator('tbody tr')).toHaveCount(2);
    await page.getByRole('link', { name: 'Evolución oftalmológica', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'Evolución oftalmológica', exact: true }),
    ).toBeVisible();
    await page.locator('select[name=tipo]').selectOption('PRESION_INTRAOCULAR');
    await page.getByRole('button', { name: 'Aplicar filtros' }).click();
    await expect(page.locator('app-grafico-evolucion circle')).toHaveCount(3);
    await page.screenshot({
      path: 'docs/evidencias/mediciones/OD-OI-dos-consultas.png',
      fullPage: true,
    });
    for (const [user, rol] of [
      [1, 1],
      [50, 4],
    ]) {
      const t = (
        await (
          await page.request.get(
            'http://127.0.0.1:8000/__mediciones/session?user=' + user + '&rol=' + rol,
          )
        ).json()
      ).token;
      const denied = await page.request.get(
        'http://127.0.0.1:8000/historial-clinico/pacientes/101/mediciones',
        { headers: { Authorization: 'Bearer ' + t } },
      );
      if (denied.status() !== 403) throw Error('Rol no autorizado');
    }
    const other = (
      await (
        await page.request.get('http://127.0.0.1:8000/__mediciones/session?user=10&rol=3&tenant=2')
      ).json()
    ).token;
    const tenant = await page.request.get(
      'http://127.0.0.1:8000/historial-clinico/mis-mediciones',
      { headers: { Authorization: 'Bearer ' + other } },
    );
    if ((await tenant.json()).total !== 0) throw Error('Aislamiento de clínica');
    const sql = await (await page.request.get('http://127.0.0.1:8000/__mediciones/sql')).json();
    fs.writeFileSync('docs/evidencias/mediciones/postgresql.json', JSON.stringify(sql, null, 2));
    console.log(
      JSON.stringify({
        registro: true,
        correccion: true,
        versiones: true,
        publicacion: true,
        revocacion: true,
        evolucion: true,
        filas: sql.length,
      }),
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
