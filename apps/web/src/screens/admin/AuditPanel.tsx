import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Card } from '../../components/ui';
import { ACTION_LABELS, describeError } from '../../i18n/fr';
import { useApi } from '../../state/api-context';

export function AuditPanel() {
  const api = useApi();
  const q = useQuery({ queryKey: ['admin-audit'], queryFn: () => api.admin.audit(50) });
  const entries = q.data?.entries ?? [];

  return (
    <Card
      title="Journal d'audit (50 dernières actions)"
      description="Historique des actions d'administration, avec les valeurs avant et après."
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-[var(--color-ink-muted)]">
          {entries.length} action{entries.length > 1 ? 's' : ''} affichée{entries.length > 1 ? 's' : ''}
        </p>
        <Button variant="secondary" onClick={() => void q.refetch()} disabled={q.isFetching}>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M16 10a6 6 0 1 1-1.7-4.2M16 3.5v3.3h-3.3" />
          </svg>
          {q.isFetching ? 'Actualisation…' : 'Actualiser'}
        </Button>
      </div>

      {q.isPending && (
        <p role="status" className="flex items-center gap-2.5 text-sm text-[var(--color-ink-muted)]">
          <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--color-line)] border-t-[var(--color-navy)]"
          />
          Chargement…
        </p>
      )}
      {q.isError && <Alert>{describeError(q.error)}</Alert>}
      {q.isSuccess && entries.length === 0 && (
        <p className="rounded-xl border border-dashed border-[var(--color-line)] bg-[var(--color-paper)]/70 px-4 py-8 text-center text-sm text-[var(--color-ink-muted)]">
          Aucune action enregistrée pour l&apos;instant.
        </p>
      )}

      <ul className="divide-y divide-[var(--color-line-soft)] text-sm">
        {entries.map((e) => (
          <li key={e.id} className="flex gap-3 py-4 first:pt-1 last:pb-0">
            <span
              aria-hidden="true"
              className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[var(--color-navy)] ring-4 ring-[var(--color-navy-soft)]"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                <p className="leading-relaxed text-[var(--color-ink)]">
                  <strong className="font-semibold">{ACTION_LABELS[e.action] ?? e.action}</strong>
                </p>
                <time className="shrink-0 text-xs text-[var(--color-ink-muted)]" dateTime={new Date(e.createdAt).toISOString()}>
                  {new Date(e.createdAt).toLocaleString('fr-FR')}
                </time>
              </div>
              {(e.oldValue !== null || e.newValue !== null) && (
                <details className="group mt-1.5">
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-xs font-medium text-[var(--color-navy)] hover:underline [&::-webkit-details-marker]:hidden">
                    Détails
                    <svg
                      viewBox="0 0 20 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      className="h-3.5 w-3.5 transition-transform group-open:rotate-180"
                      aria-hidden="true"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="m5 8 5 5 5-5" />
                    </svg>
                  </summary>
                  <pre className="mt-2 overflow-x-auto rounded-xl border border-[var(--color-line)] bg-[var(--color-paper)]/70 p-3 text-xs leading-relaxed text-[var(--color-ink)]">
                    {JSON.stringify({ avant: e.oldValue, après: e.newValue }, null, 2)}
                  </pre>
                </details>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
