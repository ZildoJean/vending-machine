import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatAr } from '@vending/shared';
import type { GuestSessionDto, OrderOutcome, ProductDto } from '@vending/shared';
import { useMemo, useRef, useState } from 'react';
import { ApiError, NetworkError } from '../api/client';
import { SessionCountdown } from '../components/SessionCountdown';
import { Alert, Button, Card } from '../components/ui';
import { GUEST_CANCEL_NOTICE, GUEST_EXPIRED_NOTICE, describeError } from '../i18n/fr';
import { canInsert } from '../lib/bills';
import { cartLines, cartStatus, prune, setQty } from '../lib/cart-model';
import type { Cart } from '../lib/cart-model';
import { IdempotencyKeys } from '../lib/idempotency';
import { uuid } from '../lib/uuid';
import { useApi } from '../state/api-context';
import type { FinalResult } from './result-types';

interface Props {
  session: GuestSessionDto;
  /** Instant local où `session.remainingMs` a été reçu du serveur. */
  syncedAt: number;
  onFinished: (r: FinalResult) => void;
  onExit: (notice?: string) => void;
}

export function GuestScreen({ session, syncedAt, onFinished, onExit }: Props) {
  const api = useApi();
  const qc = useQueryClient();
  const productsQ = useQuery({ queryKey: ['guest-products'], queryFn: api.guest.products });
  const products: readonly ProductDto[] = useMemo(() => productsQ.data?.products ?? [], [productsQ.data]);

  const [insertedAr, setInsertedAr] = useState(session.insertedAr);
  const [timer, setTimer] = useState({ remainingMs: session.remainingMs, syncedAt });
  const [rawCart, setRawCart] = useState<Cart>({});
  const [error, setError] = useState<string | null>(null);
  const [lost, setLost] = useState<{ bill: number; id: string } | null>(null);
  const keys = useRef(new IdempotencyKeys());
  const capAr = session.cashCapAr;

  const cart = useMemo(() => prune(rawCart, products), [rawCart, products]);
  const setCart = (f: (c: Cart) => Cart) => setRawCart((c) => f(prune(c, products)));

  const leave = (notice?: string) => onExit(notice);

  const deposit = useMutation({
    mutationFn: (v: { bill: number; id: string }) => api.guest.deposit({ bill: v.bill, insertionId: v.id }),
    onSuccess: (res) => {
      setLost(null);
      setInsertedAr(res.insertedAr);
      setTimer({ remainingMs: res.remainingMs, syncedAt: Date.now() });
    },
    onError: (e, v) => {
      if (e instanceof ApiError && (e.code === 'SESSION_EXPIRED' || e.code === 'NO_SESSION')) {
        leave(GUEST_EXPIRED_NOTICE);
        return;
      }
      // réponse perdue : l'effet est INCERTAIN, on garde le même identifiant pour réessayer sans double compte
      setLost(e instanceof NetworkError ? v : null);
      setError(describeError(e));
    },
  });

  const checkout = useMutation({
    mutationFn: () => api.guest.order(cartLines(cart), keys.current.keyFor(cart)),
    onSuccess: (outcome: OrderOutcome) => {
      const byId = new Map(products.map((p) => [p.id, p]));
      void api.guest.logout().catch(() => undefined); // oublie le cookie invité : la commande est terminée
      onFinished({
        outcome,
        lines: outcome.items.map((i) => ({
          name: byId.get(i.productId)?.name ?? 'Boisson',
          priceAr: byId.get(i.productId)?.priceAr ?? 0,
          qty: i.qty,
          deliveredQty: i.deliveredQty,
        })),
      });
    },
    onError: (e) => {
      if (e instanceof ApiError && (e.code === 'SESSION_EXPIRED' || e.code === 'NO_SESSION')) {
        leave(GUEST_EXPIRED_NOTICE);
        return;
      }
      setError(describeError(e));
      // refus du serveur : stock ou montant ont pu changer ; une réponse perdue reste incertaine
      if (!(e instanceof NetworkError)) void qc.invalidateQueries({ queryKey: ['guest-products'] });
    },
  });

  const logout = useMutation({
    mutationFn: () => api.guest.logout(),
    onSuccess: () => leave(insertedAr > 0 ? GUEST_CANCEL_NOTICE : undefined),
    onError: (e) => {
      if (e instanceof ApiError && (e.code === 'SESSION_EXPIRED' || e.code === 'NO_SESSION')) {
        leave(GUEST_EXPIRED_NOTICE);
        return;
      }
      setError(describeError(e));
    },
  });

  const status = cartStatus(cart, products, insertedAr, capAr);
  const busy = checkout.isPending || deposit.isPending || logout.isPending;
  const byId = new Map(products.map((p) => [p.id, p]));
  const leftoverAr = status.kind === 'EMPTY' ? 0 : Math.max(0, insertedAr - status.totalAr);

  const insert = (bill: number) => {
    setError(null);
    deposit.mutate({ bill, id: uuid() });
  };

  const message = (() => {
    switch (status.kind) {
      case 'EMPTY':
        return 'Choisissez au moins une boisson.';
      case 'OK':
        return `Prêt : ${formatAr(status.totalAr)} seront encaissés.`;
      case 'NEED_MONEY':
        return `Il manque ${formatAr(status.missingAr)} : insérez des billets.`;
      case 'OVER_CAP':
        return `Le total (${formatAr(status.totalAr)}) dépasse le montant maximal (${formatAr(capAr)}).`;
    }
  })();

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm lg:col-span-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">Achat sans compte</p>
          <p className="text-xs text-slate-600">Paiement en espèces — pas de wallet, pas de monnaie rendue.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <SessionCountdown
            remainingMs={timer.remainingMs}
            syncedAt={timer.syncedAt}
            onExpire={() => {
              void api.guest.logout().catch(() => undefined);
              leave(GUEST_EXPIRED_NOTICE);
            }}
          />
          <Button variant="secondary" onClick={() => logout.mutate()} disabled={logout.isPending || checkout.isPending}>
            Quitter
          </Button>
        </div>
      </div>

      {error !== null && (
        <div className="lg:col-span-3">
          <Alert>{error}</Alert>
          {lost !== null && (
            <Button
              variant="secondary"
              className="mt-2"
              onClick={() => {
                setError(null);
                deposit.mutate(lost);
              }}
            >
              Réessayer l&apos;insertion du billet de {formatAr(lost.bill)}
            </Button>
          )}
        </div>
      )}

      <Card title="Boissons" className="lg:col-span-2">
        {productsQ.isPending && <p className="text-slate-600">Chargement…</p>}
        {productsQ.isError && <Alert>{describeError(productsQ.error)}</Alert>}
        <ul className="grid gap-3 sm:grid-cols-2">
          {products.map((p) => {
            const qty = cart[p.id] ?? 0;
            const out = p.stock === 0;
            return (
              <li
                key={p.id}
                className={`flex flex-col gap-3 rounded-xl border p-4 transition-colors ${
                  out ? 'border-slate-200 bg-slate-50' : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/30'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-base font-bold ${
                      out ? 'bg-slate-200 text-slate-600' : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {p.name.trim().charAt(0).toUpperCase() || '•'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="truncate font-semibold text-slate-900">{p.name}</h3>
                      <span className="shrink-0 text-sm font-semibold text-slate-700">{formatAr(p.priceAr)}</span>
                    </div>
                    <p className={`text-xs ${out ? 'font-semibold text-red-800' : 'text-slate-600'}`}>
                      {out ? 'Épuisé' : `${p.stock} en stock`}
                    </p>
                  </div>
                </div>
                <div className="mt-auto flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      className="w-11 px-0"
                      aria-label={`Retirer une ${p.name}`}
                      disabled={busy || qty === 0}
                      onClick={() => setCart((c) => setQty(c, p, qty - 1))}
                    >
                      −
                    </Button>
                    <span
                      aria-label={`Quantité de ${p.name}`}
                      className={`flex h-11 min-w-11 items-center justify-center rounded-lg px-3 text-lg font-semibold ${
                        qty > 0 ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {qty}
                    </span>
                    <Button
                      variant="secondary"
                      className="w-11 px-0"
                      aria-label={`Ajouter une ${p.name}`}
                      disabled={busy || qty >= p.stock}
                      onClick={() => setCart((c) => setQty(c, p, qty + 1))}
                    >
                      +
                    </Button>
                  </div>
                  {qty > 0 && (
                    <span aria-hidden="true" className="text-sm font-semibold text-slate-700">
                      {formatAr(p.priceAr * qty)}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      <div className="flex flex-col gap-4">
        <Card title="Paiement en espèces">
          <div className="mb-4 rounded-xl bg-gradient-to-br from-emerald-700 to-teal-800 p-4 text-white shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-100">Montant inséré</p>
            <p className="text-3xl font-bold" aria-label="Montant inséré">
              {formatAr(insertedAr)}
            </p>
            <p className="mt-1 text-xs text-emerald-100">
              Pas de wallet : la machine ne rend pas la monnaie. Le reste de l&apos;argent inséré n&apos;est pas remboursé.
            </p>
          </div>
          <p className="mb-2 text-sm font-medium text-slate-800" id="guest-slot-label">
            Fente à billets
          </p>
          <div role="group" aria-labelledby="guest-slot-label" className="grid grid-cols-2 gap-2">
            {session.acceptedBills.map((bill) => {
              const fits = canInsert(insertedAr, bill, capAr);
              return (
                <Button
                  key={bill}
                  variant="secondary"
                  disabled={busy || !fits}
                  title={fits ? undefined : 'Le plafond de la machine serait dépassé'}
                  aria-label={`Insérer un billet de ${formatAr(bill)}`}
                  onClick={() => insert(bill)}
                >
                  {formatAr(bill)}
                </Button>
              );
            })}
          </div>
        </Card>

        <Card title="Ma commande">
          {status.kind === 'EMPTY' ? (
            <p className="mb-3 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">{message}</p>
          ) : (
            <>
              <ul className="mb-3 divide-y divide-slate-200 text-sm">
                {Object.entries(cart).map(([id, qty]) => (
                  <li key={id} className="flex justify-between py-1.5">
                    <span>
                      {byId.get(id)?.name} × {qty}
                    </span>
                    <span className="font-medium">{formatAr((byId.get(id)?.priceAr ?? 0) * qty)}</span>
                  </li>
                ))}
              </ul>
              <p className="mb-3 flex justify-between rounded-lg bg-slate-50 px-3 py-2 font-semibold text-slate-900">
                <span>Total</span>
                <span>{formatAr(status.totalAr)}</span>
              </p>
              {leftoverAr > 0 && (
                <p className="mb-3 flex justify-between rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  <span>Non rendu (pas de monnaie)</span>
                  <span className="font-semibold">{formatAr(leftoverAr)}</span>
                </p>
              )}
              <p className={`mb-3 text-sm ${status.kind === 'OK' ? 'text-emerald-800' : 'text-amber-900'}`}>{message}</p>
            </>
          )}
          <Button
            className="w-full"
            disabled={status.kind !== 'OK' || busy}
            aria-busy={checkout.isPending}
            onClick={() => {
              setError(null);
              checkout.mutate();
            }}
          >
            {checkout.isPending ? 'Distribution en cours…' : 'Valider la commande'}
          </Button>
          {checkout.isPending && (
            <p role="status" className="mt-2 text-sm">
              Votre commande est en cours de distribution, ne quittez pas la page.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
