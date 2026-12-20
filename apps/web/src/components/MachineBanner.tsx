import { useQuery } from '@tanstack/react-query';
import { useApi } from '../state/api-context';

const TEXT = {
  IDLE: ['Machine libre', 'border-emerald-200 bg-emerald-50 text-emerald-900', 'bg-emerald-600'],
  IN_USE: ['Machine utilisée par un autre client', 'border-amber-200 bg-amber-50 text-amber-900', 'bg-amber-500'],
  MAINTENANCE: ['Machine en maintenance', 'border-red-200 bg-red-50 text-red-900', 'bg-red-600'],
} as const;

/** État PUBLIC de la machine (aucune identité), actualisé toutes les 5 s. */
export function MachineBanner() {
  const api = useApi();
  const q = useQuery({ queryKey: ['machine-status'], queryFn: api.machineStatus, refetchInterval: 5_000 });
  if (!q.data) return null;
  const [label, cls, dot] = TEXT[q.data.status];
  return (
    <p role="status" className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium shadow-sm ${cls}`}>
      <span aria-hidden="true" className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} />
      {label}
    </p>
  );
}
