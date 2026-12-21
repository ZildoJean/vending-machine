import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { useState } from 'react';

const ALERT_ICON = {
  error: (
    <svg viewBox="0 0 20 20" fill="currentColor" className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true">
      <path fillRule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm-.75-11.25a.75.75 0 0 1 1.5 0v4a.75.75 0 0 1-1.5 0v-4Zm.75 7.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" clipRule="evenodd" />
    </svg>
  ),
  warning: (
    <svg viewBox="0 0 20 20" fill="currentColor" className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true">
      <path fillRule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 6a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 6Zm0 8a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" clipRule="evenodd" />
    </svg>
  ),
  info: (
    <svg viewBox="0 0 20 20" fill="currentColor" className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true">
      <path fillRule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z" clipRule="evenodd" />
    </svg>
  ),
  success: (
    <svg viewBox="0 0 20 20" fill="currentColor" className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true">
      <path fillRule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" clipRule="evenodd" />
    </svg>
  ),
};

export function Alert({
  kind = 'error',
  children,
  onClose,
  floating = false,
  position = 'top',
}: {
  kind?: 'error' | 'warning' | 'info' | 'success';
  children: ReactNode;
  onClose?: () => void;
  floating?: boolean;
  position?: 'top' | 'bottom';
}) {
  const [closedKey, setClosedKey] = useState<string | null>(null);
  const contentKey = typeof children === 'string' || typeof children === 'number' ? String(children) : null;
  const closed = onClose ? false : contentKey !== null && closedKey === contentKey;
  if (closed) return null;

  const styles = {
    error: 'border-[var(--color-danger-line)] border-l-[var(--color-danger)] bg-[var(--color-danger-soft)] text-[#912018]',
    warning: 'border-[#f3d48b] border-l-[#d97706] bg-[#fff8db] text-[#7a4b00]',
    info: 'border-[#bfd3ff] border-l-[#2563eb] bg-[#eff5ff] text-[#1e3a8a]',
    success: 'border-[var(--color-success-line)] border-l-[var(--color-success)] bg-[var(--color-success-soft)] text-[#166534]',
  }[kind];

  const close = () => {
    if (onClose) {
      onClose();
      return;
    }
    setClosedKey(contentKey ?? '__closed__');
  };

  const box = (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      className={`pointer-events-auto flex w-full items-start gap-3 rounded-xl border border-l-4 px-4 py-3 text-sm leading-relaxed shadow-[0_10px_30px_-18px_rgba(23,27,46,0.35)] ${styles}`}
    >
      {ALERT_ICON[kind]}
      <div className="min-w-0 flex-1">{children}</div>
      <button
        type="button"
        aria-label="Fermer la notification"
        onClick={close}
        className="-mr-1 -mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-current/70 transition-colors hover:bg-black/5 hover:text-current"
      >
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
          <path strokeLinecap="round" d="M5 5l10 10M15 5 5 15" />
        </svg>
      </button>
    </div>
  );

  if (!floating) return box;

  return (
    <div className={`pointer-events-none fixed inset-x-0 z-[60] flex justify-center px-4 ${position === 'bottom' ? 'bottom-4' : 'top-4'}`}>
      <div className="w-full max-w-xl">{box}</div>
    </div>
  );
}

type Variant = 'primary' | 'secondary' | 'danger';
type Size = 'md' | 'sm';
export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  const base =
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl font-semibold transition-[background-color,border-color,color,box-shadow,transform] duration-150 active:translate-y-px disabled:cursor-not-allowed disabled:active:translate-y-0';
  const s = size === 'sm' ? 'px-3 py-2 text-[0.8125rem]' : 'px-4 py-2.5 text-sm';
  const v = {
    primary:
      'bg-[var(--color-accent)] text-[#1a1d2b] shadow-[0_10px_24px_-16px_rgba(255,159,28,0.7)] hover:bg-[var(--color-accent-dark)] disabled:bg-[#eceef5] disabled:text-[#7a8094] disabled:shadow-none',
    secondary:
      'border border-[var(--color-line)] bg-white text-[var(--color-ink)] hover:border-[#b8bfd6] hover:bg-[var(--color-paper)] disabled:border-[var(--color-line-soft)] disabled:bg-[#f1f2f6] disabled:text-[#7a8094]',
    danger: 'bg-[var(--color-danger)] text-white hover:bg-[var(--color-danger-dark)] disabled:bg-[#f6dddd] disabled:text-[#8a5a5a]',
  }[variant];
  return <button type="button" className={`${base} ${s} ${v} ${className}`} {...rest} />;
}

export function Card({
  title,
  description,
  children,
  className = '',
}: {
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl border border-[var(--color-line)] bg-white p-5 sm:p-6 ${className}`}>
      {title !== undefined && (
        <div className={description === undefined ? 'mb-4' : 'mb-5'}>
          <h2 className="text-[1.05rem] font-semibold tracking-tight text-[var(--color-ink)]">{title}</h2>
          {description !== undefined && <p className="mt-1 text-sm leading-relaxed text-[var(--color-ink-muted)]">{description}</p>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-[var(--color-ink)]">
        {label}
      </label>
      {children}
      {hint !== undefined && (
        <p id={`${id}-hint`} className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
          {hint}
        </p>
      )}
    </div>
  );
}

export const inputClass =
  'min-h-11 rounded-xl border border-[var(--color-line)] bg-white px-3.5 py-2.5 text-base text-[var(--color-ink)] transition-[border-color,box-shadow,background-color] duration-150 placeholder:text-[#667772] focus:border-[var(--color-navy)] focus:outline-none focus:ring-2 focus:ring-[#d9dff2] disabled:border-[var(--color-line-soft)] disabled:bg-[#f3f4f8] disabled:text-[#6b7187]';
