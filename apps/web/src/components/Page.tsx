import { useEffect, type ReactNode } from 'react';
import { useBoot } from '../boot';
import { Icon, type IconName } from './Icon';
import { SocialIcon } from './Social';

// Building blocks for the About section pages (and other text-heavy pages). Readability first: body text at
// 16–18px, lines capped around 70 characters, one idea per card, numbered steps for anything procedural.

/** Tab title for the page (restored on leave), and start at the top like a normal page load. */
export function usePage(label: string) {
  const boot = useBoot();
  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = `${label} · ${boot.site.title}`;
    return () => { document.title = boot.site.title; };
  }, [boot, label]);
}

export const PageWrap = ({ children }: { children: ReactNode }) => <div className="mx-auto max-w-7xl px-4 pb-8 pt-10 md:pt-14">{children}</div>;

/** The last word of a title gets the accent block, like the home headline. */
export function Headline({ text }: { text: string }) {
  const words = text.trim().split(/\s+/);
  const last = words.pop();
  return (
    <>
      {words.join(' ')}{words.length > 0 && ' '}
      <span className="bg-accent px-2 text-accent-ink [box-decoration-break:clone]">{last}</span>
    </>
  );
}

export function PageHero({ eyebrow, icon, title, children, actions }: {
  eyebrow: string; icon: IconName; title: string; children: ReactNode; actions?: ReactNode;
}) {
  return (
    <header className="max-w-4xl">
      <p className="label inline-flex items-center gap-2 border-2 border-line bg-surface px-2.5 py-1">
        <Icon name={icon} size={13} /> {eyebrow}
      </p>
      <h1 className="display mt-5 text-[clamp(2.1rem,6.5vw,4.4rem)]"><Headline text={title} /></h1>
      <div className="mt-5 max-w-2xl space-y-3 text-base text-muted md:text-lg">{children}</div>
      {actions && <div className="mt-7 flex flex-wrap gap-3">{actions}</div>}
    </header>
  );
}

export function Section({ title, sub, id, children }: { title: ReactNode; sub?: ReactNode; id?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} className="mt-20 scroll-mt-32">
      <h2 id={id ? `${id}-title` : undefined} className="display text-3xl md:text-4xl">{title}</h2>
      {sub && <p className="mt-2 max-w-2xl text-muted">{sub}</p>}
      {children}
    </section>
  );
}

