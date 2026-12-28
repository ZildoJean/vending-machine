import { formatAr } from '@vending/shared';
import { canInsert } from '../lib/bills';

export function BillGrid({
  bills,
  currentAr,
  capAr,
  busy,
  onInsert,
  slotId,
  capErrorMessage,
}: {
  bills: readonly number[];
  currentAr: number;
  capAr: number;
  busy: boolean;
  onInsert: (bill: number) => void;
  slotId: string;
  capErrorMessage: string;
}) {
  return (
    <div className="border-t border-white/15 pt-4">
      <p id={slotId} className="mb-2.5 text-sm font-medium text-white">
        Insérer un billet
      </p>
      <div role="group" aria-labelledby={slotId} className="grid grid-cols-4 gap-2">
        {bills.map((bill) => {
          const fits = canInsert(currentAr, bill, capAr);
          return (
            <button
              key={bill}
              type="button"
              className="bill-button"
              disabled={busy || !fits}
              title={fits ? undefined : capErrorMessage}
              aria-label={`Insérer un billet de ${formatAr(bill)}`}
              onClick={() => onInsert(bill)}
            >
              {formatAr(bill)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
