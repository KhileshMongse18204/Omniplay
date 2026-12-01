import { Component, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { m } from 'motion/react';
import { Link, useLocation } from 'wouter';
import { topLevel, useBoot } from '../boot';
import { useExploredCount } from '../easter';
import { celebrate, toast, ui } from '../store';
import { ABOUT_PAGES, isAboutPath } from './AboutNav';
import { Icon, type IconName } from './Icon';
import { BeatingHeart, Magnetic, ShinyText, sparkle } from './Love';

// App chrome: top nav (desktop), app-style bottom tabs (mobile), footer, plus the full-screen states
// (splash, maintenance, offline, 404).

export function Logo({ interactive = true }: { interactive?: boolean }) {
  const [jelly, setJelly] = useState(0);
  const taps = useRef<number[]>([]);
  const onClick = () => {
    if (!interactive) return;
    // Easter egg: five quick taps make the logo wobble like jelly and throw confetti.
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 1500), now];
    if (taps.current.length < 5) return;
    taps.current = [];
    setJelly((j) => j + 1);
    celebrate();
    toast('🍮', 'You found the jelly logo. Nice reflexes!');
  };
  return (
    <Link href="/" onClick={onClick} aria-label="OmniPlay home" className="flex items-center gap-2">
      {/* Re-keying replays the wobble through LazyMotion, so the full animate() engine stays out of the first-load bundle. */}
      <m.span key={jelly} animate={jelly ? { scaleX: [1, 1.35, 0.8, 1.12, 0.95, 1], scaleY: [1, 0.7, 1.2, 0.92, 1.04, 1] } : undefined}
        transition={{ duration: 0.9 }}
        className="grid size-8 place-items-center border-[2.5px] border-line bg-accent text-accent-ink shadow-[3px_3px_0_var(--line)]">
        <Icon name="play" size={14} filled />
      </m.span>
      <span className="display text-xl tracking-tight">Omni<span className="text-accent">play</span></span>
    </Link>
  );
}

/** `compact`: icon-only on tablets (md–lg), where the header row is tight; the label stays for screen readers. */
export function SurpriseButton({ className = '', compact = false }: { className?: string; compact?: boolean }) {
  return (
    <m.button type="button" whileTap={{ rotate: 25, scale: 0.92 }} onClick={() => ui.set({ surprise: true })} className={className}>
      <Icon name="dice" size={18} /> <span className={compact ? 'md:max-lg:sr-only' : ''}>Surprise me</span>
    </m.button>
  );
}

export function TopNav() {
  const [location, navigate] = useLocation();
  const boot = useBoot();
  const explored = useExploredCount();
  const tops = topLevel(boot).length;

  // "/" or Ctrl/⌘+K jumps to search from anywhere.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && e.target.closest('input, textarea, [contenteditable]');
      if ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey))) {
        e.preventDefault();
        navigate('/search');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

  const navLink = (href: string, label: string, love = false) => {
    const active = href === '/' ? location === '/' || location.startsWith('/c/') : location.startsWith(href);
    const link = (
      <Link key={href} href={href} aria-current={active ? 'page' : undefined} {...(love ? sparkle : {})}
        className={`relative flex items-center gap-1.5 px-3 py-1.5 text-sm font-extrabold ${active ? '' : 'text-muted hover:text-ink'}`}>
        {love ? <><BeatingHeart size={14} /><ShinyText>{label}</ShinyText></> : label}
        {active && <m.span layoutId="nav-underline" className="absolute inset-x-2 -bottom-[13px] h-[3px] bg-accent" />}
      </Link>
    );
    // Support us is magnetic: gentler here, with no extra reach so it never overlaps the About button.
    return love ? <Magnetic key={href} strength={0.25} max={6}>{link}</Magnetic> : link;
  };
  return (
    <header className="glass sticky top-0 z-40 border-b-[2.5px] border-line">
      {/* Below 380px (360px Androids) the logo + Categories + palette row needs slightly tighter spacing. */}
      <div className="mx-auto flex h-[60px] max-w-7xl items-center gap-3 px-4 max-[379px]:gap-2 max-[379px]:px-3">
        <Logo />
        <nav aria-label="Main" className="ml-6 hidden items-center gap-1 md:flex">
          {navLink('/', 'Home')}
          {navLink('/search', 'Search')}
          <AboutMenu location={location} />
          {boot.site.support && navLink('/support', 'Support us', true)}
          <kbd className="label ml-1 hidden border border-current/30 px-1.5 py-0.5 text-[10px] text-muted xl:inline">/</kbd>
        </nav>
        <div className="ml-auto flex items-center gap-2 max-[379px]:gap-1.5">
          {/* Tablets (md–lg) hide the badge and shorten two buttons: Home/Search/About/Support need the room. */}
          <span title="Open every category to earn the Explorer badge" className="label hidden items-center gap-1.5 border-2 border-line px-2 py-1.5 sm:flex md:hidden lg:flex">
            <Icon name="compass" size={14} /> {explored}/{tops}
          </span>
          {/* No About/Support here on phones: at 390px this row has ~5px to spare. Phones get both in the
              bottom tab bar (BottomTabs) instead. */}
          <SurpriseButton compact className="btn btn-accent hidden py-2 text-sm md:inline-flex" />
          {/* Below lg there's no category sidebar, so the full category tree opens in a sheet from here. */}
          <button type="button" onClick={() => ui.set({ categoriesOpen: true })} aria-haspopup="dialog"
            className="btn label gap-1.5 px-2.5 py-2 lg:hidden">
            <Icon name="grid" size={15} /> <span className="md:max-lg:sr-only">Categories</span>
          </button>
          <button type="button" onClick={() => ui.set({ themeOpen: true })} aria-label="Personalise colours" className="btn p-2">
            <Icon name="palette" size={18} />
          </button>
        </div>
      </div>
    </header>
  );
}

