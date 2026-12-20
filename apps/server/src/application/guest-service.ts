import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { err, ok } from '@vending/shared';
import type {
  CashInsertionError,
  GuestDepositResult,
  GuestSessionDto,
  MachineError,
  MoneyConfig,
  Result,
  TimeoutConfig,
} from '@vending/shared';
import type { Clock } from '../domain/clock';
import { statesEqual, transition } from '../domain/machine-state';
import { validateCashInsertion } from '../domain/money';
import type { BillAcceptor, UnitOfWork } from './ports';

export interface GuestPrincipal {
  readonly guestId: string;
}

export type GuestDepositFailure =
  | { readonly kind: 'MACHINE'; readonly error: MachineError }
  | { readonly kind: 'REJECTED'; readonly reason: string }
  | { readonly kind: 'DEPOSIT'; readonly error: CashInsertionError }
  | { readonly kind: 'INSERTION_ID_REUSED' };

export interface GuestStartOutcome {
  readonly token: string;
  readonly session: GuestSessionDto;
}

const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

export class GuestService {
  constructor(
    private readonly d: {
      readonly uow: UnitOfWork;
      readonly clock: Clock;
      readonly acceptor: BillAcceptor;
      readonly money: MoneyConfig;
      readonly timeouts: TimeoutConfig;
    },
  ) {}

  /** Ouvre une session invité si la machine est libre (aucun compte, aucun wallet). */
  start(): Promise<Result<GuestStartOutcome, { readonly kind: 'MACHINE'; readonly error: MachineError }>> {
    const { uow, clock, money, timeouts } = this.d;
    return uow.run(async (tx) => {
      const state = await tx.machine.loadForUpdate();
      const now = clock.now();
      const guestId = randomUUID();
      const r = transition(state, { type: 'LOGIN_GUEST', guestId }, now, timeouts);
      if (!r.ok) {
        if (!statesEqual(state, r.state)) await tx.machine.save(r.state);
        return err({ kind: 'MACHINE' as const, error: r.error });
      }
      const token = randomBytes(32).toString('base64url');
      await tx.guest.createSession({ guestId, tokenHash: hashToken(token), now });
      await tx.machine.save(r.state);
      const session: GuestSessionDto = {
        remainingMs: timeouts.clientInactivityMs,
        insertedAr: 0,
        acceptedBills: money.acceptedBills,
        cashCapAr: money.walletCap,
      };
      return ok({ token, session });
    });
  }

  authenticate(token: string): Promise<GuestPrincipal | null> {
    if (token.length < 20 || token.length > 200) return Promise.resolve(null);
    return this.d.uow.run(async (tx): Promise<GuestPrincipal | null> => {
      const s = await tx.guest.findByHash(hashToken(token));
      return s === null ? null : { guestId: s.guestId };
    });
  }

  /**
   * UN billet par appel, en espèces. `insertionId` identifie l'insertion physique : la rejouer
   * ne compte pas deux fois. Autorisé seulement en SELECTING ; compte comme une activité.
   */
  deposit(guestId: string, bill: unknown, insertionId: string): Promise<Result<GuestDepositResult, GuestDepositFailure>> {
    const { uow, clock, acceptor, money, timeouts } = this.d;
    return uow.run(async (tx): Promise<Result<GuestDepositResult, GuestDepositFailure>> => {
      const state = await tx.machine.loadForUpdate();
      const now = clock.now();
      const touched = transition(state, { type: 'GUEST_ACTIVITY', guestId }, now, timeouts);
      if (!touched.ok) {
        if (!statesEqual(state, touched.state)) await tx.machine.save(touched.state);
        return err({ kind: 'MACHINE', error: touched.error });
      }

      const existing = await tx.guest.findInsertion(insertionId);
      if (existing !== null || (await tx.wallet.findDeposit(insertionId)) !== null) {
        if (existing === null || existing.guestId !== guestId || existing.amountAr !== bill) {
          return err({ kind: 'INSERTION_ID_REUSED' });
        }
        if (!statesEqual(state, touched.state)) await tx.machine.save(touched.state);
        return ok({ insertedAr: await tx.guest.insertedTotal(guestId), replayed: true, remainingMs: timeouts.clientInactivityMs });
      }

      const insertedAr = await tx.guest.insertedTotal(guestId);
      const inspected = typeof bill === 'number' ? acceptor.inspect(bill) : { accepted: false as const, reason: 'NOT_A_NUMBER' };
      if (!inspected.accepted) return err({ kind: 'REJECTED', reason: inspected.reason });

      const next = validateCashInsertion(insertedAr, bill, money);
      if (!next.ok) {
        if (!statesEqual(state, touched.state)) await tx.machine.save(touched.state);
        return err({ kind: 'DEPOSIT', error: next.error });
      }
      await tx.guest.appendInsertion(guestId, inspected.amountAr, insertionId, now);
      if (!statesEqual(state, touched.state)) await tx.machine.save(touched.state);
      return ok({ insertedAr: next.value, replayed: false, remainingMs: timeouts.clientInactivityMs });
    });
  }

  /**
   * Libère la machine si la session est encore en sélection. Après une commande déjà terminée
   * (machine IDLE), l'appel réussit quand même : il ne sert qu'à oublier le cookie.
   */
  logout(guestId: string): Promise<Result<void, { readonly kind: 'MACHINE'; readonly error: MachineError }>> {
    const { uow, clock, timeouts } = this.d;
    return uow.run(async (tx) => {
      const state = await tx.machine.loadForUpdate();
      const r = transition(state, { type: 'LOGOUT_GUEST', guestId }, clock.now(), timeouts);
      if (!statesEqual(state, r.state)) await tx.machine.save(r.state);
      if (!r.ok && r.error === 'DISPENSING_IN_PROGRESS') return err({ kind: 'MACHINE' as const, error: r.error });
      if (!r.ok && r.error === 'NOT_OWNER') return err({ kind: 'MACHINE' as const, error: r.error });
      return ok(undefined);
    });
  }

  /** Purge les sessions invitées inactives et jamais utilisées (pas de commande, pas d'insertion). */
  purgeStale(maxAgeMs: number): Promise<number> {
    return this.d.uow.run((tx) => tx.guest.purgeStale(this.d.clock.now(), maxAgeMs));
  }
}
