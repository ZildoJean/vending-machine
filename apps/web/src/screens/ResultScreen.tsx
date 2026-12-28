import { formatAr } from '@vending/shared';
import { useEffect, useRef } from 'react';
import { Button } from '../components/ui';
import type { FinalResult } from './result-types';

const TITLES = {
  DISPENSED: 'Commande servie',
  PARTIALLY_DISPENSED: 'Commande partiellement servie',
  FAILED: 'Distribution impossible',
  PENDING_DISPENSE: 'Commande en cours',
} as const;

const STATUS_STYLE = {
  DISPENSED: {
    tone: 'text-[var(--color-navy)]',
    badge: 'bg-[var(--color-navy-soft)] text-[var(--color-navy)]',
    panel: 'border-[#d5daea] border-t-[3px] border-t-[var(--color-navy)] bg-[#f6f7fb]',
  },
  PARTIALLY_DISPENSED: {
    tone: 'text-[var(--color-warning)]',
    badge: 'bg-[#fde8e7] text-[var(--color-warning)]',
    panel: 'border-[var(--color-warning-line)] border-t-[3px] border-t-[#c68a17] bg-[#fdfaf3]',
  },
  FAILED: {
    tone: 'text-[var(--color-danger)]',
    badge: 'bg-[#f7d9d9] text-[var(--color-danger)]',
    panel: 'border-[var(--color-danger-line)] border-t-[3px] border-t-[var(--color-danger)] bg-[#fdf7f7]',
  },
  PENDING_DISPENSE: {
    tone: 'text-[var(--color-warning)]',
    badge: 'bg-[#fde8e7] text-[var(--color-warning)]',
    panel: 'border-[var(--color-warning-line)] border-t-[3px] border-t-[#c68a17] bg-[#fdfaf3]',
  },
} as const;

function StatusIcon({ status }: { status: FinalResult['outcome']['status'] }) {
  if (status === 'DISPENSED')
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="h-6 w-6" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="m5 13 4 4L19 7" />
      </svg>
    );
  if (status === 'FAILED')
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="h-6 w-6" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6 6 18" />
      </svg>
    );
  if (status === 'PARTIALLY_DISPENSED')
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="h-6 w-6" aria-hidden="true">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 8v5m0 3.5v.01M10.3 3.9 2.8 17a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"
        />
      </svg>
    );
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="h-6 w-6" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
    </svg>
  );
}

export function ResultScreen({ result, onDone }: { result: FinalResult; onDone: () => void }) {
  const { outcome, lines } = result;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []); // le lecteur d'écran lit le résultat dès l'affichage

  const delivered = lines.reduce((n, l) => n + l.deliveredQty, 0);
  const ordered = lines.reduce((n, l) => n + l.qty, 0);
  const style = STATUS_STYLE[outcome.status];
  const cash = outcome.cashInsertedAr !== undefined;
  const insertedAr = outcome.cashInsertedAr ?? 0;
  const keptAr = outcome.cashKeptAr ?? 0;

  return (
    <div className="mx-auto max-w-2xl pt-2 sm:pt-6">
      <div className={`rounded-2xl border p-6 sm:p-8 ${style.panel}`}>
        <div className="flex items-start gap-4">
          <span aria-hidden="true" className={`mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${style.badge}`}>
            <StatusIcon status={outcome.status} />
          </span>
          <div className="min-w-0">
            <p className="text-sm text-[var(--color-ink-muted)]">Fin de commande</p>
            <h2
              ref={heading}
              tabIndex={-1}
              className={`mt-1 font-[family-name:var(--font-display)] text-[2rem] font-semibold leading-tight tracking-tight outline-none sm:text-[2.4rem] ${style.tone}`}
            >
              {TITLES[outcome.status]}
            </h2>
          </div>
        </div>

        <div aria-live="polite" className="mt-6 border-t border-[var(--color-line)]/70 pt-5">
          <p className="text-[0.9375rem] font-medium text-[var(--color-ink)]">
            {delivered} boisson(s) servie(s) sur {ordered}.
          </p>
          {outcome.status !== 'DISPENSED' && (
            <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-muted)]">
              {cash
                ? "Aucun remboursement : l'argent en espèces n'est pas rendu."
                : outcome.refundedAr > 0
                  ? `${formatAr(outcome.refundedAr)} ont été remboursés dans votre wallet.`
                  : 'Aucun remboursement.'}
            </p>
          )}
        </div>

        <ul className="mt-5 divide-y divide-[var(--color-line)]/70 border-y border-[var(--color-line)]/70">
          {lines.map((l) => (
            <li key={l.name} className="flex items-baseline justify-between gap-4 py-3 text-sm">
              <span className="min-w-0 text-[var(--color-ink)]">
                {l.name}
                <span className="ml-1.5 text-[var(--color-ink-muted)]">{formatAr(l.priceAr)}</span>
              </span>
              <span
                className={`shrink-0 tabular-nums ${
                  l.deliveredQty < l.qty ? 'font-medium text-[var(--color-danger)]' : 'text-[var(--color-ink-muted)]'
                }`}
              >
                {l.deliveredQty} / {l.qty} {l.deliveredQty < l.qty ? 'non servie(s)' : 'servie(s)'}
              </span>
            </li>
          ))}
        </ul>

        <dl className="mt-5 grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 text-sm">
          <dt className="text-[var(--color-ink-muted)]">Total de la commande</dt>
          <dd className="text-right font-medium tabular-nums text-[var(--color-ink)]">{formatAr(outcome.totalAr)}</dd>
          {cash ? (
            <>
              <dt className="text-[var(--color-ink-muted)]">Montant inséré</dt>
              <dd className="text-right tabular-nums text-[var(--color-ink)]">{formatAr(insertedAr)}</dd>
              <dt className="border-t border-[var(--color-line)]/70 pt-2 font-medium text-[var(--color-ink)]">
                Non rendu (pas de monnaie)
              </dt>
              <dd className="border-t border-[var(--color-line)]/70 pt-2 text-right font-semibold tabular-nums text-[var(--color-ink)]">
                {formatAr(keptAr)}
              </dd>
            </>
          ) : (
            <>
              <dt className="text-[var(--color-ink-muted)]">Remboursé</dt>
              <dd className="text-right tabular-nums text-[var(--color-ink)]">{formatAr(outcome.refundedAr)}</dd>
              <dt className="border-t border-[var(--color-line)]/70 pt-2 font-medium text-[var(--color-ink)]">Solde du wallet</dt>
              <dd className="border-t border-[var(--color-line)]/70 pt-2 text-right font-semibold tabular-nums text-[var(--color-ink)]">
                {formatAr(outcome.balanceAr)}
              </dd>
            </>
          )}
        </dl>

        <p className="mt-6 text-sm leading-relaxed text-[var(--color-ink-muted)]">
          {cash
            ? 'Merci de votre visite. La machine ne rend pas la monnaie.'
            : 'Votre session est terminée. Le solde restant est conservé pour votre prochaine visite.'}
        </p>
        <Button onClick={onDone} className="mt-6 min-h-12 w-full sm:w-auto sm:min-w-44">
          Terminer
        </Button>
      </div>
    </div>
  );
}