/**
 * Header "About ▾": a disclosure (button + list of links), not an ARIA menu, so links behave like links.
 * Click or Enter toggles it; mouse hover opens it with a short grace period for crossing the gap; Esc,
 * an outside click or navigating closes it.
 */
function AboutMenu({ location }: { location: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef(0);
  const active = isAboutPath(location);
  useEffect(() => setOpen(false), [location]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); box.current?.querySelector('button')?.focus(); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', esc); };
  }, [open]);
  const hover = (on: boolean) => (e: ReactPointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    clearTimeout(timer.current);
    if (on) setOpen(true);
    else timer.current = window.setTimeout(() => setOpen(false), 200);
  };

  return (
    <div ref={box} className="relative" onPointerEnter={hover(true)} onPointerLeave={hover(false)}>
      <button type="button" aria-expanded={open} aria-controls="about-menu" onClick={() => setOpen((o) => !o)}
        className={`relative flex items-center gap-1 px-3 py-1.5 text-sm font-extrabold ${active ? '' : 'text-muted hover:text-ink'}`}>
        About <Icon name="chevron" size={14} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
        {active && <m.span layoutId="nav-underline" className="absolute inset-x-2 -bottom-[13px] h-[3px] bg-accent" />}
      </button>
      {open && (
        <div id="about-menu" className="brut absolute left-0 top-[calc(100%+15px)] z-50 w-[23rem] bg-surface p-2">
          <ul>
            {ABOUT_PAGES.map((p) => (
              <li key={p.href}>
                <Link href={p.href} aria-current={location === p.href ? 'page' : undefined}
                  className={`flex items-start gap-3 p-3 hover:bg-surface-2 ${location === p.href ? 'bg-surface-2' : ''}`}>
                  <span className="grid size-9 shrink-0 place-items-center border-2 border-line bg-accent text-accent-ink"><Icon name={p.icon} size={16} /></span>
                  <span>
                    <b className="block text-sm">{p.label}</b>
                    <span className="text-xs text-muted">{p.desc}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

type Tab = { href: string; label: string; icon: IconName; active: (path: string) => boolean; love?: boolean };

const LEFT_TABS: Tab[] = [
  { href: '/', label: 'Home', icon: 'home', active: (p) => p === '/' || p.startsWith('/c/') },
  { href: '/search', label: 'Search', icon: 'search', active: (p) => p.startsWith('/search') },
];
const ABOUT_TAB: Tab = { href: '/about', label: 'About', icon: 'info', active: isAboutPath }; // any About page
const SUPPORT_TAB: Tab = { href: '/support', label: 'Support', icon: 'heart', active: (p) => p === '/support', love: true };

/**
 * Mobile app-style navigation: Home · Search · (raised dice) · About · Support, with a spring-animated pill.
 * The two sides are equal-width groups, so the dice stays centred even when Support is switched off.
 */
export function BottomTabs() {
  const [location] = useLocation();
  const support = useBoot().site.support;
  const tab = (t: Tab) => {
    const active = t.active(location);
    return (
      <Link key={t.href} href={t.href} aria-current={active ? 'page' : undefined} {...(t.love ? sparkle : {})}
        className={`relative flex min-w-0 flex-1 flex-col items-center gap-0.5 py-1.5 ${active ? 'text-accent-ink' : 'text-muted'}`}>
        {active && <m.span layoutId="tab-pill" transition={{ type: 'spring', stiffness: 500, damping: 34 }} className="absolute inset-0 -z-10 bg-accent" />}
        {/* Support beats and shimmers to draw the eye; on its own (lit) tab it takes the pill's colours. */}
        {t.love ? <BeatingHeart size={20} inherit={active} /> : <Icon name={t.icon} size={20} />}
        <span className={`label max-w-full truncate text-[9.5px] ${t.love && !active ? 'shiny-text' : ''}`}>{t.label}</span>
      </Link>
    );
  };
  return (
    <nav aria-label="App" className="glass fixed inset-x-3 bottom-3 z-40 flex items-center border-[2.5px] border-line p-1.5 shadow-[4px_4px_0_var(--line)] md:hidden"
      style={{ marginBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="flex min-w-0 flex-1">{LEFT_TABS.map(tab)}</div>
      <m.button type="button" aria-label="Surprise me" whileTap={{ rotate: 90, scale: 0.9 }} transition={{ type: 'spring', stiffness: 400, damping: 15 }}
        onClick={() => ui.set({ surprise: true })}
        className="mx-1 -mt-7 grid size-14 shrink-0 place-items-center border-[2.5px] border-line bg-accent text-accent-ink shadow-[4px_4px_0_var(--line)]">
        <Icon name="dice" size={26} />
      </m.button>
      <div className="flex min-w-0 flex-1">{tab(ABOUT_TAB)}{support && tab(SUPPORT_TAB)}</div>
    </nav>
  );
}

export function Footer() {
  const support = useBoot().site.support;
  return (
    <footer className="mx-auto mt-24 max-w-7xl border-t-[2.5px] border-line px-4 pb-32 pt-10 md:pb-12">
      <div className="grid grid-cols-1 gap-8 md:grid-cols-[1fr_auto]">
        <div>
          <Logo interactive={false} />
          <p className="mt-3 max-w-md text-sm text-muted">
            OmniPlay is a directory: we link to other websites and host no media ourselves. Spot a dead, wrong or shady
            link? Hit the <Icon name="flag" size={12} className="inline" /> on its card and a moderator will check it.
          </p>
        </div>
        <nav aria-label="Footer">
          <p className="label text-muted">About OmniPlay</p>
          <ul className="mt-3 grid grid-cols-2 gap-x-8 gap-y-2 text-sm font-bold">
            {ABOUT_PAGES.map((p) => <li key={p.href}><Link href={p.href} className="hover:text-accent hover:underline">{p.label}</Link></li>)}
            {support && <li><Link href="/support" className="inline-flex items-center gap-1.5 hover:underline" {...sparkle}><BeatingHeart size={13} /> <ShinyText>Support us</ShinyText></Link></li>}
          </ul>
        </nav>
      </div>
      <p className="label mt-8 border-t-2 border-line/20 pt-5 text-muted">© {new Date().getFullYear()} OmniPlay · no accounts, ever</p>
    </footer>
  );
}

function FullScreen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center p-6">
      <div className="brut max-w-lg bg-surface p-8">
        <h1 className="display text-5xl">{title}</h1>
        <div className="mt-4 text-muted">{children}</div>
      </div>
    </div>
  );
}

export const Maintenance = ({ message }: { message: string }) => <FullScreen title="BRB 🔧">{message}</FullScreen>;

export const NotFound = () => (
  <FullScreen title="404">
    This playground doesn't exist (yet). <Link href="/" className="font-bold text-ink underline">Back to the directory →</Link>
  </FullScreen>
);

export function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center" aria-busy="true" aria-label="Loading">
      <span className="grid size-14 animate-pulse place-items-center border-[2.5px] border-line bg-accent text-accent-ink shadow-[5px_5px_0_var(--line)]">
        <Icon name="play" size={22} filled />
      </span>
    </div>
  );
}

export const PageLoader = () => <div className="grid h-[60dvh] place-items-center"><span className="label animate-pulse text-muted">Loading…</span></div>;

/** If the API can't be reached, show a retry screen instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <Offline />;
  }
}

function Offline() {
  const [busy, setBusy] = useState(false);
  return (
    <FullScreen title="Offline?">
      We couldn't reach OmniPlay. Check your connection and try again.
      <button type="button" className="btn btn-accent mt-5" disabled={busy} onClick={() => { setBusy(true); location.reload(); }}>Retry</button>
    </FullScreen>
  );
}
