import { useMutation } from '@tanstack/react-query';
import type { MeResponse } from '@vending/shared';
import { useState } from 'react';
import { Alert, Button } from '../components/ui';
import { describeError } from '../i18n/fr';
import { useApi } from '../state/api-context';
import { AuditPanel } from './admin/AuditPanel';
import { MachinePanel } from './admin/MachinePanel';
import { ProductsPanel } from './admin/ProductsPanel';
import { UsersPanel } from './admin/UsersPanel';

const TABS = [
  ['machine', 'Machine'],
  ['products', 'Produits'],
  ['users', 'Comptes'],
  ['audit', 'Audit'],
] as const;
type Tab = (typeof TABS)[number][0];

export function AdminScreen({ me, onLoggedOut }: { me: MeResponse; onLoggedOut: () => void }) {
  const api = useApi();
  const [tab, setTab] = useState<Tab>('machine');
  const logout = useMutation({ mutationFn: () => api.logout(), onSuccess: onLoggedOut });
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <p className="text-sm text-slate-700">
          Administrateur : <strong className="text-slate-900">{me.login}</strong>
        </p>
        <Button variant="secondary" onClick={() => logout.mutate()} disabled={logout.isPending}>
          Me déconnecter
        </Button>
      </div>
      {logout.isError && <Alert>{describeError(logout.error)}</Alert>}
      <nav
        aria-label="Sections d'administration"
        className="flex w-full gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1 shadow-sm sm:w-fit"
      >
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-current={tab === id ? 'page' : undefined}
            onClick={() => setTab(id)}
            className={`min-h-11 shrink-0 rounded-lg px-4 text-sm font-semibold transition-colors ${
              tab === id ? 'bg-blue-700 text-white shadow-sm' : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>
      {tab === 'machine' && <MachinePanel />}
      {tab === 'products' && <ProductsPanel />}
      {tab === 'users' && <UsersPanel />}
      {tab === 'audit' && <AuditPanel />}
    </div>
  );
}
