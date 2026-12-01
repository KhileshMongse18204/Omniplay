import { useEffect } from 'react';
import { m, useDragControls } from 'motion/react';
import { Link, useLocation } from 'wouter';
import { useBoot, useCategories, useCategoryTree } from '../boot';
import { ABOUT_PAGES } from '../components/AboutNav';
import { Icon } from '../components/Icon';
import { BeatingHeart, ShinyText, sparkle } from '../components/Love';
import { ui } from '../store';

// Phones/tablets: the desktop sidebar's full category tree (every category with its subcategories) in a
// bottom sheet. Opened from the header's Categories button and the first chip of the directory rail.
// Only the top bar drags (so the list itself scrolls normally); tap outside, ✕ or Esc also close it.

export default function CategorySheet() {
  const boot = useBoot();
  const tree = useCategoryTree();
  const byId = useCategories();
  const [location] = useLocation();
  const drag = useDragControls();
  const close = () => ui.set({ categoriesOpen: false });

  const slug = location.startsWith('/c/') ? decodeURIComponent(location.slice(3)) : undefined;
  const active = slug ? boot.categories.find((c) => c.slug === slug) : undefined;
  const activeTop = active?.parentId ? byId.get(active.parentId) : active;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Link navigates after this runs; the timeout waits for the page to unlock scrolling, then lands on the
  // site grid instead of leaving the visitor at the hero.
  const picked = () => {
    close();
    setTimeout(() => document.getElementById('directory')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };

  return (
    <>
      <m.div className="fixed inset-0 z-50 bg-black/50" onClick={close} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
      <m.div role="dialog" aria-modal="true" aria-label="Browse categories"
        drag="y" dragListener={false} dragControls={drag} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }}
        onDragEnd={(_, info) => { if (info.offset.y > 100 || info.velocity.y > 700) close(); }}
        initial={{ y: '110%' }} animate={{ y: 0 }} exit={{ y: '110%' }} transition={{ type: 'spring', stiffness: 380, damping: 34 }}
        className="brut fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[85dvh] max-w-lg flex-col bg-surface md:bottom-8">
        <div onPointerDown={(e) => drag.start(e)} className="shrink-0 cursor-grab touch-none px-5 pt-3">
          <div className="mx-auto mb-4 h-1.5 w-12 bg-muted/50" />
          <div className="flex items-center justify-between pb-4">
            <div>
              <h2 className="display text-2xl">Categories</h2>
              <p className="label mt-1.5 text-muted">{tree.length} categories · {boot.stats.links} sites</p>
            </div>
            <button type="button" onClick={close} onPointerDown={(e) => e.stopPropagation()} aria-label="Close" className="btn p-2">
              <Icon name="close" size={16} />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto overscroll-contain px-5 pb-10">
          <Link href="/" onClick={picked} aria-current={location === '/' ? 'page' : undefined}
            className={`flex items-center gap-3 border-[2.5px] border-line p-3 font-extrabold ${location === '/' ? 'bg-accent text-accent-ink' : ''}`}>
            <span className="text-xl" aria-hidden="true">✦</span>
            <span className="flex-1">All sites</span>
            <span className="label">{boot.stats.links}</span>
          </Link>

          <ul className="mt-3 space-y-3">
            {tree.map(({ top, children }) => (
              <li key={top.id} className={`border-[2.5px] border-line ${activeTop?.id === top.id ? 'shadow-[4px_4px_0_var(--accent)]' : ''}`}>
                <Link href={`/c/${top.slug}`} onClick={picked} aria-current={active?.id === top.id ? 'page' : undefined}
                  className="halftone flex items-center gap-3 p-3 text-black" style={{ backgroundColor: top.color }}>
                  <span className="text-2xl" aria-hidden="true">{top.icon}</span>
                  <span className="display flex-1 text-lg leading-none">{top.name}</span>
                  <span className="label">{top.count} sites</span>
                  <Icon name="arrow" size={16} />
                </Link>
                {children.length > 0 && (
                  <div className="flex flex-wrap gap-2 border-t-[2.5px] border-line p-3">
                    {children.map((c) => {
                      const on = active?.id === c.id;
                      return (
                        <Link key={c.id} href={`/c/${c.slug}`} onClick={picked} aria-current={on ? 'page' : undefined}
                          className={`flex items-center gap-1.5 border-2 border-line px-3 py-2 text-[13px] font-bold ${on ? 'bg-accent text-accent-ink' : 'bg-bg'}`}>
                          <span aria-hidden="true">{c.icon}</span>{c.name}
                          <span className={`label text-[10px] ${on ? '' : 'text-muted'}`}>{c.count}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </li>
            ))}
          </ul>

          {/* Phones have no top nav: this sheet is their menu for the About pages too. */}
          <nav aria-label="About OmniPlay" className="mt-6 border-t-[2.5px] border-line pt-5">
            <p className="label text-muted">About OmniPlay</p>
            <ul className="mt-3 grid grid-cols-2 gap-2">
              {ABOUT_PAGES.map((p) => (
                <li key={p.href}>
                  <Link href={p.href} onClick={close} aria-current={location === p.href ? 'page' : undefined}
                    className={`flex h-full items-center gap-2 border-2 border-line px-3 py-2.5 text-[13px] font-bold ${location === p.href ? 'bg-accent text-accent-ink' : 'bg-bg'}`}>
                    <Icon name={p.icon} size={15} /> {p.label}
                  </Link>
                </li>
              ))}
              {boot.site.support && (
                <li>
                  <Link href="/support" onClick={close} {...sparkle} className="flex h-full items-center gap-2 border-2 border-line bg-bg px-3 py-2.5 text-[13px] font-bold">
                    <BeatingHeart size={15} /> <ShinyText>Support us</ShinyText>
                  </Link>
                </li>
              )}
            </ul>
          </nav>
        </div>
      </m.div>
    </>
  );
}
