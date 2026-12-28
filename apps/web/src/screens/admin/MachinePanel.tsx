import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Button, Card } from '../../components/ui';
import { useNow } from '../../hooks/use-now';
import { describeError } from '../../i18n/fr';
import { formatMmSs, remainingAt } from '../../lib/countdown';
import { useApi } from '../../state/api-context';
import { useAdminMachine } from './use-admin-machine';

function StatusIcon({ tone }: { tone: 'idle' | 'busy' | 'lock' }) {
  const cls = {
    idle: 'bg-[#dfe5f5] text-[var(--color-navy)]',
    busy: 'bg-[#fde8e7] text-[var(--color-warning)]',
    lock: 'bg-[#f7d9d9] text-[var(--color-danger)]',
  }[tone];
  const icon =
    tone === 'idle' ? (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="m5 13 4 4L19 7" />
      </svg>
    ) : tone === 'busy' ? (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-5 w-5" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" />
        <path strokeLinecap="round" d="M12 7.5V12l3 1.8" />
      </svg>
    ) : (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="h-5 w-5" aria-hidden="true">
        <rect x="5.5" y="10.5" width="13" height="9" rx="2.2" />
        <path strokeLinecap="round" d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
      </svg>
    );
  return <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${cls}`}>{icon}</span>;
}

export function MachinePanel() {
  const api = useApi();
  const qc = useQueryClient();
  const { query } = useAdminMachine();
  const now = useNow();
  const [confirmForce, setConfirmForce] = useState(false);
  const [confirmEnter, setConfirmEnter] = useState(false);
  const done = () => {
    setConfirmForce(false);
    setConfirmEnter(false);
    void qc.invalidateQueries({ queryKey: ['admin-machine'] });
  };
  const enter = useMutation({ mutationFn: () => api.admin.enterMaintenance(), onSuccess: done });
  const exit = useMutation({ mutationFn: () => api.admin.exitMaintenance(), onSuccess: done });
  const force = useMutation({ mutationFn: () => api.admin.forceClose(), onSuccess: done });
  const err = enter.error ?? exit.error ?? force.error;
  const s = query.data;

  return (
    <Card title="État de la machine" description="Occupation en temps réel et actions de maintenance.">
      {query.isPending && (
        <p role="status" className="flex items-center gap-2.5 text-sm text-[var(--color-ink-muted)]">
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--color-line)] border-t-[var(--color-navy)]"
          />
          Chargement…
        </p>
      )}

      {s?.status === 'IDLE' && (
        <div className="flex flex-col gap-4 rounded-2xl border border-[var(--color-line)] bg-[#f3f5fa] p-4 sm:flex-row sm:items-start">
          <StatusIcon tone="idle" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-[var(--color-navy)]">Machine libre</p>
            <p className="mt-1 text-sm leading-relaxed text-[var(--color-ink-muted)]">
              Prête à servir les clients. Passez en maintenance pour modifier le catalogue ou le stock.
            </p>
            <div className="mt-3">
              {!confirmEnter ? (
                <Button onClick={() => setConfirmEnter(true)} disabled={enter.isPending}>
                  Passer en maintenance
                </Button>
              ) : (
                <div className="rounded-xl border border-[var(--color-warning-line)] bg-[var(--color-warning-soft)] p-3">
                  <p className="text-sm font-medium text-[var(--color-warning)]">
                    La machine sera bloquée pour les clients pendant la maintenance. Continuer ?
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => enter.mutate()} disabled={enter.isPending}>
                      {enter.isPending ? 'Activation…' : 'Confirmer'}
                    </Button>
                    <Button size="sm" variant="secondary" onClick={() => setConfirmEnter(false)} disabled={enter.isPending}>
                      Annuler
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {s?.status === 'IN_USE' && (
        <div className="flex flex-col gap-4 rounded-2xl border border-[var(--color-warning-line)] bg-[var(--color-warning-soft)] p-4 sm:flex-row sm:items-start">
          <StatusIcon tone="busy" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-[var(--color-warning)]">
              Un client utilise la machine
              {s.phase === 'DISPENSING' ? ' (distribution en cours)' : ''}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-[#7a2a20]">
              {s.phase === 'DISPENSING'
                ? 'Attendez la fin de la distribution avant toute intervention.'
                : 'Vous pouvez fermer la session client si nécessaire. Le client perdra sa sélection ; son argent reste dans son wallet.'}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button disabled title="Impossible pendant qu’un client utilise la machine">
                Passer en maintenance
              </Button>
              {s.phase === 'SELECTING' && !confirmForce && (
                <Button variant="danger" onClick={() => setConfirmForce(true)}>
                  Fermer la session client
                </Button>
              )}
            </div>
            {s.phase === 'SELECTING' && confirmForce && (
              <div className="mt-3 rounded-xl border border-[var(--color-danger-line)] bg-[var(--color-danger-soft)] p-3">
                <p className="text-sm font-medium text-[var(--color-danger)]">Le client perdra sa sélection (son argent reste dans son wallet).</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="danger" onClick={() => force.mutate()} disabled={force.isPending}>
                    Confirmer
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setConfirmForce(false)}>
                    Annuler
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {s?.status === 'MAINTENANCE' && (
        <div
          className={`flex flex-col gap-4 rounded-2xl border p-4 sm:flex-row sm:items-start ${
            s.ownedByMe
              ? 'border-[var(--color-danger-line)] bg-[var(--color-danger-soft)]'
              : 'border-[var(--color-warning-line)] bg-[var(--color-warning-soft)]'
          }`}
        >
          <StatusIcon tone="lock" />
          <div className="min-w-0 flex-1">
            {s.ownedByMe ? (
              <>
                <p className="font-semibold text-[var(--color-danger)]">Maintenance en cours</p>
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm leading-relaxed text-[var(--color-danger)]">
                  Vous contrôlez la machine. Expiration dans
                  <span
                    role="timer"
                    className="inline-flex min-w-[3.4rem] justify-center rounded-lg border border-[var(--color-danger-line)] bg-white/70 px-2 py-0.5 font-semibold tabular-nums text-[var(--color-danger)]"
                  >
                    {formatMmSs(remainingAt(s.remainingMs, query.dataUpdatedAt, now))}
                  </span>
                </p>
                <div className="mt-3">
                  <Button variant="secondary" onClick={() => exit.mutate()} disabled={exit.isPending}>
                    Sortir de la maintenance
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="font-semibold text-[var(--color-warning)]">Maintenance tenue par un autre administrateur</p>
                <p className="mt-1 text-sm leading-relaxed text-[#7a2a20]">
                  Les modifications du catalogue sont indisponibles jusqu&apos;à la fin de cette maintenance.
                </p>
              </>
            )}
          </div>
        </div>
      )}

      {err && (
        <div className="mt-4">
          <Alert>{describeError(err)}</Alert>
        </div>
      )}
    </Card>
  );
}
