import type { MachineStateStore, TxContext, UnitOfWork } from '../application/ports';

/** Dépôt dont toute utilisation échoue : un test de la machine ne doit pas toucher aux commandes. */
function unused<T extends object>(name: string): T {
  return new Proxy(
    {},
    {
      get: () => () => {
        throw new Error(`${name} non disponible dans FakeUnitOfWork`);
      },
    },
  ) as T;
}
import { IDLE } from '../domain/machine-state';
import type { MachineState } from '../domain/machine-state';

/** UoW en mémoire qui journalise l'ordre des appels (pas d'isolation : sert à tester l'orchestration). */
export class FakeUnitOfWork implements UnitOfWork {
  state: MachineState = IDLE;
  readonly log: string[] = [];

  async run<T>(work: (tx: TxContext) => Promise<T>): Promise<T> {
    const snapshot = this.state;
    const store: MachineStateStore = {
      load: async () => {
        this.log.push('load');
        return this.state;
      },
      loadForUpdate: async () => {
        this.log.push('loadForUpdate');
        return this.state;
      },
      save: async (s) => {
        this.log.push(`save:${s.kind}`);
        this.state = s;
      },
    };
    try {
      return await work({
        machine: store,
        orders: unused('orders'),
        catalog: unused('catalog'),
        wallet: unused('wallet'),
        guest: unused('guest'),
        users: unused('users'),
        sessions: unused('sessions'),
        products: unused('products'),
        audit: unused('audit'),
      });
    } catch (e) {
      this.state = snapshot; // rollback
      this.log.push('rollback');
      throw e;
    }
  }
}
