type Kind = 'eau' | 'cafe' | 'jus' | 'soda';

const TONES: Record<Kind, { bg: string; fg: string; accent: string }> = {
  eau: { bg: '#e8f1fb', fg: '#264a8a', accent: '#7ea7d8' },
  cafe: { bg: '#f6eee6', fg: '#5a3a22', accent: '#c89a6a' },
  jus: { bg: '#fff3dd', fg: '#9a5a00', accent: '#ffbf5f' },
  soda: { bg: '#eef1fb', fg: '#2a3f86', accent: '#9aa8da' },
};

function kindOf(name: string): Kind {
  if (/eau|water/i.test(name)) return 'eau';
  if (/caf|coffee|th[ée]|tea/i.test(name)) return 'cafe';
  if (/jus|juice|mangue|orange|fruit|ananas|pomme/i.test(name)) return 'jus';
  return 'soda';
}

function Bottle({ accent }: { accent: string }) {
  return (
    <svg viewBox="0 0 64 96" fill="none" className="h-[112px] w-[74px]" aria-hidden="true">
      <path d="M25 10h14v8l6 10v48a10 10 0 0 1-10 10H29a10 10 0 0 1-10-10V28l6-10V10Z" fill="white" stroke="currentColor" strokeWidth="2.2" />
      <path d="M25 10h14v6H25z" fill="currentColor" fillOpacity=".12" stroke="currentColor" strokeWidth="2.2" />
      <path d="M21 40h22v24H21z" fill={accent} fillOpacity=".28" stroke="currentColor" strokeWidth="1.6" />
      <path d="M26 46h12M26 52h8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M24 28h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function Can({ accent }: { accent: string }) {
  return (
    <svg viewBox="0 0 64 96" fill="none" className="h-[112px] w-[74px]" aria-hidden="true">
      <rect x="16" y="16" width="32" height="64" rx="8" fill="white" stroke="currentColor" strokeWidth="2.2" />
      <path d="M16 32h32v28H16z" fill={accent} fillOpacity=".28" stroke="currentColor" strokeWidth="1.2" />
      <path d="M20 16h24M20 80h24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M26 42h12M26 49h8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <ellipse cx="32" cy="16" rx="12" ry="3.5" fill="currentColor" fillOpacity=".08" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

export function DrinkGlyph({ name, out = false, large = false }: { name: string; out?: boolean; large?: boolean }) {
  const kind = kindOf(name);
  const tone = out ? { bg: '#f1f2f6', fg: '#7a8094', accent: '#cfd4e3' } : TONES[kind];
  const useCan = kind === 'soda' || kind === 'cafe';
  if (large) {
    return (
      <span
        aria-hidden="true"
        className="flex h-full w-full items-center justify-center"
        style={{ color: tone.fg, backgroundColor: tone.bg }}
      >
        {useCan ? <Can accent={tone.accent} /> : <Bottle accent={tone.accent} />}
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl"
      style={{ color: tone.fg, backgroundColor: tone.bg }}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
        <path d="M9 3h6v2l2 3v10a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3V8l2-3V3Z" />
      </svg>
    </span>
  );
}
