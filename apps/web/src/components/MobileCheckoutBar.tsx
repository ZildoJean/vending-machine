import { formatAr } from '@vending/shared';

export function MobileCheckoutBar({ itemCount, totalAr }: { itemCount: number; totalAr: number }) {
  if (itemCount === 0) return null;
  const countLabel = itemCount === 1 ? '1 article' : `${itemCount} articles`;
  return (
    <div className="mobile-checkout-bar fixed inset-x-0 bottom-0 z-40 border-t border-[var(--color-line)] bg-white px-4 pt-3 shadow-[0_-10px_24px_-18px_rgba(19,36,32,0.25)] lg:hidden">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--color-ink-muted)]">{countLabel}</p>
          <p className="font-[family-name:var(--font-display)] text-[1.25rem] font-semibold leading-tight tracking-tight text-[var(--color-ink)]">
            {formatAr(totalAr)}
          </p>
        </div>
        <a
          href="#commande"
          aria-label={`Voir la commande, ${countLabel}, total ${formatAr(totalAr)}`}
          className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--color-navy)] px-4 text-sm font-semibold text-white shadow-[0_10px_24px_-16px_rgba(15,68,56,0.9)] transition-colors hover:bg-[var(--color-navy-dark)]"
        >
          Voir la commande
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M10 4v11m0 0-4-4m4 4 4-4" />
          </svg>
        </a>
      </div>
    </div>
  );
}
