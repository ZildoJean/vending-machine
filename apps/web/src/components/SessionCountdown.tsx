import { useEffect, useRef } from 'react';
import { useNow } from '../hooks/use-now';
import { WARNING_MS, formatMmSs, remainingAt } from '../lib/countdown';

interface Props {
  /** Mesure SERVEUR (pas d'écart d'horloge), relevée à `syncedAt`. null : pas d'expiration (distribution). */
  remainingMs: number | null;
  syncedAt: number;
  onExpire: () => void;
  tone?: 'default' | 'onDark';
}

export function SessionCountdown({ remainingMs, syncedAt, onExpire, tone = 'default' }: Props) {
  const now = useNow();
  const left = remainingMs === null ? null : remainingAt(remainingMs, syncedAt, now);
  const fired = useRef(false);

  useEffect(() => {
    if (left === 0 && !fired.current) {
      fired.current = true;
      onExpire();
    }
    if (left !== null && left > 0) fired.current = false;
  }, [left, onExpire]);

  if (left === null) {
    return (
      <p className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${
        tone === 'onDark' ? 'border-white/15 bg-white/10 text-white/85' : 'border-[var(--color-line)] bg-white text-[var(--color-ink-muted)]'
      }`}>
        <span aria-hidden="true" className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--color-accent)]" />
        Distribution en cours…
      </p>
    );
  }
  const warn = left <= WARNING_MS;
  return (
    <div className="flex items-center gap-2">
      <span
        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-medium ${
          warn
            ? 'border-[#f3b2a8] bg-[var(--color-danger-soft)] text-[var(--color-danger)]'
            : tone === 'onDark'
              ? 'border-white/15 bg-white/10 text-white/90'
              : 'border-[var(--color-line)] bg-white text-[var(--color-ink-muted)]'
        }`}
      >
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4 w-4" aria-hidden="true">
          <circle cx="10" cy="10" r="7" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M10 6v4l2.5 1.5" />
        </svg>
        <span>Session</span>
        <span
          role="timer"
          aria-label={`Temps restant ${formatMmSs(left)}`}
          className="min-w-[2.6rem] text-right font-semibold tabular-nums"
        >
          {formatMmSs(left)}
        </span>
      </span>
      {/* annoncé une seule fois, à l'entrée dans la zone d'alerte */}
      {warn && left > 0 && (
        <p role="status" className="sr-only">
          Votre session expire dans moins de 30 secondes. Une action la prolonge.
        </p>
      )}
    </div>
  );
}
