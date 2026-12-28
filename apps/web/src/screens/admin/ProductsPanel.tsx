import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatAr } from '@vending/shared';
import type { AdminProductDto } from '@vending/shared';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Modal } from '../../components/Modal';
import { Alert, Button, Field, inputClass } from '../../components/ui';
import { describeError } from '../../i18n/fr';
import { useApi } from '../../state/api-context';
import { useAdminMachine } from './use-admin-machine';

const LOW_STOCK_THRESHOLD = 10;
const toInt = (s: string): number => (s.trim() === '' ? NaN : Number(s));

function stockState(stock: number): { label: string; tone: string; dot: string; number: string } {
  if (stock === 0) return { label: 'Rupture', tone: 'text-[#b42318]', dot: 'bg-[var(--color-danger)]', number: 'text-[#b42318]' };
  if (stock <= LOW_STOCK_THRESHOLD)
    return { label: 'Stock bas', tone: 'text-[var(--color-danger)]', dot: 'bg-[var(--color-accent)]', number: 'text-[var(--color-danger)]' };
  return { label: 'En stock', tone: 'text-[var(--color-ink-muted)]', dot: 'bg-[var(--color-navy)]', number: 'text-[var(--color-ink)]' };
}

export function ProductsPanel() {
  const api = useApi();
  const qc = useQueryClient();
  const { query: machineQ, canEdit } = useAdminMachine();
  const q = useQuery({ queryKey: ['admin-products'], queryFn: api.admin.products });
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editProductId, setEditProductId] = useState<string | null>(null);
  const [confirmMaintenance, setConfirmMaintenance] = useState(false);
  const products = q.data?.products ?? [];
  const machine = machineQ.data;
  const editProduct = editProductId ? (products.find((p) => p.id === editProductId) ?? null) : null;

  const refresh = () => {
    setError(null);
    void qc.invalidateQueries({ queryKey: ['admin-products'] });
    void qc.invalidateQueries({ queryKey: ['admin-machine'] });
  };
  const fail = (e: unknown) => setError(describeError(e));

  const enter = useMutation({
    mutationFn: () => api.admin.enterMaintenance(),
    onSuccess: () => {
      setError(null);
      setConfirmMaintenance(false);
      void qc.invalidateQueries({ queryKey: ['admin-machine'] });
    },
    onError: fail,
  });

  const canEnterMaintenance = machine?.status === 'IDLE';
  const showEnter = !canEdit;

  return (
    <div className="flex flex-col gap-4">
      <section className="overflow-hidden rounded-2xl border border-[var(--color-line)] bg-white">
        <div className="flex flex-col gap-3 border-b border-[var(--color-line-soft)] px-4 py-4 sm:px-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h2 className="font-[family-name:var(--font-display)] text-[1.35rem] font-semibold tracking-tight text-[var(--color-ink)]">
                  Catalogue
                </h2>
                <span className="text-sm text-[var(--color-ink-muted)]">
                  {products.length} produit{products.length > 1 ? 's' : ''}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    canEdit ? 'bg-[var(--color-navy-soft)] text-[var(--color-navy)]' : 'bg-[#f1f2f6] text-[#5b6178]'
                  }`}
                >
                  <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${canEdit ? 'bg-[var(--color-navy)]' : 'bg-[#8b9a94]'}`} />
                  {canEdit ? 'Modifications actives' : 'Lecture seule'}
                </span>
              </div>
              <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                {canEdit
                  ? 'Les changements s’appliquent immédiatement au catalogue.'
                  : 'Passez en maintenance pour modifier le catalogue, les prix ou le stock.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {showEnter && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setError(null);
                    setConfirmMaintenance(true);
                  }}
                  disabled={!canEnterMaintenance || enter.isPending}
                  title={
                    canEnterMaintenance
                      ? 'Prendre la main sur la machine'
                      : machine?.status === 'IN_USE'
                        ? 'Impossible pendant qu’un client utilise la machine'
                        : machine?.status === 'MAINTENANCE'
                          ? 'Maintenance déjà tenue par un autre administrateur'
                          : 'Chargement…'
                  }
                >
                  Passer en maintenance
                </Button>
              )}
              <Button
                aria-label="Nouveau produit"
                disabled={!canEdit}
                onClick={() => {
                  setError(null);
                  setModalOpen(true);
                }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden="true">
                  <path strokeLinecap="round" d="M12 5v14M5 12h14" />
                </svg>
                Nouveau produit
              </Button>
            </div>
          </div>

          {confirmMaintenance && canEnterMaintenance && (
            <div className="rounded-xl border border-[var(--color-danger-line)] bg-[var(--color-danger-soft)] p-3">
              <p className="text-sm font-medium text-[var(--color-danger)]">
                Passer en maintenance ? La machine sera bloquée pour les clients pendant vos modifications.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => enter.mutate()} disabled={enter.isPending}>
                  {enter.isPending ? 'Activation…' : 'Confirmer'}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => setConfirmMaintenance(false)} disabled={enter.isPending}>
                  Annuler
                </Button>
              </div>
            </div>
          )}

          {!canEdit && machine?.status === 'IN_USE' && (
            <p className="text-xs text-[var(--color-ink-muted)]">
              Machine occupée par un client{machine.phase === 'DISPENSING' ? ' (distribution en cours)' : ''}. La maintenance sera possible après la session.
            </p>
          )}
          {!canEdit && machine?.status === 'MAINTENANCE' && !machine.ownedByMe && (
            <p className="text-xs text-[var(--color-danger)]">Maintenance tenue par un autre administrateur.</p>
          )}
        </div>

        {error !== null && (
          <div className="border-b border-[var(--color-line-soft)] px-4 py-3 sm:px-5">
            <Alert>{error}</Alert>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-[#f7faf8] text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--color-ink-muted)]">
              <tr>
                <th scope="col" className="px-4 py-3 sm:px-5">
                  Produit
                </th>
                <th scope="col" className="px-3 py-3 text-right">
                  Prix
                </th>
                <th scope="col" className="px-3 py-3">
                  Stock
                </th>
                <th scope="col" className="px-3 py-3">
                  État
                </th>
                <th scope="col" className="px-4 py-3 text-right sm:px-5">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-line-soft)]">
              {q.isPending && (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-[var(--color-ink-muted)]">
                    Chargement…
                  </td>
                </tr>
              )}
              {products.map((p) => (
                <ProductRow key={p.id} p={p} canEdit={canEdit} onEdit={() => { setError(null); setEditProductId(p.id); }} />
              ))}
              {q.isSuccess && products.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-12 text-center">
                    <p className="font-medium text-[var(--color-ink)]">Aucun produit pour le moment.</p>
                    <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                      {canEdit ? 'Ajoutez une boisson pour commencer.' : 'Passez en maintenance pour ajouter une première boisson.'}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <CreateProductModal open={modalOpen} onClose={() => setModalOpen(false)} disabled={!canEdit} onDone={refresh} />
      <EditProductModal product={editProduct} onClose={() => setEditProductId(null)} onDone={refresh} />
    </div>
  );
}

