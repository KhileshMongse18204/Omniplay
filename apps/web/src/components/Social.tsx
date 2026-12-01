import type { MouseEvent, ReactNode } from 'react';
import { m } from 'motion/react';
import { useLocation } from 'wouter';
import type { SocialLink, SocialPlatform } from '../api';
import { useBoot, vars } from '../boot';
import { sparkle } from './Love';
import { spring } from './LinkCard';

// Community/support links ("Join Discord", "Support Donate"…), edited by the owner in admin Settings →
// Social links and delivered with bootstrap. Brand glyphs are inline SVG (24×24), like Icon.tsx: no icon
// font, no extra request. An unknown platform (API newer than this bundle) falls back to the globe.

type Brand = { color: string; ink?: string; shadow?: string; glyph: ReactNode };

const filled = (d: string) => <path fill="currentColor" d={d} />;

const BRANDS: Record<SocialPlatform, Brand> = {
  discord: {
    color: '#5865F2', ink: '#fff',
    glyph: filled('M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.865-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.74 19.74 0 0 0 3.677 4.37a.07.07 0 0 0-.032.028C.533 9.046-.32 13.58.099 18.058a.082.082 0 0 0 .031.056 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.873-1.295 1.226-1.994a.076.076 0 0 0-.042-.106 13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .078-.011c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.099.246.198.373.292a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.363 1.225 1.993a.076.076 0 0 0 .084.029 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.029zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z'),
  },
  telegram: {
    color: '#26A5E4', ink: '#fff',
    glyph: filled('M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z'),
  },
  reddit: {
    color: '#FF4500', ink: '#fff',
    glyph: filled('M12 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0zm5.01 4.744c.688 0 1.25.561 1.25 1.249a1.25 1.25 0 0 1-2.498.056l-2.597-.547-.8 3.747c1.824.07 3.48.632 4.674 1.488.308-.309.73-.491 1.207-.491.968 0 1.754.786 1.754 1.754 0 .716-.435 1.333-1.01 1.614a3.111 3.111 0 0 1 .042.52c0 2.694-3.13 4.87-7.004 4.87-3.874 0-7.004-2.176-7.004-4.87 0-.183.015-.366.043-.534A1.748 1.748 0 0 1 4.028 12c0-.968.786-1.754 1.754-1.754.463 0 .898.196 1.207.49 1.207-.883 2.878-1.43 4.744-1.487l.885-4.182a.342.342 0 0 1 .14-.197.35.35 0 0 1 .238-.042l2.906.617a1.214 1.214 0 0 1 1.108-.701zM9.25 12C8.561 12 8 12.562 8 13.25c0 .687.561 1.248 1.25 1.248.687 0 1.248-.561 1.248-1.249 0-.688-.561-1.249-1.249-1.249zm5.5 0c-.687 0-1.248.561-1.248 1.25 0 .687.561 1.248 1.249 1.248.688 0 1.249-.561 1.249-1.249 0-.687-.562-1.249-1.25-1.249zm-5.466 3.99a.327.327 0 0 0-.231.094.33.33 0 0 0 0 .463c.842.842 2.484.913 2.961.913.477 0 2.105-.056 2.961-.913a.361.361 0 0 0 .029-.463.33.33 0 0 0-.464 0c-.547.533-1.684.73-2.512.73-.828 0-1.979-.196-2.512-.73a.326.326 0 0 0-.232-.095z'),
  },
  x: {
    color: '#000', ink: '#fff', shadow: 'var(--line)',
    glyph: filled('M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932zM17.61 20.644h2.039L6.486 3.24H4.298z'),
  },
  youtube: {
    color: '#FF0000', ink: '#fff',
    glyph: filled('M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z'),
  },
  instagram: {
    color: '#E4405F', ink: '#fff',
    glyph: (
      <g fill="none" stroke="currentColor" strokeWidth={2.2}>
        <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
        <circle cx="12" cy="12" r="4.3" />
        <circle cx="17.6" cy="6.4" r="1.3" fill="currentColor" stroke="none" />
      </g>
    ),
  },
  facebook: {
    color: '#0866FF', ink: '#fff',
    glyph: filled('M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.413c0-3.026 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.971h-1.513c-1.491 0-1.956.93-1.956 1.886v2.264h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z'),
  },
  github: {
    color: '#181717', ink: '#fff', shadow: 'var(--line)',
    glyph: filled('M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12'),
  },
  donate: {
    // Same pink → gold as every other "Support us" call-out (index.css --love), so it reads as one thing.
    color: 'linear-gradient(135deg, var(--love), var(--love-2))', ink: 'var(--love-ink)', shadow: 'var(--love)',
    glyph: filled('M12 21.2s-8.6-5.1-10.3-10.6C.5 6.7 3 3.3 6.6 3.3c2.2 0 4 1.2 5.4 3.1 1.4-1.9 3.2-3.1 5.4-3.1 3.6 0 6.1 3.4 4.9 7.3C20.6 16.1 12 21.2 12 21.2z'),
  },
  website: {
    color: 'var(--surface-2)', shadow: 'var(--line)',
    glyph: (
      <g fill="none" stroke="currentColor" strokeWidth={2}>
        <circle cx="12" cy="12" r="9.5" />
        <path d="M2.5 12h19M12 2.5c2.6 2.8 3.9 6 3.9 9.5s-1.3 6.7-3.9 9.5c-2.6-2.8-3.9-6-3.9-9.5s1.3-6.7 3.9-9.5z" />
      </g>
    ),
  },
};

export const brandOf = (platform: string): Brand => BRANDS[platform as SocialPlatform] ?? BRANDS.website;

export function SocialIcon({ platform, size = 20, className }: { platform: string; size?: number; className?: string }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className}>{brandOf(platform).glyph}</svg>;
}

/** Hero strip: one brutalist tile per link (icon block + caption + label). Renders nothing when none are set. */
export function SocialLinks({ className = '' }: { className?: string }) {
  const links: SocialLink[] = useBoot().social ?? []; // ?? guards a cached bootstrap from before this field existed
  const [, navigate] = useLocation();
  if (!links.length) return null;
  // Donate can point at our own /support page: navigate in-app (plain clicks only; Ctrl/⌘-click still opens a tab).
  const linkProps = (url: string) => url.startsWith('/')
    ? { onClick: (e: MouseEvent) => { if (e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); navigate(url); } } }
    : { target: '_blank', rel: 'noopener noreferrer' };
  return (
    <nav aria-label="Community" className={className}>
      <ul className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
        {links.map((l, i) => {
          const b = brandOf(l.platform);
          return (
            <li key={`${l.platform}-${i}`}>
              <m.a href={l.url} {...linkProps(l.url)} {...(l.platform === 'donate' ? sparkle : {})}
                whileHover={{ y: -3 }} whileTap={{ scale: 0.96 }} transition={spring}
                className={`brut brut-hover flex items-center gap-3 bg-surface py-2 pl-2 pr-4 ${l.platform === 'donate' ? 'shine' : ''}`}
                style={vars({ '--c': b.shadow ?? b.color })}>
                <span className="grid size-10 shrink-0 place-items-center border-2 border-line" style={{ background: b.color, color: b.ink }}>
                  <SocialIcon platform={l.platform} className={l.platform === 'donate' ? 'heartbeat' : undefined} />
                </span>
                <span className="flex min-w-0 flex-col">
                  {l.caption && <span className="label truncate text-[10px] text-muted">{l.caption}</span>}
                  <span className="truncate font-extrabold leading-tight">{l.label || l.platform}</span>
                </span>
              </m.a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
