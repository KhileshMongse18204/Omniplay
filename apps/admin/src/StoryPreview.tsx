import { useEffect, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { clampPZoom, drawPoster, POSTER_W, releaseLabel, STORY_TYPES, type PosterCrop, type StoryType } from './story';

// Live story preview: the public story viewer's layout (apps/web/src/overlays/StoryViewer.tsx → ReleaseFrame)
// in the site's default dark theme, drawn at a real phone size (390 px wide) and scaled down, so line breaks
// match what visitors see. While a new poster is being edited, drag it inside the phone to reposition and
// scroll / +− to zoom. Keep in sync with the viewer.

const PHONE_W = 390;
const PHONE_H = Math.round((PHONE_W * 16) / 9);
export const VIEW_W = 270;
const SCALE = VIEW_W / PHONE_W;

// The site's default theme (apps/web/src/index.css). Fonts are approximated with system fonts.
const C = { surface: '#15151d', ink: '#f4f1ea', muted: '#a6a2b2', accent: '#b6ff3b', accentInk: '#0b0b0f' };
const display: CSSProperties = { fontWeight: 900, textTransform: 'uppercase', letterSpacing: '-0.015em', lineHeight: 0.9 };
const label: CSSProperties = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', fontWeight: 700, fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase' };
const halftone: CSSProperties = { backgroundImage: 'radial-gradient(rgb(0 0 0 / .28) 1px, transparent 1.7px)', backgroundSize: '7px 7px' };

export type PreviewData = {
  type: StoryType; title: string; description: string; releaseDate: string | null; comingSoon: boolean; cta: string;
  siteTitle: string; siteHost: string; siteLogo: string | null; ringName: string; ringIcon: string; ringColor: string; duration: number;
};
export type PreviewPoster =
  | { kind: 'edit'; img: HTMLImageElement; crop: PosterCrop; onCrop: (update: (c: PosterCrop) => PosterCrop) => void }
  | { kind: 'url'; url: string }
  | null;

