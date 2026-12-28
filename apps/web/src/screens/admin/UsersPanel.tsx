import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { validateClientPin } from '@vending/shared';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Alert, Button, Card, Field, inputClass } from '../../components/ui';
import { describeError } from '../../i18n/fr';
import { useApi } from '../../state/api-context';

const PIN_HINT = {
  OK: 'Format : 6 chiffres, sans suite ni répétition.',
  BAD_FORMAT: 'Le PIN doit comporter exactement 6 chiffres.',
  WEAK: 'PIN trop simple (suite ou répétition).',
} as const;

export function UsersPanel() {
  const api = useApi();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin-users'], queryFn: api.admin.users });
  const [login, setLogin] = useState('');
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const refresh = () => void qc.invalidateQueries({ queryKey: ['admin-users'] });

  const create = useMutation({
    mutationFn: () => api.admin.createUser(login.trim(), pin),
    onSuccess: (u) => {
      setMsg({ kind: 'success', text: `Compte « ${u.login} » créé.` });
      setLogin('');
      setPin('');
      refresh();
    },
    onError: (e) => setMsg({ kind: 'error', text: describeError(e) }),
  });
  const pinState = pin === '' ? 'OK' : validateClientPin(pin);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setMsg(null);
    create.mutate();
  };

  return (
    <div className="flex flex-col gap-4">
      {msg !== null && <Alert kind={msg.kind}>{msg.text}</Alert>}
      <Card title="Nouveau compte client" description="Créez un accès client avec un PIN personnel à 6 chiffres.">
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-start" noValidate>
          <Field id="nu-login" label="Identifiant" hint="3 à 32 caractères : lettres, chiffres, _ . -">
            <input
              id="nu-login"
              className={inputClass}
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              autoCapitalize="none"
              autoComplete="off"
            />
          </Field>
          <Field id="nu-pin" label="PIN (6 chiffres)" hint={PIN_HINT[pinState]}>
            <input
              id="nu-pin"
              className={inputClass}
              inputMode="numeric"
              autoComplete="new-password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              aria-describedby="nu-pin-hint"
              maxLength={6}
            />
          </Field>
          <div className="sm:pt-[1.65rem]">
            <Button
              type="submit"
              className="w-full sm:w-auto"
              disabled={create.isPending || login.trim().length < 3 || validateClientPin(pin) !== 'OK'}
            >
              Créer le compte
            </Button>
          </div>
        </form>
      </Card>
      <Card title="Comptes clients">
        {q.isPending && (
          <p role="status" className="flex items-center gap-2.5 text-sm text-[var(--color-ink-muted)]">
            <span
              aria-hidden="true"
              className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--color-line)] border-t-[var(--color-navy)]"
            />
            Chargement…
          </p>
        )}
        {q.isError && <Alert>{describeError(q.error)}</Alert>}
        {q.data?.users.length === 0 && <p className="text-sm text-[var(--color-ink-muted)]">Aucun compte client.</p>}
        <ul className="divide-y divide-[var(--color-line-soft)]">
          {(q.data?.users ?? []).map((u) => (
            <UserRow
              key={u.id}
              id={u.id}
              login={u.login}
              locked={u.locked}
              onDone={(t) => {
                setMsg({ kind: 'success', text: t });
                refresh();
              }}
              onError={(e) => setMsg({ kind: 'error', text: describeError(e) })}
            />
          ))}
        </ul>
      </Card>
    </div>
  );
}

function UserRow({
  id,
  login,
  locked,
  onDone,
  onError,
}: {
  id: string;
  login: string;
  locked: boolean;
  onDone: (t: string) => void;
  onError: (e: unknown) => void;
}) {
  const api = useApi();
  const [pin, setPin] = useState('');
  const m = useMutation({
    mutationFn: () => api.admin.resetPin(id, pin),
    onSuccess: () => {
      setPin('');
      onDone(`PIN de « ${login} » réinitialisé (compte déverrouillé, session fermée).`);
    },
    onError,
  });
  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 md:flex-row md:items-end md:justify-between">
      <div className="flex min-w-0 items-center gap-3 md:pb-1.5">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-navy-soft)] text-sm font-semibold text-[var(--color-navy)]"
        >
          {login.slice(0, 1).toUpperCase()}
        </span>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="font-medium text-[var(--color-ink)]">{login}</span>
          {locked ? (
            <span className="rounded-full border border-[var(--color-danger-line)] bg-[var(--color-danger-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--color-danger)]">
              verrouillé
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-ink-muted)]">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#4b5ea8]" />
              actif
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <Field id={`rp-${id}`} label={`Nouveau PIN pour ${login}`}>
          <input
            id={`rp-${id}`}
            className={`${inputClass} w-32`}
            inputMode="numeric"
            autoComplete="new-password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
          />
        </Field>
        <Button
          variant="secondary"
          aria-label={`Réinitialiser le PIN de ${login}`}
          disabled={validateClientPin(pin) !== 'OK' || m.isPending}
          onClick={() => m.mutate()}
        >
          Réinitialiser
        </Button>
      </div>
    </li>
  );
}
