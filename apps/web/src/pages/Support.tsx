import { use, useEffect, useState, type ReactNode } from 'react';
import { m } from 'motion/react';
import { Link } from 'wouter';
import { load, type Currency, type Donor, type SocialLink, type SocialPlatform, type SupportRes } from '../api';
import { useBoot, vars } from '../boot';
import { NotFound } from '../components/Chrome';
import { DonateDialog, methodsFor, money } from '../components/Donate';
import { Icon } from '../components/Icon';
import { BeatingHeart, Magnetic, ShinyText, sparkle } from '../components/Love';
import { brandOf, SocialIcon } from '../components/Social';

// Support (donations) page: intro + Top Donors wall, the amount picker and donate dialog, contact channels,
// why-support reasons, live impact numbers and an FAQ. All of it is edited in admin → Support page; the
// contact channels are the Social links (Settings → Social links).

const MAX_AMOUNT = 10_000_000; // same cap as the API's donor/tier amounts
const UPI_APPS = ['Google Pay', 'PhonePe', 'Paytm', 'BHIM', 'Any UPI app'];
const CHANNEL_TEXT: Partial<Record<SocialPlatform, string>> = {
  discord: 'Chat with the team, ask about donations or get help finding a site.',
  telegram: 'Announcements: new sites, domain changes and working mirrors.',
  reddit: 'Suggestions, feedback threads and community picks.',
};
const SYMBOL: Record<Currency, string> = { INR: '₹', USD: '$' };