export function StoryPreview({ data, poster, hideText }: { data: PreviewData; poster: PreviewPoster; hideText: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const latest = useRef(poster);
  latest.current = poster;
  const edit = poster?.kind === 'edit' ? poster : null;

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (edit && ctx) drawPoster(ctx, edit.img, edit.crop, canvas.current!.width);
  }, [edit?.img, edit?.crop]);

  // Wheel zoom needs a non-passive listener so the dialog doesn't scroll at the same time.
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const onWheel = (e: WheelEvent) => {
      const p = latest.current;
      if (p?.kind !== 'edit') return;
      e.preventDefault();
      const k = Math.exp(-e.deltaY * 0.0015);
      p.onCrop((c) => ({ ...c, zoom: clampPZoom(c.zoom * k) }));
    };
    c.addEventListener('wheel', onWheel, { passive: false });
    return () => c.removeEventListener('wheel', onWheel);
  }, [!!edit]);

  const toOutput = POSTER_W / VIEW_W; // screen px → poster px
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drag.current || !edit) return;
    const ddx = (e.clientX - drag.current.x) * toOutput;
    const ddy = (e.clientY - drag.current.y) * toOutput;
    drag.current = { x: e.clientX, y: e.clientY };
    edit.onCrop((c) => ({ ...c, dx: c.dx + ddx, dy: c.dy + ddy }));
  };
  const key = (e: KeyboardEvent<HTMLCanvasElement>) => {
    if (!edit) return;
    const step = e.shiftKey ? 60 : 15;
    const moves: Record<string, (c: PosterCrop) => Partial<PosterCrop>> = {
      ArrowLeft: (c) => ({ dx: c.dx - step }), ArrowRight: (c) => ({ dx: c.dx + step }),
      ArrowUp: (c) => ({ dy: c.dy - step }), ArrowDown: (c) => ({ dy: c.dy + step }),
      '+': (c) => ({ zoom: clampPZoom(c.zoom * 1.1) }), '=': (c) => ({ zoom: clampPZoom(c.zoom * 1.1) }), '-': (c) => ({ zoom: clampPZoom(c.zoom / 1.1) }),
    };
    const m = moves[e.key];
    if (!m) return;
    e.preventDefault();
    edit.onCrop((c) => ({ ...c, ...m(c) }));
  };

  const dark = !!poster;
  const type = STORY_TYPES[data.type];
  const release = releaseLabel(data);

  return (
    <div className="relative shrink-0 overflow-hidden rounded-[14px] bg-black shadow-[0_0_0_5px_#0b0b0b,0_10px_30px_rgb(0_0_0/0.25)]"
      style={{ width: VIEW_W, height: PHONE_H * SCALE }}>
      <div className="absolute left-0 top-0 overflow-hidden" style={{ width: PHONE_W, height: PHONE_H, transform: `scale(${SCALE})`, transformOrigin: '0 0', color: C.ink, background: C.surface }}>
        {edit ? (
          <canvas ref={canvas} width={720} height={1280} tabIndex={0}
            aria-label="Poster crop. Drag or use the arrow keys to move it, scroll or + and − to zoom."
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY }; }}
            onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)} onKeyDown={key}
            className="absolute inset-0 size-full cursor-grab touch-none outline-offset-[-6px] active:cursor-grabbing" />
        ) : poster?.kind === 'url' ? (
          <img src={poster.url} alt="" className="absolute inset-0 size-full object-cover" />
        ) : (
          <div className="absolute inset-0" style={{ ...halftone, backgroundColor: data.ringColor, opacity: 0.9 }} />
        )}

        {!hideText && (
          <div className="pointer-events-none absolute inset-0">
            {dark && <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/70 to-transparent" />}
            <div className="absolute inset-x-3 top-3 flex gap-1">
              <span className={`h-1 flex-1 overflow-hidden ${dark ? 'bg-white/35' : 'bg-black/25'}`}>
                <span className={`block h-full origin-left ${dark ? 'bg-white' : 'bg-black'}`} style={{ animation: `story-fill ${data.duration}s linear infinite` }} />
              </span>
              <span className={`h-1 flex-1 ${dark ? 'bg-white/35' : 'bg-black/25'}`} />
            </div>
            <div className={`absolute inset-x-3 top-6 flex items-center gap-2 ${dark ? 'text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.6)]' : 'text-black'}`}>
              <span className="text-2xl">{data.ringIcon}</span>
              <span style={{ ...display, fontSize: 14 }}>{data.ringName}</span>
              <span className="ml-auto grid size-9 place-items-center border-2 border-black bg-white/80 text-sm text-black [text-shadow:none]">✕</span>
            </div>

            {!dark && (
              <div className="absolute inset-x-0 top-[22%] flex justify-center">
                <LogoTile src={data.siteLogo} title={data.siteTitle} width="44%" />
              </div>
            )}
            <div className={`absolute inset-x-0 bottom-0 px-4 pb-6 ${dark ? 'bg-gradient-to-t from-black via-black/75 to-transparent pt-28 text-white' : 'pt-4'}`}>
              <div style={dark ? undefined : { background: C.surface, border: `2.5px solid ${C.ink}`, boxShadow: '5px 5px 0 #000', padding: 16 }}>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="border-2 border-black bg-white px-1.5 py-0.5 text-black" style={label}>{type.icon} {type.label}</span>
                  <span className="border-2 border-black px-1.5 py-0.5" style={{ ...label, background: release.soon ? C.accent : data.ringColor, color: release.soon ? C.accentInk : '#000' }}>{release.text}</span>
                  {release.sub && <span style={{ ...label, color: dark ? 'rgb(255 255 255 / .75)' : C.muted }}>{release.sub}</span>}
                </div>
                <h2 className="mt-2 [overflow-wrap:anywhere] [text-wrap:balance]" style={{ ...display, fontSize: 35 }}>{data.title || 'Title'}</h2>
                {data.description && <p className="mt-2 line-clamp-3 text-sm" style={{ color: dark ? 'rgb(255 255 255 / .85)' : C.muted }}>{data.description}</p>}
                <div className="mt-3 flex items-center gap-2">
                  {dark && <LogoTile src={data.siteLogo} title={data.siteTitle} width={32} />}
                  <span style={label}>on {data.siteTitle || 'website'}</span>
                  <span className="truncate" style={{ ...label, color: dark ? 'rgb(255 255 255 / .6)' : C.muted }}>{data.siteHost}</span>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-center gap-2"
                style={{ padding: '11px 18px', fontWeight: 800, border: `2.5px solid ${C.ink}`, background: C.accent, color: C.accentInk, boxShadow: `4px 4px 0 ${C.ink}` }}>
                {data.cta} <span aria-hidden="true">↗</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function LogoTile({ src, title, width }: { src: string | null; title: string; width: number | string }) {
  const initials = title.replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('') || '?';
  return (
    <span className="grid aspect-square shrink-0 place-items-center overflow-hidden border-[2.5px] border-black bg-white shadow-[3px_3px_0_#000]"
      style={{ width, rotate: typeof width === 'string' ? '-1deg' : undefined }}>
      {src ? <img src={src} alt="" className="size-full object-contain" />
        : <span className="text-black" style={{ ...display, fontSize: typeof width === 'number' ? width * 0.36 : 48 }}>{initials}</span>}
    </span>
  );
}
