import { useEffect, useRef } from 'react';
import { m } from 'motion/react';
import { Link, useLocation } from 'wouter';
import { Icon, type IconName } from './Icon';

// The About section: one list drives the header's About menu, the sub-navbar on these pages, the footer and
// the phone menu (Categories sheet), so they can never disagree.

export const ABOUT_PAGES: { href: string; label: string; desc: string; icon: IconName }[] = [
  { href: '/about', label: 'About us', desc: "What OmniPlay is and who it's for", icon: 'info' },
  { href: '/benefits', label: 'Benefits', desc: 'What you get as a visitor, supporter or site owner', icon: 'gift' },
  { href: '/methodology', label: 'Methodology', desc: 'How we check every site we list', icon: 'shield' },
  { href: '/request', label: 'Request a site', desc: "Suggest a website we're missing", icon: 'plus' },
  { href: '/dmca', label: 'DMCA', desc: 'Copyright policy and takedown requests', icon: 'doc' },
];

export const isAboutPath = (path: string) => ABOUT_PAGES.some((p) => p.href === path);

/** Sub-navbar under the header on every About page. Scrolls sideways on phones, current page kept in view. */
export function AboutNav() {
  const [location] = useLocation();
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    list.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [location]);

  return (
    <nav aria-label="About OmniPlay" className="glass sticky top-[60px] z-30 border-b-[2.5px] border-line">
      <ul ref={list} className="no-scrollbar mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4">
        {ABOUT_PAGES.map((p) => {
          const active = location === p.href;
          return (
            <li key={p.href} className="shrink-0">
              <Link href={p.href} aria-current={active ? 'page' : undefined}
                className={`relative flex items-center gap-2 px-3 py-3 text-sm font-extrabold ${active ? '' : 'text-muted hover:text-ink'}`}>
                <Icon name={p.icon} size={16} /> {p.label}
                {active && <m.span layoutId="about-underline" className="absolute inset-x-2 bottom-0 h-[3px] bg-accent" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