function fmtDate(iso: string) {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

const H2 = ({ children, sub }: { children: ReactNode; sub?: string }) => (
  <div>
    <h2 className="display text-3xl md:text-4xl">{children}</h2>
    {sub && <p className="mt-2 text-muted">{sub}</p>}
  </div>
);

/** "Ask on Discord" (or the first community link, or email): where donors go to get listed or ask questions. */
function HelpLink({ link, email, className = '' }: { link?: SocialLink; email: string; className?: string }) {
  const cls = `btn px-3 py-1.5 text-sm ${className}`;
  if (link) return <a href={link.url} target="_blank" rel="noopener noreferrer" className={cls}><SocialIcon platform={link.platform} size={16} /> Ask on {link.label}</a>;
  if (email) return <a href={`mailto:${email}`} className={cls}><Icon name="mail" size={16} /> Email us</a>;
  return null;
}

export default function Support() {
  const boot = useBoot();
  const s = use(load<SupportRes>('/v1/support'));

  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = `Support us · ${boot.site.title}`;
    return () => { document.title = boot.site.title; };
  }, [boot]);

  if (!s.enabled) return <NotFound />;

  const contacts = boot.social.filter((l) => l.platform !== 'donate' && /^https?:/.test(l.url));
  const ask = contacts.find((l) => l.platform === 'discord') ?? contacts.find((l) => l.platform === 'telegram') ?? contacts[0];
  const help = <HelpLink link={ask} email={s.contactEmail} />;

  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 md:pt-14">
      {/* grid-cols-1 = minmax(0,1fr): without it the phone column grows to its widest unbreakable content. */}
      <section className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
        <div>
          <p className="label inline-flex items-center gap-2 border-2 border-line bg-surface px-2.5 py-1">
            <BeatingHeart size={13} /> <ShinyText>Support OmniPlay</ShinyText>
          </p>
          <h1 className="display mt-5 text-[clamp(2.2rem,7vw,5rem)]"><Headline text={s.title} /></h1>
          <p className="mt-5 max-w-xl text-base text-muted md:text-lg">{s.intro}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Magnetic reach={12}><a href="#choose" className="btn btn-love shine" {...sparkle}><BeatingHeart inherit /> Choose an amount</a></Magnetic>
          </div>
        </div>
        <TopDonors donors={s.donors} help={help} />
      </section>

      <Chooser s={s} help={help} />
      <Channels contacts={contacts} email={s.contactEmail} />

      {s.reasons.length > 0 && (
        <section className="mt-20">
          <H2 sub="Your support directly helps us to:">Why support OmniPlay?</H2>
          <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {s.reasons.map((r, i) => (
              <li key={i} className="brut bg-surface p-5">
                <span className="grid size-11 place-items-center border-2 border-line bg-surface-2 text-2xl" aria-hidden="true">{r.emoji}</span>
                <h3 className="mt-4 text-lg font-extrabold leading-tight">{r.title}</h3>
                <p className="mt-1 text-sm text-muted">{r.text}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="brut mt-20 bg-surface-2 p-6 md:p-10">
        <H2 sub="You're not just donating: you're keeping a free, hand-checked directory alive.">Your support creates real impact</H2>
        <dl className="mt-8 grid grid-cols-2 gap-6 md:grid-cols-4">
          {([[boot.stats.links, 'sites, hand-checked'], [boot.stats.categories, 'categories'], ['24/7', 'link checks'],
            ...(s.donors.length ? [[s.donors.length, s.donors.length === 1 ? 'backer' : 'backers']] : [])] as [ReactNode, string][]).map(([n, label]) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="label text-muted">{label}</dt>
              <dd className="display text-4xl md:text-5xl">{n}</dd>
            </div>
          ))}
        </dl>
      </section>

      {s.faq.length > 0 && (
        <section className="mt-20">
          <H2>Frequently asked questions</H2>
          <div className="mt-6 grid items-start gap-3 md:grid-cols-2">
            {s.faq.map((f, i) => (
              <details key={i} className="group border-[2.5px] border-line bg-surface">
                <summary className="flex list-none items-center justify-between gap-3 p-4 font-extrabold [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <Icon name="chevron" size={18} className="shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <p className="whitespace-pre-line border-t-2 border-line/30 px-4 pb-4 pt-3 text-sm text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/** The last word of the title gets the accent block, like the home headline. */
function Headline({ text }: { text: string }) {
  const words = text.trim().split(/\s+/);
  const last = words.pop();
  return (
    <>
      {words.join(' ')}{words.length > 0 && ' '}
      <span className="bg-accent px-2 text-accent-ink [box-decoration-break:clone]">{last}</span>
    </>
  );
}

function TopDonors({ donors, help }: { donors: Donor[]; help: ReactNode }) {
  return (
    <aside aria-labelledby="donors-title" className="brut bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center border-2 border-line bg-accent text-xl" aria-hidden="true">👑</span>
          <div>
            <h2 id="donors-title" className="display text-2xl">Top donors</h2>
            <p className="label text-[10px] text-muted">Hall of fame · thank you!</p>
          </div>
        </div>
        <span className="label shrink-0 border-2 border-line px-2 py-1">{donors.length} {donors.length === 1 ? 'backer' : 'backers'}</span>
      </div>
      {donors.length ? (
        <ol className="mt-5 max-h-[22rem] space-y-3 overflow-y-auto pr-1">
          {donors.map((d, i) => <DonorRow key={i} d={d} />)}
        </ol>
      ) : (
        <p className="mt-5 border-2 border-dashed border-line/40 p-6 text-center text-sm text-muted">No names here yet. Be the first on the wall!</p>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t-2 border-line/30 pt-4">
        <p className="text-sm text-muted">Want your name listed here?</p>
        <div className="flex flex-wrap gap-2">
          {help}
          <a href="#choose" className="btn btn-accent px-3 py-1.5 text-sm">Support below ↓</a>
        </div>
      </div>
    </aside>
  );
}

function DonorRow({ d }: { d: Donor }) {
  const name = d.name.trim() || 'Anonymous';
  const initials = name.split(/\s+/).slice(0, 2).map((w) => [...w][0]).join('').toUpperCase();
  return (
    <li className={`flex items-center gap-3 border-2 p-3 ${d.featured ? 'border-line bg-surface-2' : 'border-line/30'}`}>
      <span aria-hidden="true" className={`grid size-10 shrink-0 place-items-center border-2 border-line font-mono text-sm font-bold ${d.featured ? 'bg-accent text-accent-ink' : 'bg-surface-2'}`}>
        {d.featured ? '👑' : initials}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2">
          <b className="truncate">{name}</b>
          {/* Phones: the crown avatar marks it; the badge would squeeze the name. */}
          {d.featured && <span className="label hidden shrink-0 bg-accent px-1.5 py-0.5 text-[9px] text-accent-ink sm:inline">Featured</span>}
        </p>
        <p className="truncate text-xs text-muted">{[d.method, fmtDate(d.date)].filter(Boolean).join(' · ')}</p>
      </div>
      <div className="shrink-0 text-right">
        <p className="display text-xl">{money(d.amount, d.currency)}</p>
        {d.verified && <p className="label text-[9px] text-muted">✓ Verified</p>}
      </div>
    </li>
  );
}

/** Amount tiles behave as a radio group (real, visually hidden radios: arrow keys work). */
function Choice({ name, checked, onSelect, children, className = '' }: { name: string; checked: boolean; onSelect: () => void; children: ReactNode; className?: string }) {
  return (
    <label className={`has-[input:focus-visible]:outline-[3px] has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-[var(--line)] ${className}`}>
      <input type="radio" name={name} checked={checked} onChange={onSelect} className="sr-only" />
      {children}
    </label>
  );
}

function Chooser({ s, help }: { s: SupportRes; help: ReactNode }) {
  const first = (s.currencies.find((c) => c.code === s.defaultCurrency) ?? s.currencies[0])?.code;
  const [code, setCode] = useState<Currency | undefined>(first);
  const cur = s.currencies.find((c) => c.code === code);
  const defaultPick = (n: number): number | 'custom' => (n ? Math.min(2, n - 1) : 'custom');
  const [pick, setPick] = useState<number | 'custom'>(() => defaultPick(cur?.tiers.length ?? 0));
  const [custom, setCustom] = useState('');
  const [open, setOpen] = useState(false);
  if (!cur || (!cur.tiers.length && !cur.custom)) return null;

  const methods = methodsFor(s.methods, cur.code);
  const amount = pick === 'custom' ? Number(custom) : cur.tiers[pick]?.amount ?? 0;
  const valid = Number.isFinite(amount) && amount >= 1 && amount <= MAX_AMOUNT;
  const chips = [...new Set(methods.flatMap((x) => (x.type === 'upi' ? UPI_APPS : [x.label])))];
  const tiles = cur.tiers.length + (cur.custom ? 1 : 0);
  const switchTo = (c: Currency) => {
    setCode(c);
    setPick(defaultPick(s.currencies.find((x) => x.code === c)?.tiers.length ?? 0));
    setCustom('');
  };
  const tile = (selected: boolean) =>
    `relative flex h-full flex-col items-center gap-1 border-[2.5px] border-line px-3 py-5 text-center transition-colors ${
      selected ? 'bg-accent text-accent-ink shadow-[4px_4px_0_var(--line)]' : 'bg-surface-2 hover:bg-bg'}`;

  return (
    <section id="choose" aria-labelledby="choose-title" className="brut mt-16 scroll-mt-24 bg-surface p-5 md:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center border-2 border-line bg-accent text-accent-ink"><BeatingHeart size={24} inherit /></span>
          <div>
            <h2 id="choose-title" className="display text-3xl md:text-4xl">Choose your support</h2>
            <p className="text-sm text-muted">Every contribution helps keep OmniPlay free for everyone.</p>
          </div>
        </div>
        {s.currencies.length > 1 && (
          <div role="radiogroup" aria-label="Currency" className="flex border-[2.5px] border-line">
            {s.currencies.map((c) => (
              <Choice key={c.code} name="currency" checked={c.code === cur.code} onSelect={() => switchTo(c.code)}>
                <span className={`block px-4 py-2 font-mono text-sm font-bold ${c.code === cur.code ? 'bg-accent text-accent-ink' : 'bg-surface text-muted hover:text-ink'}`}>
                  {SYMBOL[c.code]} {c.code}
                </span>
              </Choice>
            ))}
          </div>
        )}
      </div>

      <div role="radiogroup" aria-label="Amount" style={vars({ '--n': String(Math.max(tiles, 1)) })}
        className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:[grid-template-columns:repeat(var(--n),minmax(0,1fr))]">
        {cur.tiers.map((t, i) => (
          <Choice key={`${cur.code}-${i}`} name="amount" checked={pick === i} onSelect={() => setPick(i)}>
            <m.span whileTap={{ scale: 0.96 }} {...sparkle} className={tile(pick === i)}>
              {pick === i && <span className="label absolute -top-2.5 left-1/2 -translate-x-1/2 border-2 border-line bg-surface px-1.5 text-[9px] text-ink">Selected</span>}
              <span className="text-2xl" aria-hidden="true">{t.emoji}</span>
              <span className="display text-2xl md:text-3xl">{money(t.amount, cur.code)}</span>
              <span className={`text-xs ${pick === i ? 'opacity-80' : 'text-muted'}`}>{t.note}</span>
            </m.span>
          </Choice>
        ))}
        {cur.custom && (
          <Choice name="amount" checked={pick === 'custom'} onSelect={() => setPick('custom')}>
            <m.span whileTap={{ scale: 0.96 }} {...sparkle} className={tile(pick === 'custom')}>
              {pick === 'custom' && <span className="label absolute -top-2.5 left-1/2 -translate-x-1/2 border-2 border-line bg-surface px-1.5 text-[9px] text-ink">Selected</span>}
              <span className="text-2xl" aria-hidden="true">✨</span>
              <span className="display text-2xl md:text-3xl">Custom</span>
              <span className={`text-xs ${pick === 'custom' ? 'opacity-80' : 'text-muted'}`}>Choose your own</span>
            </m.span>
          </Choice>
        )}
      </div>

      {pick === 'custom' && (
        <label className="mt-4 flex items-center gap-3 border-[2.5px] border-line bg-bg px-4">
          <span className="display text-2xl text-muted" aria-hidden="true">{SYMBOL[cur.code]}</span>
          <input type="number" inputMode="decimal" min={1} max={MAX_AMOUNT} step="any" autoFocus value={custom}
            onChange={(e) => setCustom(e.target.value)} placeholder="Enter an amount" aria-label={`Custom amount in ${cur.code}`}
            className="display h-14 w-full min-w-0 bg-transparent text-2xl outline-none placeholder:text-muted/60" />
        </label>
      )}

      <button type="button" disabled={!valid || !methods.length} onClick={() => setOpen(true)}
        className={`btn btn-accent mt-6 w-full justify-center py-4 text-lg disabled:pointer-events-none disabled:opacity-50 ${valid && methods.length ? 'shine' : ''}`}>
        {valid ? `Donate ${money(amount, cur.code)} now` : 'Enter an amount'} <Icon name="arrow" size={20} />
      </button>

      {methods.length ? (
        <div className="mt-6 text-center">
          <p className="label text-[10px] text-muted">Pay with</p>
          <ul className="mt-2 flex flex-wrap justify-center gap-2">
            {chips.map((c) => <li key={c} className="border-2 border-line/50 bg-surface-2 px-2.5 py-1 text-xs font-extrabold">{c}</li>)}
          </ul>
        </div>
      ) : (
        <p className="mt-5 text-center text-sm text-muted">Payment details for {cur.code} are being set up. Check back soon!</p>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t-2 border-line/30 pt-4">
        <p className="text-sm text-muted">Questions about donating, or want to give another way?</p>
        {help}
      </div>

      {open && <DonateDialog amount={amount} currency={cur.code} methods={methods} thanks={s.thanks} help={help} onClose={() => setOpen(false)} />}
    </section>
  );
}

type Channel = { key: string; icon: ReactNode; color: string; ink?: string; shadow?: string; tag: string; title: string; text: string; cta: string; href: string; external: boolean };

function Channels({ contacts, email }: { contacts: SocialLink[]; email: string }) {
  const cards: Channel[] = contacts.map((l, i) => {
    const b = brandOf(l.platform);
    return {
      key: `${l.platform}-${i}`, icon: <SocialIcon platform={l.platform} />, color: b.color, ink: b.ink, shadow: b.shadow ?? b.color,
      tag: l.caption, title: l.label, text: CHANNEL_TEXT[l.platform] ?? 'Follow along for updates and new additions.',
      cta: `${l.caption || 'Open'} ${l.label}`.trim(), href: l.url, external: true,
    };
  });
  if (email) {
    cards.push({
      key: 'email', icon: <Icon name="mail" size={20} />, color: 'var(--surface-2)', shadow: 'var(--line)', tag: 'Email', title: email,
      text: 'Partnerships, copyright questions and anything private.', cta: 'Send an email', href: `mailto:${email}`, external: false,
    });
  }
  cards.push({
    key: 'report', icon: <Icon name="flag" size={20} />, color: 'var(--accent)', ink: 'var(--accent-ink)', tag: 'Reports', title: 'Spotted a dead link?',
    text: "Hit the flag on any site's card. A moderator checks every report.", cta: 'Browse sites', href: '/', external: false,
  });

  return (
    <section className="mt-20">
      <H2 sub="Talk to the people who run OmniPlay, follow updates or flag a problem.">Direct contact channels</H2>
      <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:[grid-template-columns:repeat(auto-fit,minmax(13rem,1fr))]">
        {cards.map((c) => (
          <li key={c.key} className="brut flex flex-col bg-surface p-4" style={vars({ '--c': c.shadow ?? c.color })}>
            <div className="flex items-start justify-between gap-2">
              <span className="grid size-10 shrink-0 place-items-center border-2 border-line" style={{ background: c.color, color: c.ink }}>{c.icon}</span>
              {c.tag && <span className="label border-2 border-line/50 px-1.5 py-0.5 text-[9px] text-muted">{c.tag}</span>}
            </div>
            <h3 className="mt-4 break-all font-extrabold">{c.title}</h3>
            <p className="mt-1 flex-1 text-sm text-muted">{c.text}</p>
            {c.href.startsWith('/') ? (
              <Link href={c.href} className="btn mt-4 justify-center py-2 text-sm">{c.cta} <Icon name="arrow" size={14} /></Link>
            ) : (
              <a href={c.href} {...(c.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="btn mt-4 justify-center py-2 text-sm">
                {c.cta} {c.external && <Icon name="external" size={14} />}
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
