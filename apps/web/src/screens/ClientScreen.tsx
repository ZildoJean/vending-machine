import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatAr } from '@vending/shared';
import type { MeResponse, OrderOutcome, ProductDto } from '@vending/shared';
import { useMemo, useRef, useState } from 'react';
import { NetworkError } from '../api/client';
import { BillGrid } from '../components/BillGrid';
import { MobileCheckoutBar } from '../components/MobileCheckoutBar';
import { OrderItems } from '../components/OrderItems';
import { ProductCatalog } from '../components/ProductCatalog';
import { SessionCountdown } from '../components/SessionCountdown';
import { Alert, Button } from '../components/ui';
import { describeError } from '../i18n/fr';
import { cartLines, cartStatus, prune, setQty } from '../lib/cart-model';
import type { Cart } from '../lib/cart-model';
import { IdempotencyKeys } from '../lib/idempotency';
import { uuid } from '../lib/uuid';
import { useApi } from '../state/api-context';
import type { FinalResult } from './result-types';

interface Props {
  me: MeResponse;
  /** Instant (ms) où `me.remainingMs` a été mesuré par le serveur. */
  syncedAt: number;
  onFinished: (r: FinalResult) => void;
  onLoggedOut: () => void;
  /** La réponse d'une validation a été perdue : le résultat est INCERTAIN (la commande a pu être traitée). */
  onOrderUncertain: () => void;
}