/** Big-number fact cards. grid-cols-1/2 = minmax(0,1fr): long values can't widen the page on phones. */
export function Facts({ items }: { items: { value: ReactNode; label: string }[] }) {
  return (
    <dl className={`mt-12 grid grid-cols-2 gap-4 ${items.length > 3 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
      {items.map((f) => (
        <div key={f.label} className="brut flex flex-col-reverse bg-surface p-4">
          <dt className="label mt-1 text-muted">{f.label}</dt>
          <dd className="display break-words text-3xl md:text-4xl">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export type Feature = { emoji: string; title: string; text: ReactNode; tag?: string; foot?: ReactNode };

export function FeatureGrid({ items, cols = 3 }: { items: Feature[]; cols?: 2 | 3 | 4 }) {
  const grid = { 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-2 lg:grid-cols-3', 4: 'sm:grid-cols-2 lg:grid-cols-4' }[cols];
  return (
    <ul className={`mt-6 grid grid-cols-1 gap-5 ${grid}`}>
      {items.map((f) => (
        <li key={f.title} className="brut flex flex-col bg-surface p-5">
          <div className="flex items-start justify-between gap-2">
            <span className="grid size-11 place-items-center border-2 border-line bg-surface-2 text-2xl" aria-hidden="true">{f.emoji}</span>
            {f.tag && <span className="label border-2 border-line/50 px-1.5 py-0.5 text-[9px] text-muted">{f.tag}</span>}
          </div>
          <h3 className="mt-4 text-lg font-extrabold leading-tight">{f.title}</h3>
          <p className="mt-1.5 flex-1 text-[15px] text-muted">{f.text}</p>
          {f.foot && <div className="mt-4">{f.foot}</div>}
        </li>
      ))}
    </ul>
  );
}

export function Steps({ items }: { items: { title: string; text: ReactNode }[] }) {
  return (
    <ol className={`mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 ${items.length > 3 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
      {items.map((s, i) => (
        <li key={s.title} className="border-[2.5px] border-line bg-surface p-5">
          <span className="display grid size-10 place-items-center border-2 border-line bg-accent text-xl text-accent-ink" aria-hidden="true">{i + 1}</span>
          <h3 className="mt-3 font-extrabold"><span className="sr-only">Step {i + 1}: </span>{s.title}</h3>
          <p className="mt-1 text-[15px] text-muted">{s.text}</p>
        </li>
      ))}
    </ol>
  );
}

/** A bordered block of prose with an icon heading. */
export function Panel({ icon, title, eyebrow, children }: { icon: IconName; title: string; eyebrow?: string; children: ReactNode }) {
  return (
    <div className="brut bg-surface p-5 md:p-7">
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center border-2 border-line bg-accent text-accent-ink"><Icon name={icon} size={20} /></span>
        <div>
          {eyebrow && <p className="label text-[10px] text-muted">{eyebrow}</p>}
          <h2 className="text-xl font-extrabold leading-tight md:text-2xl">{title}</h2>
        </div>
      </div>
      <div className="mt-4 max-w-3xl space-y-3 text-[15px] leading-relaxed text-muted md:text-base [&_b]:text-ink [&_strong]:text-ink">{children}</div>
    </div>
  );
}

export function Faq({ items }: { items: { q: string; a: ReactNode }[] }) {
  return (
    <div className="mt-6 grid grid-cols-1 items-start gap-3 md:grid-cols-2">
      {items.map((f) => (
        <details key={f.q} className="group border-[2.5px] border-line bg-surface">
          <summary className="flex list-none items-center justify-between gap-3 p-4 font-extrabold [&::-webkit-details-marker]:hidden">
            {f.q}
            <Icon name="chevron" size={18} className="shrink-0 transition-transform group-open:rotate-180" />
          </summary>
          <div className="border-t-2 border-line/30 px-4 pb-4 pt-3 text-[15px] text-muted [&_a]:font-bold [&_a]:text-ink [&_a]:underline">{f.a}</div>
        </details>
      ))}
    </div>
  );
}

export function Cta({ emoji, title, children, actions }: { emoji: string; title: string; children: ReactNode; actions: ReactNode }) {
  return (
    <section className="brut mt-20 bg-surface-2 p-6 text-center md:p-12">
      <span className="text-4xl" aria-hidden="true">{emoji}</span>
      <h2 className="display mt-3 text-3xl md:text-4xl">{title}</h2>
      <p className="mx-auto mt-2 max-w-xl text-muted">{children}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">{actions}</div>
    </section>
  );
}

/** ✓ / ✕ checklist row. */
export function Check({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <li className="flex gap-2.5">
      <span aria-hidden="true" className={`mt-0.5 grid size-5 shrink-0 place-items-center border-2 border-line text-[11px] font-black ${ok ? 'bg-accent text-accent-ink' : 'bg-[#ff5a5a] text-black'}`}>
        {ok ? '✓' : '✕'}
      </span>
      <span><span className="sr-only">{ok ? 'Yes: ' : 'No: '}</span>{children}</span>
    </li>
  );
}

/** Discord / Telegram (from Settings → Social links) and email buttons: how people reach the team. */
export function ContactLinks({ email, className = '' }: { email?: string; className?: string }) {
  const social = useBoot().social.filter((l) => (l.platform === 'discord' || l.platform === 'telegram') && /^https?:/.test(l.url));
  if (!social.length && !email) return null;
  return (
    <div className={`flex flex-wrap gap-3 ${className}`}>
      {social.map((l) => (
        <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" className="btn">
          <SocialIcon platform={l.platform} size={18} /> {l.label} <Icon name="external" size={14} />
        </a>
      ))}
      {email && <a href={`mailto:${email}`} className="btn max-w-full"><Icon name="mail" size={18} className="shrink-0" /> <span className="min-w-0 break-all">{email}</span></a>}
    </div>
  );
}
