import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  variant = 'dialog',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  variant?: 'dialog' | 'drawer';
}) {
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    queueMicrotask(() => {
      const panel = panelRef.current;
      if (panel === null) return;
      const firstField = panel.querySelector<HTMLElement>('.modal-body input:not([disabled])');
      (firstField ?? panel.querySelector<HTMLElement>(FOCUSABLE))?.focus();
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;

      const panel = panelRef.current;
      if (panel === null) return;
      const nodes = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (nodes.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = nodes[0]!;
      const last = nodes[nodes.length - 1]!;
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !panel.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !panel.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [open]);

  if (!open) return null;

  const drawer = variant === 'drawer';
  return createPortal(
    <div className={drawer ? 'fixed inset-0 z-50 flex justify-end' : 'fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6'}>
      <div
        aria-hidden="true"
        className="modal-veil absolute inset-0 bg-[#0e211d]/35"
        onClick={() => onCloseRef.current()}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description === undefined ? undefined : descriptionId}
        tabIndex={-1}
        className={
          drawer
            ? 'modal-panel relative flex h-full w-full max-w-[32rem] flex-col overflow-hidden border-l border-[var(--color-line)] bg-white shadow-2xl shadow-[#0e211d]/20 focus:outline-none'
            : 'modal-panel relative w-full max-w-lg overflow-hidden rounded-t-3xl border border-[var(--color-line)] bg-white shadow-2xl shadow-[#0e211d]/20 focus:outline-none sm:rounded-2xl'
        }
      >
        {!drawer && <div aria-hidden="true" className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[var(--color-line)] sm:hidden" />}
        <div className="flex items-start justify-between gap-4 border-b border-[var(--color-line-soft)] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="font-[family-name:var(--font-display)] font-semibold text-[1.35rem] leading-tight tracking-tight text-[var(--color-ink)]"
            >
              {title}
            </h2>
            {description !== undefined && (
              <p id={descriptionId} className="mt-1 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label="Fermer"
            onClick={() => onCloseRef.current()}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-paper)] hover:text-[var(--color-ink)]"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" aria-hidden="true">
              <path strokeLinecap="round" d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <div className={drawer ? 'modal-body flex-1 overflow-y-auto px-5 py-5 sm:px-6' : 'modal-body max-h-[72vh] overscroll-contain overflow-y-auto px-5 py-5 sm:px-6 sm:py-6'}>{children}</div>
      </div>
    </div>,
    document.body,
  );
}