function ProductRow({ p, canEdit, onEdit }: { p: AdminProductDto; canEdit: boolean; onEdit: () => void }) {
  const stock = stockState(p.stock);
  return (
    <tr className="transition-colors hover:bg-[#fafafd]">
      <td className="px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className={`h-8 w-1 shrink-0 rounded-full ${p.active ? stock.dot : 'bg-[#cfd4e3]'}`} aria-hidden="true" />
          <div className="min-w-0">
            <p className={`truncate font-medium ${p.active ? 'text-[var(--color-ink)]' : 'text-[var(--color-ink-muted)]'}`}>{p.name}</p>
            <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">{p.active ? 'Visible au client' : 'Masqué du catalogue'}</p>
          </div>
        </div>
      </td>
      <td className="px-3 py-3 text-right font-medium tabular-nums text-[var(--color-ink)]">{formatAr(p.priceAr)}</td>
      <td className="px-3 py-3">
        <div className="flex items-baseline gap-2">
          <span className={`font-[family-name:var(--font-display)] text-[1.35rem] font-semibold leading-none tabular-nums ${stock.number}`}>
            {p.stock}
          </span>
          <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${stock.tone}`}>
            <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${stock.dot}`} />
            {stock.label}
          </span>
        </div>
      </td>
      <td className="px-3 py-3">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
            p.active ? 'bg-[var(--color-navy-soft)] text-[var(--color-navy-dark)]' : 'bg-[#f1f2f6] text-[var(--color-ink-muted)]'
          }`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${p.active ? 'bg-[var(--color-navy)]' : 'bg-[#8b9a94]'}`} />
          {p.active ? 'Actif' : 'Masqué'}
        </span>
      </td>
      <td className="px-4 py-3 text-right sm:px-5">
        <Button
          size="sm"
          variant={canEdit ? 'primary' : 'secondary'}
          onClick={onEdit}
          disabled={!canEdit}
          aria-label={`Modifier ${p.name}`}
          title={canEdit ? `Modifier ${p.name}` : 'Entrez en maintenance pour modifier'}
        >
          Modifier
        </Button>
      </td>
    </tr>
  );
}

