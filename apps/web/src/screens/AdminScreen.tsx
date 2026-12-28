import { useMutation } from '@tanstack/react-query';
import type { MeResponse } from '@vending/shared';
import { useState } from 'react';
import { Alert, Button } from '../components/ui';
import { useNow } from '../hooks/use-now';
import { describeError } from '../i18n/fr';
import { formatMmSs, remainingAt } from '../lib/countdown';
import { useApi } from '../state/api-context';
import { AuditPanel } from './admin/AuditPanel';
import { MachinePanel } from './admin/MachinePanel';
import { ProductsPanel } from './admin/ProductsPanel';
import { UsersPanel } from './admin/UsersPanel';
import { useAdminMachine } from './admin/use-admin-machine';

const TABS = [
  ['machine', 'Machine'],
  ['products', 'Produits'],
  ['users', 'Comptes'],
  ['audit', 'Audit'],
] as const;
type Tab = (typeof TABS)[number][0];

function TabIcon({ tab }: { tab: Tab }) {
  const cls = 'h-4 w-4';
  if (tab === 'machine')
    return (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className={cls} aria-hidden="true">
        <rect x="4" y="2.5" width="12" height="15" rx="2" />
        <path strokeLinecap="round" d="M7 6h6M7 9h6M8.5 12.5h3" />
      </svg>
    );
  if (tab === 'products')
    return (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className={cls} aria-hidden="true">
        <rect x="6.5" y="4.5" width="7" height="12" rx="2" />
        <path strokeLinecap="round" d="M6.5 7.5h7M8.5 4.5c1-.5 2-.5 3 0M9.5 11h1" />
      </svg>
    );
  if (tab === 'users')
    return (
      <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className={cls} aria-hidden="true">
        <circle cx="8" cy="7" r="2.7" />
        <path strokeLinecap="round" d="M3 16c.6-2.5 2.5-4 5-4s4.4 1.5 5 4M13.5 6.2a2.3 2.3 0 0 1 0 4.4M15.5 14.8c.4.4.8.8 1 1.2" />
      </svg>
    );
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className={cls} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 4.5h10M5 8h10M5 11.5h6.5M5 15.5h4" />
      <circle cx="15" cy="14" r="2.2" />
    </svg>
  );
}

function StatusPill() {
  const { query } = useAdminMachine();
  const now = useNow();
  const s = query.data;
  if (!s) return <span className="text-xs text-[var(--color-ink-muted)]">État…</span>;
  if (s.status === 'IDLE')
    return (
      <span className="inline-flex items-center gap-2 rounded-full border border-[var(--color-line)] bg-[var(--color-navy-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--color-navy)]">
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--color-navy)]" />
        Libre
      </span>
    );
  if (s.status === 'IN_USE')
    return (
      <span className="inline-flex items-center gap-2 rounded-full border border-[var(--color-danger-line)] bg-[var(--color-danger-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--color-danger)]">
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--color-accent)]" />
        {s.phase === 'DISPENSING' ? 'Distribution' : 'En service'}
      </span>
    );
  const left = remainingAt(s.remainingMs, query.dataUpdatedAt, now);
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-semibold ${
        s.ownedByMe
          ? 'border-[var(--color-danger-line)] bg-[var(--color-danger-soft)] text-[#b42318]'
          : 'border-[var(--color-danger-line)] bg-[var(--color-danger-soft)] text-[var(--color-danger)]'
      }`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${s.ownedByMe ? 'bg-[var(--color-danger)]' : 'bg-[var(--color-accent)]'}`} />
      {s.ownedByMe ? 'Maintenance' : 'Maintenance (autre)'}
      {s.ownedByMe && <span className="tabular-nums">{formatMmSs(left)}</span>}
    </span>
  );
}

export function AdminScreen({ me, onLoggedOut }: { me: MeResponse; onLoggedOut: () => void }) {
  const api = useApi();
  const [tab, setTab] = useState<Tab>('machine');
  const logout = useMutation({ mutationFn: () => api.logout(), onSuccess: onLoggedOut });

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-2xl border border-[var(--color-line)] bg-white/95 px-4 py-3 shadow-[0_1px_2px_rgba(19,36,32,0.04)] sm:px-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex min-w-0 items-center gap-3">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-navy)] font-[family-name:var(--font-display)] text-base font-semibold text-white"
              >
                {me.login.slice(0, 1).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--color-ink-muted)]">Pilotage</p>
                <p className="truncate font-[family-name:var(--font-display)] text-[1.2rem] font-semibold leading-tight tracking-tight text-[var(--color-ink)]">
                  Distributeur
                </p>
              </div>
            </div>
            <div className="hidden h-8 w-px bg-[var(--color-line)] xl:block" aria-hidden="true" />
            <nav aria-label="Sections d'administration" className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
              {TABS.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-current={tab === id ? 'page' : undefined}
                  onClick={() => setTab(id)}
                  className={`inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold transition-colors ${
                    tab === id
                      ? 'bg-[var(--color-navy)] text-white'
                      : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-paper)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  <span className="hidden sm:inline-flex">
                    <TabIcon tab={id} />
                  </span>
                  {label}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <StatusPill />
            <span className="hidden text-sm text-[var(--color-ink-muted)] sm:inline">Administrateur : <strong className="font-semibold text-[var(--color-ink)]">{me.login}</strong></span>
            <Button variant="secondary" size="sm" onClick={() => logout.mutate()} disabled={logout.isPending}>
              Déconnexion
            </Button>
          </div>
        </div>
        {logout.isError && (
          <div className="mt-3">
            <Alert>{describeError(logout.error)}</Alert>
          </div>
        )}
      </div>

      <div key={tab} className="page-enter">
        {tab === 'machine' && <MachinePanel />}
        {tab === 'products' && <ProductsPanel />}
        {tab === 'users' && <UsersPanel />}
        {tab === 'audit' && <AuditPanel />}
      </div>
    </div>
  );
}
