import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { InicioContent } from './Inicio';
import { CARD_IMGS } from '../constants/inicio';
import { disabledAnnouncement, enabledAnnouncement } from '../../tests/fixtures/announcement';

const getAnnouncementConfig = vi.hoisted(() => vi.fn());

vi.mock('../constants/announcementModal', () => ({
  get announcementModalConfig() {
    return getAnnouncementConfig();
  },
}));
vi.mock('../constants/inicio', async importOriginal => ({
  ...await importOriginal(),
  REPORTE_OPCIONES: [{ label: 'Sample report', value: 'https://example.org/report' }],
  RECUPERACION_OPCIONES: [{ label: 'Sample grade', value: 'https://example.org/grade' }],
}));

beforeEach(() => {
  getAnnouncementConfig.mockReset().mockReturnValue(disabledAnnouncement);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

function homepage(flags = {}) {
  return <MemoryRouter><InicioContent {...flags} /></MemoryRouter>;
}

it('monta el anuncio activo con su configuración y permite cerrarlo', async () => {
  getAnnouncementConfig.mockReturnValue(enabledAnnouncement);
  render(homepage());

  const dialog = screen.getByRole('dialog', { name: 'Anuncio institucional' });
  expect(dialog.dataset.announcementId).toBe(enabledAnnouncement.id);
  expect(screen.getByRole('img', { name: enabledAnnouncement.imageAlt }).getAttribute('src'))
    .toBe(enabledAnnouncement.imageSrc);
  expect(document.body.style.overflow).toBe('hidden');
  await userEvent.setup().click(screen.getByRole('button', { name: 'Cerrar anuncio institucional' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.body.style.overflow).toBe('');
});

it('no monta el popup ni genera efectos del modal cuando está desactivado', () => {
  render(homepage());

  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.body.style.overflow).toBe('');
  expect(document.querySelector('.AnnouncementModal__backdrop')).toBeNull();
  expect(screen.queryByRole('img', { name: disabledAnnouncement.imageAlt })).toBeNull();
  expect(screen.getByRole('link', { name: 'Consultar admitidos' }).getAttribute('href')).toBe('/admisiones');
});

it('wires configured report, recovery and schedule controls independently of live flags', async () => {
  vi.stubEnv('BASE_URL', '/school/');
  const user = userEvent.setup();
  const { rerender } = render(homepage());
  expect(screen.queryByRole('combobox')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Selecciona tu grado' })).toBeNull();
  expect(screen.queryByRole('link', { name: 'Descargar' })).toBeNull();

  rerender(homepage({ mostrarReporte: true }));
  expect(screen.getAllByRole('img').some(image => image.getAttribute('src') === CARD_IMGS.reporte.src)).toBe(true);
  await user.selectOptions(screen.getByRole('combobox'), 'Sample report');
  expect(screen.getByRole('link', { name: /abrir reporte/i }).href).toBe('https://example.org/report');
  rerender(homepage({ mostrarActividades: true }));
  await user.click(screen.getByRole('button', { name: 'Selecciona tu grado' }));
  expect(screen.getByRole('link', { name: /sample grade/i }).href).toBe('https://example.org/grade');
  rerender(homepage({ mostrarHorarios: true }));
  const schedule = screen.getByRole('link', { name: 'Descargar' });
  expect(schedule.getAttribute('href')).toBe('/school/horariosRecuperancion.pdf');
  expect(schedule.download).toBe('horariosRecuperancion.pdf');
});

it('starts the special circular download when its own control is activated', async () => {
  const starts = [];
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
    starts.push([this.getAttribute('href'), this.download]);
  });
  render(homepage({ mostrarCircularEspecial: true }));
  await userEvent.setup().click(screen.getByRole('button', { name: 'Descargar' }));
  expect(starts).toEqual([['/circular.pdf', 'circular.pdf']]);
});
