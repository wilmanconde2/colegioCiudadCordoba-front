import { Buffer } from 'node:buffer';
import { expect, test } from '@playwright/test';
import { announcementModalConfig } from '../../src/constants/announcementModal.js';

const syntheticStudent = {
  nombre1: 'Valentina',
  nombre2: 'Prueba',
  apellido1: 'E2E',
  apellido2: 'Colegio',
  grado: '6',
  seccion: '1',
  jornada: 'Mañana',
  codigo: '54321',
  profesor: 'Docente de prueba',
};

const syntheticAdmitido = {
  nombreCompleto: 'Valentina Prueba E2E Colegio',
  grado: '6',
  observacion: 'Admitida para el año lectivo.',
};

async function dismissAnnouncementPopup(page) {
  const close = page.getByRole('dialog').getByRole('button', { name: /cerrar/i });
  await page.addLocatorHandler(close, () => close.click());
}

const announcementViewports = [
  { width: 1920, height: 1080 },
  { width: 1366, height: 768 },
  { width: 768, height: 1024 },
  { width: 440, height: 956 },
  { width: 390, height: 844 },
  { width: 360, height: 800 },
];

for (const viewport of announcementViewports) {
  test(`el anuncio institucional funciona en ${viewport.width}x${viewport.height}`, async ({ page }) => {
    const consoleErrors = [];
    const imageRequests = [];
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    page.on('request', (request) => {
      if (request.resourceType() === 'image') imageRequests.push(request.url());
    });

    await page.setViewportSize(viewport);
    await page.goto('/');

    const dialog = page.getByRole('dialog', { name: 'Anuncio institucional' });
    const image = dialog.getByRole('img', { name: announcementModalConfig.imageAlt });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('data-announcement-id', announcementModalConfig.id);
    await expect(image).toHaveAttribute('src', announcementModalConfig.imageSrc);
    await expect.poll(() => image.evaluate((element) => element.complete && element.naturalWidth > 0)).toBe(true);
    expect(imageRequests.some((url) => url.endsWith(announcementModalConfig.imageSrc))).toBe(true);
    expect(await page.locator('body').evaluate((element) => element.style.overflow)).toBe('hidden');
    expect(await page.locator('#root').evaluate((element) => element.inert)).toBe(true);

    const imageBox = await image.boundingBox();
    expect(imageBox).not.toBeNull();
    expect(imageBox.x).toBeGreaterThanOrEqual(0);
    expect(imageBox.y).toBeGreaterThanOrEqual(0);
    expect(imageBox.x + imageBox.width).toBeLessThanOrEqual(viewport.width + 0.5);
    expect(imageBox.y + imageBox.height).toBeLessThanOrEqual(viewport.height + 0.5);

    await dialog.getByRole('button', { name: 'Cerrar anuncio institucional' }).click();
    await expect(dialog).toHaveCount(0);
    expect(await page.locator('body').evaluate((element) => element.style.overflow)).toBe('');
    expect(await page.locator('#root').evaluate((element) => element.inert)).toBe(false);
    await expect(page.getByRole('navigation')).toBeVisible();
    expect(consoleErrors).toEqual([]);
  });
}

test('E2E-01: la página principal y su navegación cargan', async ({ page }) => {
  await page.goto('/');

  await dismissAnnouncementPopup(page);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('main')).toBeVisible();
  await expect(page.getByRole('navigation')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Admisiones' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Consultar admitidos' })).toBeVisible();
  await expect(page.getByText(/página no encontrada/i)).toHaveCount(0);
});

test('Circular inicia una descarga PDF en el navegador', async ({ page }) => {
  await page.goto('/tests/fixtures/circular.html');
  await dismissAnnouncementPopup(page);
  const circular = page.getByRole('button', { name: 'Descargar' });
  const pending = page.waitForEvent('download');
  await circular.click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe('CircularMensual.pdf');
  expect(await download.failure()).toBeNull();
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  expect(Buffer.concat(chunks).subarray(0, 5).toString()).toBe('%PDF-');
});

