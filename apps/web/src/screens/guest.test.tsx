import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ProductDto } from '@vending/shared';
import { describe, expect, it, vi } from 'vitest';
import { ApiError, NetworkError } from '../api/client';
import { GUEST_CANCEL_NOTICE, GUEST_EXPIRED_NOTICE } from '../i18n/fr';
import { COLA, createFakeApi } from '../test/fake-api';
import { renderWithApi } from '../test/render';
import { GuestScreen } from './GuestScreen';
import { LoginScreen } from './LoginScreen';
import { ResultScreen } from './ResultScreen';

const nb = (text: string): RegExp => new RegExp(text.replace(/ /g, '\\s'));
const SESSION = { remainingMs: 120_000, insertedAr: 0, acceptedBills: [100, 500, 1_000, 2_000, 5_000], cashCapAr: 100_000 };
const add = async (user: ReturnType<typeof userEvent.setup>, name: string, k = 1) => {
  for (let i = 0; i < k; i++) await user.click(await screen.findByRole('button', { name: new RegExp(`Ajouter une ${name}`) }));
};

describe('LoginScreen : achat sans compte', () => {
  it('le bouton ouvre une session invité sans identifiant', async () => {
    const f = createFakeApi();
    const onGuestStarted = vi.fn();
    const user = userEvent.setup();
    renderWithApi(<LoginScreen notice={null} onLoggedIn={() => undefined} onGuestStarted={onGuestStarted} />, f.api);
    await user.click(screen.getByRole('button', { name: 'Acheter sans me connecter' }));
    await waitFor(() => expect(onGuestStarted).toHaveBeenCalledTimes(1));
    expect(f.mocks.guest.start).toHaveBeenCalledTimes(1);
    expect(onGuestStarted.mock.calls[0]?.[0]).toMatchObject({ insertedAr: 0, remainingMs: 120_000 });
  });

  it('sans wallet : refuse la machine occupée avec un message clair', async () => {
    const f = createFakeApi();
    f.mocks.guest.start.mockRejectedValueOnce(new ApiError(409, 'MACHINE_BUSY', 'x'));
    const user = userEvent.setup();
    renderWithApi(<LoginScreen notice={null} onLoggedIn={() => undefined} onGuestStarted={() => undefined} />, f.api);
    await user.click(screen.getByRole('button', { name: 'Acheter sans me connecter' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('La machine est utilisée par un autre client');
  });
});

describe('GuestScreen : paiement en espèces sans rendu', () => {
  const mount = (initial: { inserted?: number; products?: ProductDto[] } = {}) => {
    const f = createFakeApi(initial);
    const onFinished = vi.fn();
    const onExit = vi.fn();
    const session = { ...SESSION, insertedAr: initial.inserted ?? 0 };
    const utils = renderWithApi(<GuestScreen session={session} syncedAt={Date.now()} onFinished={onFinished} onExit={onExit} />, f.api);
    return { ...f, onFinished, onExit, user: userEvent.setup(), ...utils };
  };

  it("il manque de l'argent, puis l'excédent n'est pas rendu et la validation aboutit", async () => {
    const { user, mocks, onFinished } = mount();
    await add(user, 'Cola', 2);
    expect(await screen.findByText(nb('Il manque 3 000 Ar : insérez des billets'))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Payer' })).toBeDisabled();

    await user.click(await screen.findByRole('button', { name: nb('Insérer un billet de 5 000 Ar') }));
    expect(await screen.findByLabelText('Montant inséré')).toHaveTextContent(nb('5 000 Ar'));
    expect(screen.getAllByText(/Non rendu/).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: 'Payer' }));
    await waitFor(() => expect(onFinished).toHaveBeenCalledTimes(1));
    const r = onFinished.mock.calls[0]?.[0];
    expect(r.outcome).toMatchObject({
      status: 'DISPENSED',
      totalAr: 3_000,
      cashInsertedAr: 5_000,
      cashKeptAr: 5_000,
      balanceAr: 0,
    });
    expect(mocks.guest.order).toHaveBeenCalledTimes(1);
    expect(mocks.guest.logout).toHaveBeenCalled(); // le cookie invité est oublié après la commande
  });

  it("quitter avec de l'argent inséré demande confirmation puis explique que rien n'est rendu", async () => {
    const { user, mocks, onExit } = mount({ inserted: 2_000 });
    await user.click(await screen.findByRole('button', { name: 'Quitter' }));
    expect(await screen.findByText(/2\s000\sAr déjà inséré\(s\) ne seront pas rendus/)).toBeInTheDocument();
    expect(mocks.guest.logout).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Quitter quand même' }));
    await waitFor(() => expect(onExit).toHaveBeenCalledWith(GUEST_CANCEL_NOTICE));
    expect(mocks.guest.logout).toHaveBeenCalledTimes(1);
  });

  it('session expirée côté serveur : sortie avec le message dédié', async () => {
    const f = createFakeApi();
    const onExit = vi.fn();
    f.mocks.guest.deposit.mockRejectedValueOnce(new ApiError(401, 'SESSION_EXPIRED', 'x'));
    const user = userEvent.setup();
    renderWithApi(<GuestScreen session={SESSION} syncedAt={Date.now()} onFinished={() => undefined} onExit={onExit} />, f.api);
    await user.click(await screen.findByRole('button', { name: nb('Insérer un billet de 1 000 Ar') }));
    await waitFor(() => expect(onExit).toHaveBeenCalledWith(GUEST_EXPIRED_NOTICE));
  });

  it('réponse perdue à la validation : même clé d\u2019idempotence au nouvel essai', async () => {
    const f = createFakeApi({ inserted: 5_000 });
    f.mocks.guest.order.mockRejectedValueOnce(new NetworkError());
    const user = userEvent.setup();
    renderWithApi(
      <GuestScreen
        session={{ ...SESSION, insertedAr: 5_000 }}
        syncedAt={Date.now()}
        onFinished={() => undefined}
        onExit={() => undefined}
      />,
      f.api,
    );
    await add(user, 'Cola');
    await user.click(await screen.findByRole('button', { name: 'Payer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de joindre la machine');
    f.mocks.guest.order.mockRejectedValueOnce(new ApiError(422, 'INSUFFICIENT_STOCK', 'x'));
    await user.click(screen.getByRole('button', { name: 'Payer' }));
    await waitFor(() => expect(f.mocks.guest.order).toHaveBeenCalledTimes(2));
    expect(f.mocks.guest.order.mock.calls[0]?.[1]).toBe(f.mocks.guest.order.mock.calls[1]?.[1]);
  });

  it('affiche un produit épuisé sans permettre de l\u2019ajouter', async () => {
    mount({ products: [COLA, { id: 'p-vide', name: 'Jus', priceAr: 700, stock: 0 }] });
    expect(await screen.findByText('Épuisé')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ajouter une Jus/ })).toBeDisabled();
  });
});

describe('ResultScreen : résultat invité en espèces', () => {
  const lines = [{ name: 'Cola', priceAr: 1_500, qty: 2, deliveredQty: 1 }];

  it('montre le montant inséré et le non-rendu, sans solde de wallet', () => {
    renderWithApi(
      <ResultScreen
        result={{
          outcome: {
            orderId: 'g1',
            status: 'PARTIALLY_DISPENSED',
            totalAr: 3_000,
            refundedAr: 0,
            balanceAr: 0,
            cashInsertedAr: 5_000,
            cashKeptAr: 5_000,
            replayed: false,
            items: [],
          },
          lines,
        }}
        onDone={() => undefined}
      />,
      createFakeApi().api,
    );
    expect(screen.getByText('Montant inséré')).toBeInTheDocument();
    expect(screen.getByText('Non rendu (pas de monnaie)')).toBeInTheDocument();
    expect(screen.getAllByText(/5\s000\sAr/).length).toBe(2);
    expect(screen.getByText(/Aucun remboursement : l'argent en espèces n'est pas rendu/)).toBeInTheDocument();
    expect(screen.queryByText('Solde du wallet')).not.toBeInTheDocument();
    expect(screen.queryByText(/remboursés dans votre wallet/)).not.toBeInTheDocument();
  });
});
