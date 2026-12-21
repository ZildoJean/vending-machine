import { formatAr } from '@vending/shared';
import type { ProductDto } from '@vending/shared';
import type { Cart } from '../lib/cart-model';

export function OrderItems({ cart, byId }: { cart: Cart; byId: ReadonlyMap<string, ProductDto> }) {
  return (
    <ul className="divide-y divide-[var(--color-line-soft)] text-sm">
      {Object.entries(cart).map(([id, qty]) => (
        <li key={id} className="flex items-baseline justify-between gap-4 py-2.5 first:pt-0">
          <span className="min-w-0 text-[var(--color-ink)]">
            {byId.get(id)?.name}
            <span className="ml-1.5 text-[var(--color-ink-muted)]">× {qty}</span>
          </span>
          <span className="shrink-0 font-medium tabular-nums text-[var(--color-ink)]">{formatAr((byId.get(id)?.priceAr ?? 0) * qty)}</span>
        </li>
      ))}
    </ul>
  );
}
