import { formatAr } from '@vending/shared';
import { useEffect, useRef } from 'react';
import { Button, Card } from '../components/ui';
import type { FinalResult } from './result-types';

const TITLES = {
  DISPENSED: 'Commande servie',
  PARTIALLY_DISPENSED: 'Commande partiellement servie',
  FAILED: 'Distribution impossible',
  PENDING_DISPENSE: 'Commande en cours',
} as const;

const STATUS_STYLE = {
  DISPENSED: { tone: 'text-emerald-800', badge: 'bg-emerald-100 text-emerald-800' },
  PARTIALLY_DISPENSED: { tone: 'text-amber-800', badge: 'bg-amber-100 text-amber-900' },
  FAILED: { tone: 'text-red-800', badge: 'bg-red-100 text-red-800' },
  PENDING_DISPENSE: { tone: 'text-amber-800', badge: 'bg-amber-100 text-amber-900' },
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
    <div className="mx-auto max-w-lg">
      <Card className="p-6 shadow-md">
        <div className="mb-4 flex items-center gap-3">
          <span aria-hidden="true" className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${style.badge}`}>
            <StatusIcon status={outcome.status} />
          </span>
          <h2 ref={heading} tabIndex={-1} className={`text-2xl font-bold outline-none ${style.tone}`}>
            {TITLES[outcome.status]}
          </h2>
        </div>
        <div aria-live="polite" className="mb-4 rounded-lg bg-slate-50 px-3 py-2">
          <p className="mb-1">
            {delivered} boisson(s) servie(s) sur {ordered}.
          </p>
          {outcome.status !== 'DISPENSED' &&
            (cash ? (
              <p className="font-medium">Aucun remboursement : l&apos;argent en espèces n&apos;est pas rendu.</p>
            ) : (
              <p className="font-medium">
                {outcome.refundedAr > 0 ? `${formatAr(outcome.refundedAr)} ont été remboursés dans votre wallet.` : 'Aucun remboursement.'}
              </p>
            ))}
        </div>
        <ul className="mb-4 divide-y divide-slate-200">
          {lines.map((l) => (
            <li key={l.name} className="flex justify-between gap-2 py-2 text-sm sm:text-base">
              <span>
                {l.name} <span className="text-slate-600">({formatAr(l.priceAr)})</span>
              </span>
              <span className={`shrink-0 ${l.deliveredQty < l.qty ? 'font-semibold text-red-800' : ''}`}>
                {l.deliveredQty} / {l.qty} {l.deliveredQty < l.qty ? 'non servie(s)' : 'servie(s)'}
              </span>
            </li>
          ))}
        </ul>
        <dl className="mb-4 grid grid-cols-2 gap-y-2 rounded-lg border border-slate-200 px-3 py-2 text-sm">
          <dt>Total de la commande</dt>
          <dd className="text-right">{formatAr(outcome.totalAr)}</dd>
          {cash ? (
            <>
              <dt>Montant inséré</dt>
              <dd className="text-right">{formatAr(insertedAr)}</dd>
              <dt className="border-t border-slate-200 pt-2 font-semibold">Non rendu (pas de monnaie)</dt>
              <dd className="border-t border-slate-200 pt-2 text-right font-semibold">{formatAr(keptAr)}</dd>
            </>
          ) : (
            <>
              <dt>Remboursé</dt>
              <dd className="text-right">{formatAr(outcome.refundedAr)}</dd>
              <dt className="border-t border-slate-200 pt-2 font-semibold">Solde du wallet</dt>
              <dd className="border-t border-slate-200 pt-2 text-right font-semibold">{formatAr(outcome.balanceAr)}</dd>
            </>
          )}
        </dl>
        {cash ? (
          <p className="mb-4 text-sm text-slate-700">Merci de votre visite. La machine ne rend pas la monnaie.</p>
        ) : (
          <p className="mb-4 text-sm text-slate-700">
            Votre session est terminée. Le solde restant est conservé pour votre prochaine visite.
          </p>
        )}
        <Button onClick={onDone} className="w-full">
          Terminer
        </Button>
      </Card>
    </div>
  );
}