test('E2E-02: Tesorería muestra el formulario y PSE, sin mensualidad incompleta', async ({ page }) => {
  await page.goto('/tesoreria');

  await expect(page.getByRole('heading', { name: 'Costos Educativos y Medios de Pago' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Buscar estudiante' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Pagar con PSE' }).first()).toBeVisible();
  await expect(page.getByText(/información pendiente por configurar/i)).toHaveCount(0);
  await expect(page.getByText(/meses pendientes de pago/i)).toHaveCount(0);
});

test('E2E-03: la búsqueda selecciona y limpia un alumno sintético', async ({ page }) => {
  await page.route('**/e2e/alumnos.json', async (route) => {
    await route.fulfill({ json: [syntheticStudent] });
  });
  await page.goto('/tesoreria');

  const search = page.getByRole('combobox', { name: 'Buscar estudiante' });
  await search.focus();
  await search.fill('Valentina Prueba');
  await page.getByRole('option', { name: /Valentina Prueba E2E Colegio/i }).click();

  const result = page.getByRole('heading', { name: 'Resultado' }).locator('..');
  await expect(result).toContainText('Valentina Prueba E2E Colegio');
  await expect(result).toContainText('6 1 Mañana');
  await expect(result).toContainText('54321');

  await page.getByRole('button', { name: 'Limpiar' }).click();
  await expect(page.getByRole('heading', { name: 'Resultado' })).toHaveCount(0);
  await expect(search).toHaveValue('');
});

test('E2E-04: el chatbot envía una sola consulta al endpoint canónico', async ({ page }) => {
  let requestCount = 0;
  await page.route('**/.netlify/functions/chatbot', async (route) => {
    requestCount += 1;
    await new Promise((resolve) => setTimeout(resolve, 150));
    await route.fulfill({ json: { answer: 'Respuesta controlada del asistente.' } });
  });
  await page.goto('/');
  await dismissAnnouncementPopup(page);

  await page.getByRole('button', { name: 'Abrir asistente virtual del colegio' }).click();
  await page.getByRole('textbox', { name: 'Pregunta para el asistente virtual' }).fill('¿Cómo pago?');
  await page.getByRole('button', { name: 'Enviar pregunta' }).click();

  await expect(page.getByLabel('Keyla está consultando información')).toBeVisible();
  await expect(page.getByText('Respuesta controlada del asistente.')).toBeVisible();
  expect(requestCount).toBe(1);
});

test('E2E-05: navega de Inicio a Tesorería y luego a Contacto', async ({ page }) => {
  await page.goto('/');
  await dismissAnnouncementPopup(page);

  await page.getByRole('link', { name: 'Ir a Tesorería' }).click();
  await expect(page).toHaveURL(/\/tesoreria$/);
  await expect(page.getByRole('heading', { name: 'Costos Educativos y Medios de Pago' })).toBeVisible();

  await page.getByRole('link', { name: 'Contáctanos' }).click();
  await expect(page).toHaveURL(/\/contacto$/);
  await expect(page.getByRole('heading', { name: 'Contáctanos' })).toBeVisible();
});

test('E2E-06: consulta y selecciona un admitido sintético', async ({ page }) => {
  await page.route('**/data/admitidos.json', async (route) => {
    await route.fulfill({ json: [syntheticAdmitido] });
  });
  await page.goto('/');
  await dismissAnnouncementPopup(page);
  await page.getByRole('link', { name: 'Consultar admitidos' }).click();

  await expect(page.getByRole('heading', { name: 'Consulta de admitidos' })).toBeVisible();
  await expect(page.getByRole('option')).toHaveCount(0);

  const search = page.getByRole('combobox', { name: 'Buscar estudiante' });
  await search.fill('e2e val');
  await page.getByRole('option', { name: /valentina prueba e2e colegio.*grado 6/i }).click();

  const result = page.getByRole('heading', { name: 'Resultado de la consulta' }).locator('..');
  await expect(result).toContainText('Valentina Prueba E2E Colegio');
  await expect(result).toContainText('6');
  await expect(result).toContainText('Admitida para el año lectivo.');

  await page.getByRole('button', { name: 'Limpiar búsqueda' }).click();
  await expect(result).toHaveCount(0);
  await expect(search).toHaveValue('');
});