function CreateProductModal({
  open,
  onClose,
  disabled,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  disabled: boolean;
  onDone: () => void;
}) {
  const api = useApi();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('0');
  const m = useMutation({
    mutationFn: () => api.admin.createProduct({ name: name.trim(), priceAr: toInt(price), initialStock: toInt(stock) }),
    onSuccess: () => {
      setName('');
      setPrice('');
      setStock('0');
      onDone();
      onClose();
    },
  });
  const invalid = name.trim() === '' || !Number.isInteger(toInt(price)) || !Number.isInteger(toInt(stock));

  const close = () => {
    if (m.isPending) return;
    setName('');
    setPrice('');
    setStock('0');
    m.reset();
    onClose();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    m.mutate();
  };

  return (
    <Modal open={open} onClose={close} title="Nouveau produit" description="Ajoutez une boisson au catalogue.">
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <Field id="np-name" label="Nom">
          <input
            id="np-name"
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={disabled || m.isPending}
            maxLength={50}
            placeholder="ex. Jus orange"
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="np-price" label="Prix (Ar)" hint="Montant entier en ariary.">
            <input
              id="np-price"
              className={inputClass}
              inputMode="numeric"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              disabled={disabled || m.isPending}
              placeholder="1500"
            />
          </Field>
          <Field id="np-stock" label="Stock initial">
            <input
              id="np-stock"
              className={inputClass}
              inputMode="numeric"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              disabled={disabled || m.isPending}
            />
          </Field>
        </div>
        {m.isError && <Alert>{describeError(m.error)}</Alert>}
        <div className="mt-2 flex flex-wrap justify-end gap-2 border-t border-[var(--color-line-soft)] pt-5">
          <Button variant="secondary" onClick={close} disabled={m.isPending}>
            Annuler
          </Button>
          <Button type="submit" disabled={disabled || invalid || m.isPending}>
            {m.isPending ? 'Création…' : 'Créer'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function EditProductModal({
  product,
  onClose,
  onDone,
}: {
  product: AdminProductDto | null;
  onClose: () => void;
  onDone: () => void;
}) {
  if (!product) return null;
  return (
    <EditProductForm
      key={product.id + ':' + product.stock + ':' + product.priceAr + ':' + String(product.active) + ':' + product.name}
      product={product}
      onClose={onClose}
      onDone={onDone}
    />
  );
}

function EditProductForm({
  product,
  onClose,
  onDone,
}: {
  product: AdminProductDto;
  onClose: () => void;
  onDone: () => void;
}) {
  const api = useApi();
  const [name, setName] = useState(product.name);
  const [price, setPrice] = useState(String(product.priceAr));
  const [active, setActive] = useState(product.active);
  const [qty, setQty] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const refresh = () => {
    setSaved(true);
    setError(null);
    onDone();
  };
  const fail = (e: unknown) => {
    setSaved(false);
    setError(describeError(e));
  };

  const save = useMutation({
    mutationFn: () => {
      const body: { name?: string; priceAr?: number; active?: boolean } = {};
      if (name.trim() !== product.name) body.name = name.trim();
      if (toInt(price) !== product.priceAr) body.priceAr = toInt(price);
      if (active !== product.active) body.active = active;
      return api.admin.updateProduct(product.id, body);
    },
    onSuccess: refresh,
    onError: fail,
  });
  const restock = useMutation({
    mutationFn: () => api.admin.restock(product.id, toInt(qty)),
    onSuccess: () => {
      setQty('');
      refresh();
    },
    onError: fail,
  });
  const adjust = useMutation({
    mutationFn: () => api.admin.adjust(product.id, toInt(qty)),
    onSuccess: () => {
      setQty('');
      refresh();
    },
    onError: fail,
  });

  const dirty = name.trim() !== product.name || toInt(price) !== product.priceAr || active !== product.active;
  const n = toInt(qty);
  const busy = save.isPending || restock.isPending || adjust.isPending;
  const stock = stockState(product.stock);
  const nextStock = Number.isInteger(n) ? product.stock + n : null;

  const close = () => {
    if (busy) return;
    setError(null);
    setSaved(false);
    onClose();
  };

  return (
    <Modal open onClose={close} title="Modifier le produit" description={product.name} variant="drawer">
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="ep-name" label="Nom">
          <input id="ep-name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={50} disabled={busy} />
        </Field>
        <Field id="ep-price" label="Prix (Ar)" hint={Number.isInteger(toInt(price)) ? formatAr(toInt(price)) : 'Montant entier'}>
          <input
            id="ep-price"
            className={inputClass}
            inputMode="numeric"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            disabled={busy}
          />
        </Field>
      </div>

      <div className="rounded-xl border border-[var(--color-line-soft)] bg-[var(--color-paper)]/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-[var(--color-ink)]">Disponibilité</p>
            <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
              {active ? 'Le produit est visible et commandable.' : 'Le produit est masqué du catalogue client.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={active}
            aria-label="Produit actif"
            disabled={busy}
            onClick={() => setActive(!active)}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors ${
              active ? 'border-[var(--color-navy)] bg-[var(--color-navy)]' : 'border-[#b8c8c2] bg-[#dde1ee]'
            } disabled:cursor-not-allowed disabled:opacity-60`}
          >
            <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${active ? 'translate-x-6' : 'translate-x-1'}`} />
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-[var(--color-line)] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-[var(--color-ink)]">Stock</p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className={`font-[family-name:var(--font-display)] text-2xl font-semibold tabular-nums ${stock.number}`}>{product.stock}</span>
              <span className="text-sm text-[var(--color-ink-muted)]">unités</span>
              <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${stock.tone}`}>
                <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${stock.dot}`} />
                {stock.label}
              </span>
            </div>
          </div>
          {nextStock !== null && n !== 0 && (
            <p className="rounded-lg bg-[var(--color-paper)] px-3 py-2 text-sm text-[var(--color-ink)]">
              Après action : <strong className="tabular-nums">{nextStock}</strong>
            </p>
          )}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
          <Field id="ep-qty" label="Quantité" hint="Positif pour réapprovisionner, négatif pour corriger.">
            <input
              id="ep-qty"
              className={inputClass}
              inputMode="numeric"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              disabled={busy}
              placeholder="ex. 12 ou -3"
            />
          </Field>
          <Button
            variant="secondary"
            disabled={busy || !Number.isInteger(n) || n < 1}
            onClick={() => restock.mutate()}
            aria-label={`Réapprovisionner ${product.name}`}
          >
            Réapprovisionner
          </Button>
          <Button
            variant="secondary"
            disabled={busy || !Number.isInteger(n) || n === 0}
            onClick={() => adjust.mutate()}
            aria-label={`Corriger le stock de ${product.name}`}
            title="Applique la quantité signée au stock"
          >
            Corriger le stock
          </Button>
        </div>
      </div>

      {error !== null && <Alert>{error}</Alert>}
      {saved && !error && <Alert kind="success">Modifications enregistrées.</Alert>}

      <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--color-line-soft)] pt-4">
        <Button variant="secondary" onClick={close} disabled={busy}>
          Fermer
        </Button>
        <Button
          onClick={() => save.mutate()}
          disabled={busy || !dirty || name.trim() === '' || !Number.isInteger(toInt(price))}
          aria-label={`Enregistrer ${product.name}`}
        >
          {save.isPending ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
      </div>
    </div>
    </Modal>
  );
}
