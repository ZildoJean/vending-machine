import { useMutation } from '@tanstack/react-query';
import type { GuestSessionDto } from '@vending/shared';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { MachineBanner } from '../components/MachineBanner';
import { Alert, Button, Field, inputClass } from '../components/ui';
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
  const [showSecret, setShowSecret] = useState(false);
  const [dismissedNotice, setDismissedNotice] = useState<string | null>(null);
  const m = useMutation({
    mutationFn: () => api.login(login.trim(), secret),
    onSuccess: () => {
      setSecret(''); // le secret ne reste jamais en mémoire de l'interface
      setShowSecret(false);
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
    <div className="mx-auto grid w-full max-w-5xl gap-8 pt-2 lg:grid-cols-[1.05fr_0.95fr] lg:items-start lg:gap-12 lg:pt-6">
      <div className="flex flex-col gap-6">
        <div className="max-w-lg">
          <p className="font-[family-name:var(--font-display)] text-[2.1rem] font-semibold leading-[1.08] tracking-tight text-[var(--color-ink)] sm:text-[3rem]">
            Une boisson fraîche, en quelques gestes.
          </p>
          <p className="mt-4 max-w-md text-[0.9375rem] leading-relaxed text-[var(--color-ink-muted)]">
            Connectez-vous pour payer avec votre wallet, ou achetez directement en espèces sans créer de compte.
          </p>
        </div>

        <div
          aria-hidden="true"
          className="relative hidden h-36 max-w-lg overflow-hidden rounded-2xl border border-[var(--color-line)] bg-gradient-to-br from-[#eff9f5] via-[#e2f2ec] to-[#cfe7de] sm:block"
        >
          <div className="absolute -right-8 -top-12 h-40 w-40 rounded-full bg-[#c3e3d9] blur-2xl" />
          <div className="absolute -bottom-12 left-8 h-32 w-32 rounded-full bg-white/70 blur-xl" />

          <div className="absolute inset-x-0 bottom-[1.55rem] flex items-end justify-center gap-3">
            <span className="relative h-16 w-10 rounded-t-xl rounded-b-lg border-2 border-[#6b9d90] bg-white/90 shadow-sm">
              <span className="absolute inset-x-1.5 top-2 h-1.5 rounded-full bg-[#bfe0d6]" />
              <span className="absolute inset-x-1.5 bottom-3 h-6 rounded-sm bg-[#d7ece5]" />
            </span>
            <span className="relative h-24 w-11 rounded-t-2xl rounded-b-xl border-2 border-[#6b9d90] bg-gradient-to-b from-white/95 to-[#e3f2ed] shadow-sm">
              <span className="absolute left-1/2 top-1.5 h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 border-[#6b9d90] bg-white" />
              <span className="absolute inset-x-2 top-8 h-8 rounded-md bg-[#bfe0d6]" />
            </span>
            <span className="relative h-20 w-14 rounded-b-2xl rounded-t-xl border-2 border-[#6b9d90] bg-gradient-to-b from-white/90 to-[#c3e3d9] shadow-sm">
              <span className="absolute inset-x-2 top-3 h-7 rounded-full border-2 border-[#6b9d90] bg-white/70" />
            </span>
          </div>
          <div className="absolute inset-x-6 bottom-5 h-1 rounded-full bg-[var(--color-accent-line)]/60" />

          <div className="absolute right-5 top-4 h-16 w-24 text-[#6b9d90]">
            <svg viewBox="0 0 96 64" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="18" cy="42" r="8" />
              <circle cx="42" cy="22" r="5" />
              <circle cx="66" cy="40" r="11" />
              <circle cx="84" cy="18" r="4" />
            </svg>
          </div>
        </div>

        <MachineBanner />
        {notice !== null && dismissedNotice !== notice && <Alert kind="info" floating position="top" onClose={() => setDismissedNotice(notice)}>{notice}</Alert>}

        <div className="hidden gap-4 border-t border-[var(--color-line)] pt-6 sm:grid sm:grid-cols-2 lg:max-w-lg">
          <div className="rounded-xl border border-[var(--color-line)] bg-white/65 p-4">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--color-navy-soft)] text-[var(--color-navy)]"
              >
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-4 w-4">
                  <rect x="2.5" y="5" width="15" height="11" rx="2.2" />
                  <path strokeLinecap="round" d="M13 10.5h2" />
                </svg>
              </span>
              <p className="text-sm font-semibold text-[var(--color-ink)]">Avec un compte</p>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-muted)]">
              Votre solde est conservé dans un wallet personnel, utilisable à chaque visite.
            </p>
          </div>
          <div className="rounded-xl border border-[var(--color-line)] bg-white/65 p-4">
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--color-warning-soft)] text-[var(--color-warning)]"
              >
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-4 w-4">
                  <rect x="2.5" y="5.5" width="15" height="9" rx="2" />
                  <circle cx="10" cy="10" r="1.8" />
                </svg>
              </span>
              <p className="text-sm font-semibold text-[var(--color-ink)]">En espèces</p>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-muted)]">
              Insérez des billets pour un achat ponctuel. La machine ne rend pas la monnaie.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <section className="rounded-2xl border border-[var(--color-line)] bg-white p-6 sm:p-7">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--color-navy-soft)] text-[var(--color-navy)]"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-5 w-5">
                <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" />
                <path strokeLinecap="round" d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5M12 14.5v2" />
              </svg>
            </span>
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-[1.65rem] font-semibold leading-tight tracking-tight text-[var(--color-ink)]">
                Connexion
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-[var(--color-ink-muted)]">Accédez à votre wallet pour commander.</p>
            </div>
          </div>
          <form onSubmit={submit} className="mt-6 flex flex-col gap-4" noValidate>
            <Field id="login" label="Identifiant">
              <input
                id="login"
                className={inputClass}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                required
              />
            </Field>
            <Field id="secret" label="PIN (6 chiffres) ou mot de passe" hint="Le PIN client comporte 6 chiffres.">
              <div className="relative">
                <input
                  id="secret"
                  className={`${inputClass} pr-12`}
                  type={showSecret ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  required
                />
                <button
                  type="button"
                  aria-label={showSecret ? 'Masquer le code secret' : 'Afficher le code secret'}
                  aria-pressed={showSecret}
                  onClick={() => setShowSecret((v) => !v)}
                  className="absolute right-1 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-paper)] hover:text-[var(--color-ink)]"
                >
                  {showSecret ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-5 w-5" aria-hidden="true">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.5 5.5A10.6 10.6 0 0 1 12 5c5 0 8.5 4.5 9.5 7-.4 1-1.2 2.3-2.4 3.5M6.2 7.2C4.4 8.5 3.1 10.5 2.5 12c1 2.5 4.5 7 9.5 7 1.5 0 2.9-.4 4.1-1"
                      />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-5 w-5" aria-hidden="true">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M2.5 12C3.5 9.5 7 5 12 5s8.5 4.5 9.5 7c-1 2.5-4.5 7-9.5 7s-8.5-4.5-9.5-7Z"
                      />
                      <circle cx="12" cy="12" r="2.7" />
                    </svg>
                  )}
                </button>
              </div>
            </Field>
            {m.isError && <Alert kind="error" floating position="top" onClose={() => m.reset()}>{describeError(m.error)}</Alert>}
            <Button type="submit" className="mt-1 min-h-12 w-full" disabled={m.isPending || login.trim() === '' || secret === ''}>
              {m.isPending ? 'Connexion…' : 'Se connecter'}
            </Button>
          </form>
        </section>

        {onGuestStarted !== undefined && (
          <section className="rounded-2xl border border-[var(--color-line)] bg-white/65 p-5 sm:p-6">
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-warning-soft)] text-[var(--color-warning)]"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-5 w-5">
                  <rect x="3" y="7" width="18" height="10" rx="2.2" />
                  <circle cx="12" cy="12" r="2.2" />
                </svg>
              </span>
              <div>
                <h2 className="text-[0.9375rem] font-semibold text-[var(--color-ink)]">Achat sans compte</h2>
                <p className="mt-1 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                  Payez en espèces. La machine ne rend pas la monnaie.
                </p>
              </div>
            </div>
            {guest.isError && (
              <div className="mt-3">
                <Alert kind="error" floating position="top" onClose={() => guest.reset()}>{describeError(guest.error)}</Alert>
              </div>
            )}
            <Button variant="secondary" className="mt-4 w-full" disabled={guest.isPending} onClick={() => guest.mutate()}>
              {guest.isPending ? 'Ouverture…' : 'Acheter sans me connecter'}
            </Button>
          </section>
        )}
      </div>
    </div>
  );
}
