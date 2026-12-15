import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

export default function AnnouncementModal({ announcement, onClose }) {
  const closeButtonRef = useRef(null);
  const dialogRef = useRef(null);
  const previousFocusRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const root = document.getElementById('root');
    const previousOverflow = document.body.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;
    const previousInert = root?.inert;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    previousFocusRef.current = document.activeElement;
    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      const currentPadding = Number.parseFloat(window.getComputedStyle(document.body).paddingRight) || 0;
      document.body.style.paddingRight = `${currentPadding + scrollbarWidth}px`;
    }
    if (root) root.inert = true;
    closeButtonRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== 'Tab') return;
      const focusable = dialogRef.current
        ?.querySelectorAll('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])');
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPaddingRight;
      if (root) root.inert = previousInert;
      if (previousFocusRef.current?.isConnected) previousFocusRef.current.focus();
    };
  }, [onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className='AnnouncementModal__backdrop'>
      <section
        ref={dialogRef}
        className='AnnouncementModal__dialog'
        role='dialog'
        aria-modal='true'
        aria-labelledby={titleId}
        data-announcement-id={announcement.id}
      >
        <h2 id={titleId} className='visually-hidden'>Anuncio institucional</h2>
        <button
          ref={closeButtonRef}
          className='AnnouncementModal__close'
          type='button'
          aria-label='Cerrar anuncio institucional'
          onClick={onClose}
        >
          <span aria-hidden='true'>×</span>
        </button>
        <img
          className='AnnouncementModal__poster'
          src={announcement.imageSrc}
          alt={announcement.imageAlt}
          width={announcement.imageWidth}
          height={announcement.imageHeight}
          decoding='async'
          fetchPriority='high'
        />
      </section>
    </div>,
    document.body,
  );
}
