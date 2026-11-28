import { useEffect, useState } from 'react';
import { m } from 'motion/react';
import { hostOf, trackClick, type Card, type Story } from '../api';
import { useCategories, useRings, vars } from '../boot';
import { Icon } from '../components/Icon';
import { Logo } from '../components/Logo';
import { Poster } from '../components/Poster';
import { ctaText, firstUnseen, markSeen, releaseLabel, STORY_TYPES, type Frame } from '../stories';
import { ui } from '../store';

// Full-screen "Stories". A ring plays its staff-written stories (new movies, games… with a poster, release
// badge and a button to the site) or, for auto stories, its top sites. Tap right/left to move, hold (or
// Space) to pause, swipe down to close; it opens at the first story this device hasn't seen. The progress
// bar is a CSS animation, so there's no JS timer to keep in sync, and it pauses while the tab is hidden.
// The admin's live preview (apps/admin/src/StoryPreview.tsx) mirrors the story layout: keep them in sync.

const SITE_SECONDS = 5;

export default function StoryViewer({ start }: { start: number }) {
  const rings = useRings();
  const byId = useCategories();
  const [ri, setRi] = useState(() => Math.min(start, rings.length - 1));
  const [fi, setFi] = useState(() => firstUnseen(rings[Math.min(start, rings.length - 1)]));
  const [held, setHeld] = useState(false);
  const [hidden, setHidden] = useState(() => document.hidden);
  const ring = rings[ri];
  const frame = ring.frames[Math.min(fi, ring.frames.length - 1)];
  const cat = byId.get(ring.categoryId)!;
  const paused = held || hidden;

  const close = () => ui.set({ story: null });
  const next = () => {
    if (fi < ring.frames.length - 1) setFi(fi + 1);
    else if (ri < rings.length - 1) { setRi(ri + 1); setFi(firstUnseen(rings[ri + 1])); } else close();
  };
  const prev = () => {
    if (fi > 0) setFi(fi - 1);
    else if (ri > 0) { setRi(ri - 1); setFi(0); }
  };
  // The frame after this one, so its poster can download while this one plays.
  const upcoming: Frame | undefined = ring.frames[fi + 1] ?? rings[ri + 1]?.frames[firstUnseen(rings[ri + 1])];

  useEffect(() => markSeen(frame.key), [frame.key]);
  useEffect(() => {
    const onVis = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') next();
      if (e.key === 'ArrowLeft') prev();
      if (e.key === ' ') { e.preventDefault(); setHeld((h) => !h); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const story = frame.kind === 'story' ? frame.story : null;
  const dark = !!story?.poster; // light UI over a poster, black UI over the category colour
  const seconds = story ? story.duration : SITE_SECONDS;

  return (
    <m.div role="dialog" aria-modal="true" aria-label={`${cat.name} stories`}
      className="fixed inset-0 z-50 grid place-items-center bg-black/85 backdrop-blur-sm"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <m.div
        drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.05, bottom: 0.7 }}
        onDragEnd={(_, info) => { if (info.offset.y > 120 || info.velocity.y > 800) close(); }}
        initial={{ y: 80, scale: 0.92 }} animate={{ y: 0, scale: 1 }} exit={{ y: 120, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        className="relative h-dvh w-full max-w-[440px] overflow-hidden bg-surface md:h-[88dvh] md:border-[2.5px] md:border-line"
        style={vars({ '--c': cat.color })}
      >
        {dark ? (
          <>
            <m.div key={frame.key} initial={{ opacity: 0, scale: 1.06 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.45 }} className="absolute inset-0 bg-black">
              <Poster poster={story!.poster!} sizes="(min-width: 440px) 440px, 100vw" eager className="absolute inset-0 size-full" />
            </m.div>
            <div className="absolute inset-x-0 top-0 z-[15] h-32 bg-gradient-to-b from-black/70 to-transparent" />
          </>
        ) : (
          <div className="halftone absolute inset-0 opacity-90" style={{ backgroundColor: cat.color }} />
        )}
        {upcoming?.kind === 'story' && upcoming.story.poster && (
          <span aria-hidden="true" className="pointer-events-none absolute size-px overflow-hidden opacity-0">
            <Poster poster={upcoming.story.poster} sizes="(min-width: 440px) 440px, 100vw" eager className="size-px" />
          </span>
        )}

        <div className="absolute inset-x-3 top-3 z-20 flex gap-1">
          {ring.frames.map((f, k) => (
            <span key={k} className={`h-1 flex-1 overflow-hidden ${dark ? 'bg-white/35' : 'bg-black/25'}`}>
              <span key={`${ri}-${fi}-${k}`} className={`block h-full origin-left ${dark ? 'bg-white' : 'bg-black'}`}
                onAnimationEnd={k === fi ? next : undefined}
                style={k < fi ? { transform: 'scaleX(1)' }
                  : k === fi ? { animation: `story-fill ${seconds}s linear forwards`, animationPlayState: paused ? 'paused' : 'running' }
                    : { transform: 'scaleX(0)' }} />
            </span>
          ))}
        </div>
        <div className={`absolute inset-x-3 top-6 z-20 flex items-center gap-2 ${dark ? 'text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.6)]' : 'text-black'}`}>
          <span className="text-2xl" aria-hidden="true">{cat.icon}</span>
          <span className="display text-sm">{cat.name}</span>
          {paused && <span className="label text-[10px] opacity-80">Paused</span>}
          <button type="button" onClick={close} aria-label="Close stories" className="ml-auto grid size-9 place-items-center border-2 border-black bg-white/80 text-black [text-shadow:none]">
            <Icon name="close" size={16} />
          </button>
        </div>

        {/* Tap zones: left third = back, rest = forward; holding anywhere pauses. */}
        <div className="absolute inset-0 z-10 flex" onPointerDown={() => setHeld(true)} onPointerUp={() => setHeld(false)} onPointerLeave={() => setHeld(false)}>
          <button type="button" aria-label="Previous" className="w-1/3 cursor-w-resize" onClick={prev} />
          <button type="button" aria-label="Next" className="flex-1 cursor-e-resize" onClick={next} />
        </div>

        {story ? <ReleaseFrame key={frame.key} story={story} color={cat.color} dark={dark} /> : <SiteFrame key={`${ri}-${fi}`} card={(frame as Extract<Frame, { kind: 'site' }>).card} color={cat.color} />}
      </m.div>
    </m.div>
  );
}

/** A staff-written story. Text sits on a scrim over the poster, or in a card over the colour when there's none. */
function ReleaseFrame({ story, color, dark }: { story: Story; color: string; dark: boolean }) {
  const type = STORY_TYPES[story.type];
  const release = releaseLabel(story);
  return (
    <>
      {!dark && (
        <m.div initial={{ opacity: 0, y: 30, rotate: -2 }} animate={{ opacity: 1, y: 0, rotate: -1 }} transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          className="pointer-events-none absolute inset-x-0 top-[22%] z-10 flex justify-center">
          <Logo image={story.siteImage} title={story.siteTitle} sizes="180px" eager className="w-[44%]" />
        </m.div>
      )}
      <m.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 24, delay: 0.05 }}
        className={`pointer-events-none absolute inset-x-0 bottom-0 z-20 px-4 pb-6 ${dark ? 'bg-gradient-to-t from-black via-black/75 to-transparent pt-28 text-white' : 'pt-4'}`}>
        <div className={dark ? '' : 'brut bg-surface p-4'} style={dark ? undefined : vars({ '--c': '#000' })}>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="label border-2 border-black bg-white px-1.5 py-0.5 text-[10px] text-black">{type.icon} {type.label}</span>
            <span className={`label border-2 border-black px-1.5 py-0.5 text-[10px] ${release.soon ? 'bg-accent text-accent-ink' : 'text-black'}`}
              style={release.soon ? undefined : { backgroundColor: color }}>{release.text}</span>
            {release.sub && <span className={`label text-[10px] ${dark ? 'text-white/75' : 'text-muted'}`}>{release.sub}</span>}
          </div>
          <h2 className="display mt-2 text-[clamp(2rem,9vw,2.6rem)] [text-wrap:balance]">{story.title}</h2>
          {story.description && <p className={`mt-2 line-clamp-3 text-sm ${dark ? 'text-white/85' : 'text-muted'}`}>{story.description}</p>}
          <div className="mt-3 flex items-center gap-2">
            {dark && <Logo image={story.siteImage} title={story.siteTitle} sizes="32px" className="w-8" />}
            <span className="label text-[10px]">on {story.siteTitle}</span>
            <span className={`label truncate text-[10px] ${dark ? 'text-white/60' : 'text-muted'}`}>{hostOf(story.siteUrl)}</span>
          </div>
        </div>
        <a href={story.url} target="_blank" rel="noopener noreferrer nofollow" onClick={() => trackClick(story.linkId)}
          className="btn btn-accent pointer-events-auto mt-3 w-full justify-center">
          {ctaText(story)} <Icon name="external" size={16} />
        </a>
      </m.div>
    </>
  );
}

/** Auto story: one of the category's top sites (logo tile, description, open button). */
function SiteFrame({ card, color }: { card: Card; color: string }) {
  return (
    <>
      <m.div initial={{ opacity: 0, y: 30, rotate: -2 }} animate={{ opacity: 1, y: 0, rotate: -1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 20 }}
        className="pointer-events-none absolute inset-x-5 top-24 z-10">
        <div className="brut halftone relative aspect-[16/10] overflow-hidden" style={vars({ '--c': '#000', backgroundColor: color })}>
          <Logo image={card.image} title={card.title} sizes="200px" eager
            className="absolute left-1/2 top-1/2 h-[62%] -translate-x-1/2 -translate-y-1/2" />
        </div>
      </m.div>
      <div className="absolute inset-x-4 bottom-6 z-20 space-y-3">
        <div className="brut bg-surface p-4" style={vars({ '--c': '#000' })}>
          <p className="label text-muted">{hostOf(card.url)}</p>
          <h2 className="display mt-1 text-3xl">{card.title}</h2>
          <p className="mt-2 text-sm text-muted">{card.description}</p>
        </div>
        <a href={card.url} target="_blank" rel="noopener noreferrer nofollow" onClick={() => trackClick(card.id)}
          className="btn btn-accent w-full justify-center">
          Open site <Icon name="external" size={16} />
        </a>
      </div>
    </>
  );
}
