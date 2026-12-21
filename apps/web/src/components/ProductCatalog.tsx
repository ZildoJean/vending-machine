import { formatAr } from '@vending/shared';
import type { ProductDto } from '@vending/shared';
import { describeError } from '../i18n/fr';
import type { Cart } from '../lib/cart-model';
import { DrinkGlyph } from './DrinkGlyph';
import { Alert } from './ui';

const MINUS = (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden="true">
    <path strokeLinecap="round" d="M5 10h10" />
  </svg>
);
const PLUS = (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden="true">
    <path strokeLinecap="round" d="M10 5v10M5 10h10" />
  </svg>
);

export function ProductCatalog({
  products,
  cart,
  busy,
  isPending,
  error,
  onSetQty,
}: {
  products: readonly ProductDto[];
  cart: Cart;
  busy: boolean;
  isPending: boolean;
  error: unknown;
  onSetQty: (product: ProductDto, qty: number) => void;
}) {
  return (
    <section className="min-w-0">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--color-ink-muted)]">Catalogue</p>
          <h2 className="font-[family-name:var(--font-display)] text-[1.7rem] font-semibold tracking-tight text-[var(--color-navy)]">Boissons</h2>
        </div>
        <p className="rounded-full border border-[var(--color-line)] bg-white px-3 py-1 text-xs font-medium text-[var(--color-ink-muted)]">
          {products.length} choix
        </p>
      </div>
      {isPending && (
        <p role="status" className="flex items-center gap-2.5 py-8 text-sm text-[var(--color-ink-muted)]">
          <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--color-line)] border-t-[var(--color-navy)]" />
          Chargement du catalogue…
        </p>
      )}
      {Boolean(error) && <Alert>{describeError(error)}</Alert>}
      {!isPending && !error && products.length === 0 && (
        <p className="rounded-2xl border border-dashed border-[var(--color-line)] bg-white px-5 py-10 text-center text-sm text-[var(--color-ink-muted)]">
          Aucune boisson n&apos;est disponible pour le moment.
        </p>
      )}
      <ul className="grid gap-4 sm:grid-cols-2">
        {products.map((p) => {
          const qty = cart[p.id] ?? 0;
          const out = p.stock === 0;
          const selected = qty > 0;
          const low = !out && p.stock <= 2;
          return (
            <li
              key={p.id}
              className={`flex min-h-[250px] flex-col overflow-hidden rounded-[1.25rem] border bg-white transition-[border-color,box-shadow,transform] duration-150 ${
                out
                  ? 'border-[var(--color-line-soft)] opacity-75'
                  : selected
                    ? 'border-[var(--color-accent)] shadow-[0_0_0_1px_var(--color-accent),0_14px_28px_-24px_rgba(255,159,28,0.7)]'
                    : 'border-[var(--color-line)] hover:border-[#aeb7d6] hover:shadow-[0_10px_24px_-22px_rgba(30,42,94,0.35)]'
              }`}
            >
              <div className={`relative flex min-h-[118px] items-center justify-center border-b ${out ? 'border-[var(--color-line-soft)] bg-[#f3f4f8]' : 'border-[var(--color-line-soft)] bg-[var(--color-navy-soft)]'}`}>
                <DrinkGlyph name={p.name} out={out} large />
                {selected && (
                  <span className="absolute right-3 top-3 inline-flex min-w-7 items-center justify-center rounded-full bg-[var(--color-accent)] px-2 py-1 text-xs font-bold text-[var(--color-ink)]">
                    {qty}
                  </span>
                )}
              </div>

              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className={`text-[1.05rem] font-semibold leading-snug ${out ? 'text-[var(--color-ink-muted)]' : 'text-[var(--color-ink)]'}`}>{p.name}</h3>
                    <p className={`mt-1 font-[family-name:var(--font-display)] text-[1.7rem] font-semibold leading-none tracking-tight tabular-nums ${out ? 'text-[var(--color-ink-muted)]' : 'text-[var(--color-navy)]'}`}>
                      {formatAr(p.priceAr)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      out
                        ? 'bg-[var(--color-line-soft)] text-[var(--color-danger)]'
                        : low
                          ? 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]'
                          : 'bg-[var(--color-paper)] text-[var(--color-ink-muted)]'
                    }`}
                  >
                    {out ? 'Épuisé' : `${p.stock} en stock`}
                  </span>
                </div>

                <div className="mt-auto pt-4">
                  <div className="grid grid-cols-[3rem_1fr_3rem] items-center gap-2">
                    <button
                      type="button"
                      className="inline-flex h-11 w-12 items-center justify-center rounded-xl border border-[var(--color-line)] bg-white text-[var(--color-ink)] transition-colors hover:bg-[var(--color-paper)] disabled:cursor-not-allowed disabled:bg-[#f3f4f8] disabled:text-[var(--color-ink-muted)]/50"
                      aria-label={`Retirer une ${p.name}`}
                      disabled={busy || qty === 0}
                      onClick={() => onSetQty(p, qty - 1)}
                    >
                      {MINUS}
                    </button>
                    <div
                      aria-label={`Quantité de ${p.name}`}
                      className={`flex h-11 items-center justify-center rounded-xl border text-sm font-bold tabular-nums ${
                        selected
                          ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-ink)]'
                          : 'border-[var(--color-line-soft)] bg-[var(--color-paper)] text-[var(--color-ink-muted)]'
                      }`}
                    >
                      {qty}
                    </div>
                    <button
                      type="button"
                      className={`inline-flex h-11 w-12 items-center justify-center rounded-xl border transition-colors disabled:cursor-not-allowed ${
                        out
                          ? 'border-[var(--color-line-soft)] bg-[#f3f4f8] text-[var(--color-ink-muted)]/50'
                          : 'border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-ink)] hover:bg-[var(--color-accent-dark)] disabled:border-[var(--color-line-soft)] disabled:bg-[#f3f4f8] disabled:text-[var(--color-ink-muted)]/50'
                      }`}
                      aria-label={`Ajouter une ${p.name}`}
                      disabled={busy || out || qty >= p.stock}
                      onClick={() => onSetQty(p, qty + 1)}
                    >
                      {PLUS}
                    </button>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
