import { useMutation } from '@tanstack/react-query';
import type { GuestSessionDto } from '@vending/shared';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { MachineBanner } from '../components/MachineBanner';
import { Alert, Button, Card, Field, inputClass } from '../components/ui';
import { describeError } from '../i18n/fr';
import { useApi } from '../state/api-context';

export function LoginScreen({
  notice,
  onLoggedIn,
  onGuestStarted,
}: {
  notice: string | null;
  onLoggedIn: () => void;
  onGuestStarted?: (session: GuestSessionDto) => void;
}) {
  const api = useApi();
  const [login, setLogin] = useState('');
  const [secret, setSecret] = useState('');
  const m = useMutation({
    mutationFn: () => api.login(login.trim(), secret),
    onSuccess: () => {
      setSecret(''); // le secret ne reste jamais en mémoire de l'interface
      onLoggedIn();
    },
  });

  const guest = useMutation({
    mutationFn: () => api.guest.start(),
    onSuccess: (session) => onGuestStarted?.(session),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!m.isPending) m.mutate();
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4 pt-2 sm:pt-8">
      <MachineBanner />
      {notice !== null && <Alert kind="info">{notice}</Alert>}
      <Card title="Connexion" className="p-6 shadow-md">
        <p className="mb-5 text-sm text-slate-600">Accédez à votre wallet pour commander vos boissons.</p>
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          <Field id="login" label="Identifiant">
            <input
              id="login"
              className={inputClass}
              autoComplete="username"
              autoCapitalize="none"
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              required
            />
          </Field>
          <Field id="secret" label="PIN (6 chiffres) ou mot de passe">
            <input
              id="secret"
              className={inputClass}
              type="password"
              autoComplete="current-password"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              required
            />
          </Field>
          {m.isError && <Alert>{describeError(m.error)}</Alert>}
          <Button type="submit" className="mt-1 w-full" disabled={m.isPending || login.trim() === '' || secret === ''}>
            {m.isPending ? 'Connexion…' : 'Se connecter'}
          </Button>
        </form>
      </Card>
      {onGuestStarted !== undefined && (
        <Card className="p-6">
          <h2 className="mb-2 text-base font-semibold tracking-tight text-slate-900">Achat sans compte</h2>
          <p className="mb-4 text-sm text-slate-600">
            Payez en espèces, sans wallet. La machine ne rend pas la monnaie : le reste de l&apos;argent inséré n&apos;est pas remboursé.
          </p>
          {guest.isError && (
            <div className="mb-3">
              <Alert>{describeError(guest.error)}</Alert>
            </div>
          )}
          <Button variant="secondary" className="w-full" disabled={guest.isPending} onClick={() => guest.mutate()}>
            {guest.isPending ? 'Ouverture…' : 'Acheter sans me connecter'}
          </Button>
        </Card>
      )}
    </div>
  );
}
