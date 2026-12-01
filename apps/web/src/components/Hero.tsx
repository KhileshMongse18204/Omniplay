import { Suspense } from 'react';
import { m } from 'motion/react';
import { Link } from 'wouter';
import { useBoot, useCategories, useRings } from '../boot';
import { seenKeys } from '../stories';
import { ui, useUI } from '../store';
import { SurpriseButton } from './Chrome';
import { BeatingHeart, Magnetic, sparkle } from './Love';
import { Poster } from './Poster';
import { SocialLinks } from './Social';

// Intro: expressive headline + live stats, then the Story rings rail. Bootstrap data only, so it renders
// without waiting for links.

export function Hero() {
  const boot = useBoot();
  return (
    <section className="mx-auto max-w-7xl px-4 pt-8 md:pt-14">
      <div>
        <p className="label inline-flex items-center gap-2 border-2 border-line bg-surface px-2.5 py-1">
          <span className="size-2 animate-pulse bg-accent" /> Website discovery · hand-checked
        </p>
        <h1 className="display mt-5 text-[clamp(1.8rem,9.2vw,5.9rem)]">
          Every<br />playground<br />on the <span className="bg-accent px-2 text-accent-ink [box-decoration-break:clone]">internet.</span>
        </h1>
        <p className="mt-5 max-w-lg text-base text-muted md:text-lg">
          Movies, music, games, anime and manga: {boot.stats.links} sites that actually load, sorted by what you're in the
          mood for. Nothing to sign up for.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <SurpriseButton className="btn btn-accent" />
          {boot.site.support && (
            <Magnetic reach={12}>
              <Link href="/support" className="btn btn-love shine" {...sparkle}><BeatingHeart inherit /> Support us</Link>
            </Magnetic>
          )}
        </div>
        <dl className="mt-8 flex gap-8">
          {[[boot.stats.links, 'sites'], [boot.stats.categories, 'categories'], ['24/7', 'link checks']].map(([n, label]) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="label text-muted">{label}</dt>
              <dd className="display text-4xl">{n}</dd>
            </div>
          ))}
        </dl>
        <SocialLinks className="mt-8" />
      </div>
      <Suspense fallback={<div className="mt-10 h-28" />}>
        <StoriesRail />
      </Suspense>
    </section>
  );
}

/**
 * Instagram-style rings, one per top-level category. Rings with new releases come first and show the latest
 * poster; a ring turns grey once everything in it has been seen on this device.
 */
function StoriesRail() {
  const rings = useRings();
  const byId = useCategories();
  useUI((s) => s.story); // re-read "seen" when the viewer closes
  const seen = seenKeys();
  if (!rings.length) return null;
  const releases = rings.some((r) => r.releases);
  return (
    <div className="mt-12">
      <p className="label mb-3 text-muted">{releases ? 'Stories · new movies, games & more' : 'Stories · tap to binge the best of each'}</p>
      <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-3 pt-1">
        {rings.map((r, i) => {
          const c = byId.get(r.categoryId)!;
          const fresh = r.frames.some((f) => !seen.has(f.key));
          return (
            <button key={r.categoryId} type="button" onClick={() => ui.set({ story: i })}
              aria-label={`${c.name} stories${fresh && r.releases ? ', new' : ''}`} className="flex w-20 shrink-0 flex-col items-center gap-2">
              <m.span whileHover={{ scale: 1.08, rotate: 8 }} whileTap={{ scale: 0.9 }}
                className="relative grid size-[76px] place-items-center rounded-full p-[3px]"
                style={{ background: fresh ? `conic-gradient(${c.color}, var(--accent), ${c.color})` : 'var(--muted)' }}>
                <span className="grid size-full place-items-center overflow-hidden rounded-full border-[3px] border-bg bg-surface text-3xl" aria-hidden="true">
                  {r.cover ? <Poster poster={r.cover} sizes="76px" className="size-full" /> : c.icon}
                </span>
                {fresh && r.releases && (
                  <span aria-hidden="true" className="label absolute -bottom-1 left-1/2 -translate-x-1/2 border-2 border-black bg-accent px-1 text-[9px] leading-tight text-accent-ink">New</span>
                )}
              </m.span>
              <span className="label w-full truncate text-center text-[10px]">{c.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