export function ClientScreen({ me, syncedAt, onFinished, onLoggedOut, onOrderUncertain }: Props) {
  const api = useApi();
  const qc = useQueryClient();
  const productsQ = useQuery({ queryKey: ['products'], queryFn: api.products });
  const walletQ = useQuery({ queryKey: ['wallet'], queryFn: api.wallet });
  const lastQ = useQuery({ queryKey: ['last-order'], queryFn: api.lastOrder });

  const products: readonly ProductDto[] = useMemo(() => productsQ.data?.products ?? [], [productsQ.data]);
  const balanceAr = walletQ.data?.balanceAr ?? 0;
  const capAr = walletQ.data?.walletCapAr ?? 0;

  const [rawCart, setRawCart] = useState<Cart>({});
  const [error, setError] = useState<string | null>(null);
  const [lost, setLost] = useState<{ bill: number; id: string } | null>(null);
  const keys = useRef(new IdempotencyKeys());

  // Le panier AFFICHÉ et envoyé est dérivé : jamais au-delà du stock courant (qui peut baisser entre deux affichages).
  const cart = useMemo(() => prune(rawCart, products), [rawCart, products]);
  const setCart = (f: (c: Cart) => Cart) => setRawCart((c) => f(prune(c, products)));

  const refreshAll = () => {
    void qc.invalidateQueries({ queryKey: ['products'] });
    void qc.invalidateQueries({ queryKey: ['wallet'] });
    void qc.invalidateQueries({ queryKey: ['me'] });
  };

  const deposit = useMutation({
    mutationFn: (v: { bill: number; id: string }) => api.deposit({ bill: v.bill, insertionId: v.id }),
    onSuccess: () => {
      setLost(null);
      refreshAll();
    },
    onError: (e, v) => {
      // réponse perdue : l'effet est INCERTAIN, on garde le même identifiant pour pouvoir réessayer sans double crédit
      setLost(e instanceof NetworkError ? v : null);
      setError(describeError(e));
    },
  });

  const checkout = useMutation({
    mutationFn: () => api.order(cartLines(cart), keys.current.keyFor(cart)),
    onSuccess: (outcome: OrderOutcome) => {
      const byId = new Map(products.map((p) => [p.id, p]));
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
      setError(describeError(e));
      if (e instanceof NetworkError)
        onOrderUncertain(); // on ne rafraîchit pas à l'aveugle : la session a pu se fermer
      else refreshAll(); // refus du serveur : stock ou solde ont peut-être changé
    },
  });

  const logout = useMutation({
    mutationFn: () => api.logout(),
    onSuccess: onLoggedOut,
    onError: (e) => setError(describeError(e)),
  });

  const status = cartStatus(cart, products, balanceAr, capAr);
  const busy = checkout.isPending || deposit.isPending || logout.isPending;
  const byId = new Map(products.map((p) => [p.id, p]));
  const itemCount = Object.values(cart).reduce((n, qty) => n + qty, 0);

  const insert = (bill: number) => {
    setError(null);
    deposit.mutate({ bill, id: uuid() });
  };

  const message = (() => {
    switch (status.kind) {
      case 'EMPTY':
        return 'Choisissez au moins une boisson.';
      case 'OK':
        return `Prêt : ${formatAr(status.totalAr)} seront débités de votre wallet.`;
      case 'NEED_MONEY':
        return `Il manque ${formatAr(status.missingAr)} : insérez des billets.`;
      case 'OVER_CAP':
        return `Le total (${formatAr(status.totalAr)}) dépasse le plafond du wallet (${formatAr(capAr)}) : retirez des boissons.`;
    }
  })();

  return (
    <>
      <div className={`grid gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:items-start ${itemCount > 0 ? 'pb-24 lg:pb-0' : ''}`}>
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-line)] pb-5 lg:col-span-2">
          <div className="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--color-navy-soft)] font-[family-name:var(--font-display)] text-xl font-semibold text-[var(--color-navy)]"
            >
              {me.login.slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="text-sm text-[var(--color-ink-muted)]">Connecté :</p>
              <p className="truncate font-[family-name:var(--font-display)] text-[1.8rem] font-semibold leading-tight tracking-tight text-[var(--color-ink)] sm:text-[2.2rem]">
                {me.login}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <SessionCountdown
              remainingMs={me.remainingMs}
              syncedAt={syncedAt}
              onExpire={() => void qc.invalidateQueries({ queryKey: ['me'] })}
            />
            <Button variant="secondary" onClick={() => logout.mutate()} disabled={logout.isPending}>
              Me déconnecter
            </Button>
          </div>
        </div>

        {error !== null && (
          <div className="lg:col-span-2">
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
          </div>
        )}

        <ProductCatalog
          products={products}
          cart={cart}
          busy={busy}
          isPending={productsQ.isPending}
          error={productsQ.isError ? productsQ.error : null}
          onSetQty={(p, qty) => setCart((c) => setQty(c, p, qty))}
        />

        <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
          <div className="money-card rounded-2xl p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-[#d9dff2]">Solde du wallet</p>
                <p
                  className="mt-1.5 font-[family-name:var(--font-display)] text-[2.35rem] font-semibold leading-none tracking-tight text-white"
                  aria-label="Solde du wallet"
                >
                  {formatAr(balanceAr)}
                </p>
              </div>
              <span className="shrink-0 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-[#e7eaf6]">
                Plafond {formatAr(capAr)}
              </span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-[#d9dff2]">
              Le monnayeur ne rend pas la monnaie. Le solde non dépensé reste dans votre wallet.
            </p>
            <BillGrid
              bills={walletQ.data?.acceptedBills ?? []}
              currentAr={balanceAr}
              capAr={capAr}
              busy={busy}
              onInsert={insert}
              slotId="slot-label"
              capErrorMessage="Le plafond du wallet serait dépassé"
            />
          </div>

          <div id="commande" className="scroll-mt-24 rounded-2xl border border-[var(--color-line)] bg-white p-5">
            <h2 className="text-[0.9375rem] font-semibold tracking-tight text-[var(--color-ink)]">Votre commande</h2>
            <div className="mt-4">
              {status.kind === 'EMPTY' ? (
                <div className="rounded-xl border border-dashed border-[var(--color-line)] bg-[var(--color-paper)]/70 px-4 py-6 text-center">
                  <p className="text-sm text-[var(--color-ink-muted)]">{message}</p>
                </div>
              ) : (
                <>
                  <OrderItems cart={cart} byId={byId} />
                  <div className="mt-3 flex items-baseline justify-between gap-4 border-t border-[var(--color-line)] pt-3">
                    <span className="text-sm font-medium text-[var(--color-ink)]">Total</span>
                    <span className="font-[family-name:var(--font-display)] text-[1.6rem] font-semibold leading-none tracking-tight text-[var(--color-ink)]">
                      {formatAr(status.totalAr)}
                    </span>
                  </div>
                  <p
                    className={`mt-3 rounded-xl px-3 py-2.5 text-sm leading-relaxed ${
                      status.kind === 'OK'
                        ? 'bg-[var(--color-navy-soft)] text-[var(--color-navy)]'
                        : 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]'
                    }`}
                  >
                    {message}
                  </p>
                </>
              )}
              <Button
                className="mt-4 w-full"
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
                <p role="status" className="mt-3 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                  Votre commande est en cours de distribution, ne quittez pas la page.
                </p>
              )}
            </div>
          </div>

          <details className="group rounded-2xl border border-[var(--color-line)] bg-white px-5 py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-[var(--color-ink-muted)] transition-colors hover:text-[var(--color-ink)] [&::-webkit-details-marker]:hidden">
              Ma dernière commande
              <svg
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-4 w-4 transition-transform group-open:rotate-180"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="m5 8 5 5 5-5" />
              </svg>
            </summary>
            {lastQ.data ? (
              <p className="mt-3 text-sm leading-relaxed text-[var(--color-ink)]">
                {lastQ.data.status === 'DISPENSED'
                  ? 'Servie'
                  : lastQ.data.status === 'PARTIALLY_DISPENSED'
                    ? 'Partiellement servie'
                    : lastQ.data.status === 'FAILED'
                      ? 'Non servie'
                      : 'En cours'}
                {' — '}
                {formatAr(lastQ.data.totalAr)}, remboursé {formatAr(lastQ.data.refundedAr)}.
              </p>
            ) : (
              <p className="mt-3 text-sm text-[var(--color-ink-muted)]">Aucune commande pour l&apos;instant.</p>
            )}
          </details>
        </aside>
      </div>
      <MobileCheckoutBar itemCount={itemCount} totalAr={status.kind === 'EMPTY' ? 0 : status.totalAr} />
    </>
  );
}
