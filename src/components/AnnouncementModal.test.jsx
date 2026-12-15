import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import AnnouncementModal from './AnnouncementModal';
import { announcementModalConfig } from '../constants/announcementModal';

function renderWithRoot(announcement = announcementModalConfig, onClose = vi.fn()) {
  const root = document.createElement('div');
  root.id = 'root';
  document.body.append(root);
  function Harness() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type='button' onClick={() => setOpen(true)}>Abrir</button>
        {open && (
          <AnnouncementModal
            announcement={announcement}
            onClose={() => {
              onClose();
              setOpen(false);
            }}
          />
        )}
      </>
    );
  }
  const view = render(<Harness />, { container: root });
  return { ...view, root, trigger: root.querySelector('button'), onClose };
}

describe('AnnouncementModal', () => {
  it('muestra el anuncio configurado, bloquea el fondo y restaura el estado al cerrar', async () => {
    const user = userEvent.setup();
    const { root } = renderWithRoot();
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    const dialog = screen.getByRole('dialog', { name: 'Anuncio institucional' });
    const image = screen.getByRole('img', { name: announcementModalConfig.imageAlt });

    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.dataset.announcementId).toBe(announcementModalConfig.id);
    expect(image.getAttribute('src')).toBe(announcementModalConfig.imageSrc);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /cerrar/i }));
    expect(root.inert).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');

    await user.click(screen.getByRole('button', { name: /cerrar/i }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(root.inert).toBeUndefined();
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(root.querySelector('button'));
  });

  it('cierra con Escape y devuelve el foco al elemento previo', async () => {
    const user = userEvent.setup();
    const { trigger, onClose } = renderWithRoot();
    await user.click(trigger);
    await user.keyboard('{Escape}');

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger).toBe(document.activeElement);
  });

  it('mantiene el foco dentro del diálogo al recorrerlo con Tab', async () => {
    const user = userEvent.setup();
    renderWithRoot();
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    const close = screen.getByRole('button', { name: /cerrar/i });

    await user.tab();
    expect(close).toBe(document.activeElement);
    await user.tab({ shift: true });
    expect(close).toBe(document.activeElement);
  });

  it('reutiliza el mismo comportamiento con otra configuración', async () => {
    const user = userEvent.setup();
    const anotherAnnouncement = {
      id: 'evento-institucional',
      imageSrc: '/evento-institucional.webp',
      imageAlt: 'Invitación a un evento institucional',
      imageWidth: 1200,
      imageHeight: 800,
    };
    renderWithRoot(anotherAnnouncement);
    await user.click(screen.getByRole('button', { name: 'Abrir' }));

    const dialog = screen.getByRole('dialog', { name: 'Anuncio institucional' });
    const image = screen.getByRole('img', { name: anotherAnnouncement.imageAlt });
    expect(dialog.dataset.announcementId).toBe(anotherAnnouncement.id);
    expect(image.getAttribute('src')).toBe(anotherAnnouncement.imageSrc);
    expect(image.getAttribute('width')).toBe('1200');
    expect(image.getAttribute('height')).toBe('800');
  });
});
