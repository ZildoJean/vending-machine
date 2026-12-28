import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatAr } from '@vending/shared';
import type { GuestSessionDto, OrderOutcome, ProductDto } from '@vending/shared';
import { useMemo, useRef, useState } from 'react';
import { ApiError, NetworkError } from '../api/client';
import { BillGrid } from '../components/BillGrid';
import { OrderItems } from '../components/OrderItems';
import { ProductCatalog } from '../components/ProductCatalog';
import { SessionCountdown } from '../components/SessionCountdown';
import { Alert, Button } from '../components/ui';
import { GUEST_CANCEL_NOTICE, GUEST_EXPIRED_NOTICE, describeError } from '../i18n/fr';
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
  const [confirmQuit, setConfirmQuit] = useState(false);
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
  const totalAr = status.kind === 'EMPTY' ? 0 : status.totalAr;
  const missingAr = status.kind === 'NEED_MONEY' ? status.missingAr : 0;
  const leftoverAr = Math.max(0, insertedAr - totalAr);
  const itemCount = Object.values(cart).reduce((n, qty) => n + qty, 0);

  const insert = (bill: number) => {
    setError(null);
    deposit.mutate({ bill, id: uuid() });
  };

  const payDisabledReason =
    status.kind === 'EMPTY'
      ? 'Choisissez au moins une boisson.'
      : status.kind === 'NEED_MONEY'
        ? `Il manque ${formatAr(status.missingAr)}.`
        : status.kind === 'OVER_CAP'
          ? `Le total dépasse le maximum de ${formatAr(capAr)}.`
          : null;

  const onQuit = () => {
    if (insertedAr > 0) {
      setConfirmQuit(true);
      return;
    }
    logout.mutate();
  };

  return (
    <div className="min-h-screen bg-[var(--color-paper)]">
      <header className="sticky top-0 z-30 bg-[var(--color-navy)] text-white">
        <div className="mx-auto flex min-h-[72px] w-full max-w-[1380px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="min-w-0">
            <h1 className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <span className="truncate font-[family-name:var(--font-display)] text-[1.55rem] font-semibold leading-none tracking-tight text-white">
                Distributeur de boissons
              </span>
              <span className="truncate text-[0.95rem] font-medium text-white/72">
                Paiement en espèces
              </span>
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <SessionCountdown
              remainingMs={timer.remainingMs}
              syncedAt={timer.syncedAt}
              onExpire={() => {
                void api.guest.logout().catch(() => undefined);
                leave(GUEST_EXPIRED_NOTICE);
              }}
              tone="onDark"
            />
            <button
              type="button"
              onClick={onQuit}
              disabled={logout.isPending || checkout.isPending}
              className="inline-flex min-h-10 items-center justify-center rounded-xl border border-white/20 bg-white/8 px-4 text-sm font-semibold text-white transition-colors hover:bg-white/14 disabled:cursor-not-allowed disabled:opacity-55"
            >
              Quitter
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1380px] flex-col gap-4 px-4 py-4 sm:px-6">
        {confirmQuit && (
          <div className="rounded-xl border border-[var(--color-danger-line)] bg-[var(--color-danger-soft)] p-4">
            <p className="text-sm font-medium text-[var(--color-danger)]">
              Quitter l&apos;achat ? {formatAr(insertedAr)} déjà inséré(s) ne seront pas rendus : la machine ne rend pas la monnaie.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="danger" onClick={() => logout.mutate()} disabled={logout.isPending}>
                Quitter quand même
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setConfirmQuit(false)} disabled={logout.isPending}>
                Continuer l&apos;achat
              </Button>
            </div>
          </div>
        )}

        {error !== null && (
          <Alert kind="error" floating position="top" onClose={() => setError(null)}>
            <div className="flex flex-col gap-2">
              <span>{error}</span>
              {lost !== null && (
                <div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setError(null);
                      deposit.mutate(lost);
                    }}
                  >
                    Réessayer l&apos;insertion du billet de {formatAr(lost.bill)}
                  </Button>
                </div>
              )}
            </div>
          </Alert>
        )}

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(400px,0.82fr)] lg:items-start">
          <div className="order-2 min-w-0 lg:order-none">
            <ProductCatalog
              products={products}
              cart={cart}
              busy={busy}
              isPending={productsQ.isPending}
              error={productsQ.isError ? productsQ.error : null}
              onSetQty={(p, qty) => setCart((c) => setQty(c, p, qty))}
            />
          </div>

          <aside className="order-1 lg:order-none">
            <div id="commande" className="overflow-hidden rounded-[1.25rem] border border-[var(--color-line)] bg-white shadow-[0_10px_30px_-24px_rgba(23,27,46,0.35)]">
              <div className="bg-[var(--color-navy)] px-5 py-4 text-white">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-white/75">Montant inséré</p>
                    <p className="mt-1.5 font-[family-name:var(--font-display)] text-[2.7rem] font-semibold leading-none tracking-tight text-white" aria-label="Montant inséré">
                      {formatAr(insertedAr)}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-white/85">
                    Max {formatAr(capAr)}
                  </span>
                </div>

                <div className="mt-3">
                  <BillGrid
                    bills={session.acceptedBills}
                    currentAr={insertedAr}
                    capAr={capAr}
                    busy={busy}
                    onInsert={insert}
                    slotId="guest-slot-label"
                    capErrorMessage="Le plafond de la machine serait dépassé"
                  />
                  <p className="mt-3 text-xs leading-relaxed text-white/72">La machine ne rend pas la monnaie.</p>
                </div>
              </div>

              <div className="px-5 py-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-[0.9375rem] font-semibold tracking-tight text-[var(--color-ink)]">Votre commande</h2>
                  <span className="text-xs font-medium text-[var(--color-ink-muted)]">
                    {itemCount > 0 ? `${itemCount} article${itemCount > 1 ? 's' : ''}` : 'Aucun article'}
                  </span>
                </div>

                <div className="mt-3 min-h-[88px]">
                  {status.kind !== 'EMPTY' ? (
                    <OrderItems cart={cart} byId={byId} />
                  ) : (
                    <p className="py-2 text-sm text-[var(--color-ink-muted)]">Votre sélection s’affichera ici.</p>
                  )}
                </div>

                <dl className="mt-3 space-y-2 border-t border-[var(--color-line)] pt-3 text-sm">
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="text-[var(--color-ink-muted)]">Total</dt>
                    <dd className="font-[family-name:var(--font-display)] text-[1.6rem] font-semibold leading-none tracking-tight tabular-nums text-[var(--color-ink)]">
                      {formatAr(totalAr)}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="text-[var(--color-ink-muted)]">Inséré</dt>
                    <dd className="font-semibold tabular-nums text-[var(--color-ink)]">{formatAr(insertedAr)}</dd>
                  </div>
                  {status.kind === 'NEED_MONEY' && (
                    <div className="flex items-baseline justify-between gap-4 rounded-lg bg-[var(--color-danger-soft)] px-3 py-2">
                      <dt className="font-medium text-[var(--color-danger)]">Il manque</dt>
                      <dd className="font-semibold tabular-nums text-[var(--color-danger)]">{formatAr(missingAr)}</dd>
                    </div>
                  )}
                  {status.kind !== 'NEED_MONEY' && status.kind !== 'EMPTY' && leftoverAr > 0 && (
                    <div className="flex items-baseline justify-between gap-4 rounded-lg bg-[var(--color-accent-soft)] px-3 py-2">
                      <dt className="font-medium text-[var(--color-ink)]">Non rendu</dt>
                      <dd className="font-semibold tabular-nums text-[var(--color-ink)]">{formatAr(leftoverAr)}</dd>
                    </div>
                  )}
                  {status.kind === 'OK' && leftoverAr === 0 && (
                    <div className="flex items-baseline justify-between gap-4 rounded-lg bg-[var(--color-success-soft)] px-3 py-2">
                      <dt className="font-medium text-[var(--color-success)]">Compte exact</dt>
                      <dd className="font-semibold tabular-nums text-[var(--color-success)]">{formatAr(0)}</dd>
                    </div>
                  )}
                </dl>

                <Button
                  className="mt-4 min-h-12 w-full text-[0.95rem]"
                  disabled={status.kind !== 'OK' || busy}
                  aria-busy={checkout.isPending}
                  onClick={() => {
                    setError(null);
                    checkout.mutate();
                  }}
                >
                  {checkout.isPending ? 'Distribution en cours…' : 'Payer'}
                </Button>
                {payDisabledReason && status.kind !== 'OK' && status.kind !== 'EMPTY' && (
                  <p className="mt-2 text-center text-xs leading-relaxed text-[var(--color-ink-muted)]">{payDisabledReason}</p>
                )}
                {checkout.isPending && (
                  <p role="status" className="mt-2 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                    Votre commande est en cours de distribution, ne quittez pas la page.
                  </p>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
