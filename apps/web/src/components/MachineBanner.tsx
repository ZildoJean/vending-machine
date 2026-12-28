import { useQuery } from '@tanstack/react-query';
import { useApi } from '../state/api-context';

const TEXT = {
  IDLE: ['Machine libre', 'border-[var(--color-line)] bg-[#f3f5fa] text-[var(--color-navy)]', 'bg-[#4b5ea8]'],
  IN_USE: [
    'Machine utilisée par un autre client',
    'border-[var(--color-warning-line)] bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
    'bg-[var(--color-accent)]',
  ],
  MAINTENANCE: [
    'Machine en maintenance',
    'border-[var(--color-danger-line)] bg-[var(--color-danger-soft)] text-[var(--color-danger)]',
    'bg-[var(--color-danger)]',
  ],
} as const;

/** État PUBLIC de la machine (aucune identité), actualisé toutes les 5 s. */
export function MachineBanner() {
  const api = useApi();
  const q = useQuery({ queryKey: ['machine-status'], queryFn: api.machineStatus, refetchInterval: 5_000 });
  if (!q.data) return null;
  const [label, cls, dot] = TEXT[q.data.status];
  return (
    <p role="status" className={`inline-flex items-center gap-2.5 self-start rounded-full border px-3.5 py-2 text-sm font-medium ${cls}`}>
      <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${dot}`} />
      {label}
    </p>
  );
}
