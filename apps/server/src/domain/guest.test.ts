import { describe, expect, it } from 'vitest';
import { MONEY_CONFIG, TIMEOUT_CONFIG } from '@vending/shared';
import { validateGuestCheckout } from './cart';
import type { Product } from './cart';
import { IDLE, isExpired, transition } from './machine-state';
import type { MachineState } from './machine-state';
import { validateCashInsertion } from './money';

const cfg = TIMEOUT_CONFIG;
const T0 = 1_000_000;
const guest = (phase: 'SELECTING' | 'DISPENSING' = 'SELECTING', guestId = 'g1'): MachineState => ({
  kind: 'GUEST_ACTIVE',
  guestId,
  startedAt: T0,
  lastActivityAt: T0,
  phase,
});

describe('machine invité', () => {
  it('IDLE -> GUEST_ACTIVE en sélection, activité prolonge, sortie libère', () => {
    const login = transition(IDLE, { type: 'LOGIN_GUEST', guestId: 'g1' }, T0, cfg);
    expect(login).toEqual({ ok: true, state: guest() });
    const active = transition(login.state, { type: 'GUEST_ACTIVITY', guestId: 'g1' }, T0 + 5_000, cfg);
    expect(active).toEqual({ ok: true, state: { ...guest(), lastActivityAt: T0 + 5_000 } });
    const out = transition(active.state, { type: 'LOGOUT_GUEST', guestId: 'g1' }, T0 + 6_000, cfg);
    expect(out).toEqual({ ok: true, state: IDLE });
  });

  it('un invité occupe la machine : un client ou un autre invité est refusé', () => {
    expect(transition(guest(), { type: 'LOGIN_CLIENT', userId: 'u1' }, T0 + 1, cfg)).toMatchObject({ ok: false, error: 'MACHINE_BUSY' });
    expect(transition(guest(), { type: 'LOGIN_GUEST', guestId: 'g2' }, T0 + 1, cfg)).toMatchObject({ ok: false, error: 'MACHINE_BUSY' });
    expect(transition(guest(), { type: 'LOGOUT_GUEST', guestId: 'g2' }, T0 + 1, cfg)).toMatchObject({ ok: false, error: 'NOT_OWNER' });
    expect(transition(guest(), { type: 'GUEST_ACTIVITY', guestId: 'g2' }, T0 + 1, cfg)).toMatchObject({ ok: false, error: 'NOT_OWNER' });
  });

  it('distribution : seul END_DISPENSE termine ; sortie et fermeture forcée refusées', () => {
    const d = guest('DISPENSING');
    const at = T0 + 1;
    expect(transition(d, { type: 'END_DISPENSE' }, at, cfg)).toEqual({ ok: true, state: IDLE });
    expect(transition(d, { type: 'LOGOUT_GUEST', guestId: 'g1' }, at, cfg)).toMatchObject({ ok: false, error: 'DISPENSING_IN_PROGRESS' });
    expect(transition(d, { type: 'FORCE_CLOSE' }, at, cfg)).toMatchObject({ ok: false, error: 'DISPENSING_IN_PROGRESS' });
    expect(isExpired(d, T0 + 10 ** 9, cfg)).toBe(false);
  });

  it('expiration : la même activité est refusée et ramène la machine à IDLE', () => {
    const at = T0 + TIMEOUT_CONFIG.clientInactivityMs;
    expect(transition(guest(), { type: 'GUEST_ACTIVITY', guestId: 'g1' }, at, cfg)).toEqual({
      ok: false,
      error: 'SESSION_EXPIRED',
      state: IDLE,
    });
    expect(transition(guest(), { type: 'LOGOUT_GUEST', guestId: 'g1' }, at, cfg)).toEqual({ ok: true, state: IDLE });
  });

  it('la fermeture forcée admin libère une session invité en sélection', () => {
    expect(transition(guest(), { type: 'FORCE_CLOSE' }, T0 + 1, cfg)).toEqual({ ok: true, state: IDLE });
  });
});

describe('paiement en espèces (invité)', () => {
  it('valide les billets acceptés et refuse le dépassement du plafond', () => {
    expect(validateCashInsertion(0, 2_000, MONEY_CONFIG)).toEqual({ ok: true, value: 2_000 });
    expect(validateCashInsertion(1_000, 150, MONEY_CONFIG)).toEqual({ ok: false, error: 'NOT_MULTIPLE_OF_STEP' });
    expect(validateCashInsertion(1_000, 3_000, MONEY_CONFIG)).toEqual({ ok: false, error: 'BILL_NOT_ACCEPTED' });
    expect(validateCashInsertion(95_000, 10_000, MONEY_CONFIG)).toEqual({ ok: false, error: 'CASH_CAP_EXCEEDED' });
  });

  const products: Product[] = [{ id: 'cola', name: 'Cola', priceAr: 1_500, stock: 5, active: true }];

  it('panier invité : il faut avoir inséré au moins le total ; le surplus est accepté mais non remboursé', () => {
    const cart = [{ productId: 'cola', qty: 2 }];
    expect(validateGuestCheckout(cart, products, 2_000, MONEY_CONFIG)).toEqual({
      ok: false,
      error: { code: 'INSUFFICIENT_FUNDS', totalAr: 3_000, missingAr: 1_000 },
    });
    const exact = validateGuestCheckout(cart, products, 3_000, MONEY_CONFIG);
    expect(exact.ok && exact.value.totalAr).toBe(3_000);
    const over = validateGuestCheckout(cart, products, 5_000, MONEY_CONFIG);
    expect(over.ok && over.value.totalAr).toBe(3_000);
  });
});
