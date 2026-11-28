import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { autoCrop, clampZoom, contentPx, draw, fillCrop, LOGO_SIZE, SAFE_INSET, ZOOM_MAX, ZOOM_MIN, type Analysis, type Crop } from './logo';
import { Button } from './ui';

// Square logo editor: drag to move/crop, slider / mouse wheel / +− keys to resize, quick Auto-fit and Fill,
// a background choice, and a live preview of the logo tile exactly as a site card shows it.

const VIEW = 240; // editor size in CSS px
const CHECKER = 'repeating-conic-gradient(#e6e6e3 0 25%, #fff 0 50%) 0 0 / 16px 16px';

type Props = { img: HTMLImageElement; analysis: Analysis; crop: Crop; onChange: (c: Crop) => void; cardColor: string };

export function LogoEditor({ img, analysis, crop, onChange, cardColor }: Props) {
  const editor = useRef<HTMLCanvasElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const latest = useRef({ crop, onChange }); // the wheel listener is attached once and reads these
  latest.current = { crop, onChange };

  useEffect(() => {
    for (const c of [editor.current, preview.current]) {
      const ctx = c?.getContext('2d');
      if (c && ctx) draw(ctx, img, analysis, crop, c.width);
    }
  }, [img, analysis, crop]);

  // Wheel zoom needs a non-passive listener so the page doesn't scroll at the same time.
  useEffect(() => {
    const c = editor.current;
    if (!c) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { crop: cur, onChange: change } = latest.current;
      change({ ...cur, zoom: clampZoom(cur.zoom * Math.exp(-e.deltaY * 0.0015)) });
    };
    c.addEventListener('wheel', onWheel, { passive: false });
    return () => c.removeEventListener('wheel', onWheel);
  }, []);

  const toOutput = LOGO_SIZE / VIEW; // CSS px → output px
  const down = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY };
  };
  const move = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!drag.current) return;
    const { x, y } = drag.current;
    drag.current = { x: e.clientX, y: e.clientY };
    onChange({ ...crop, dx: crop.dx + (e.clientX - x) * toOutput, dy: crop.dy + (e.clientY - y) * toOutput });
  };
  const key = (e: KeyboardEvent<HTMLCanvasElement>) => {
    const step = e.shiftKey ? 24 : 6;
    const moves: Record<string, Partial<Crop>> = {
      ArrowLeft: { dx: crop.dx - step }, ArrowRight: { dx: crop.dx + step },
      ArrowUp: { dy: crop.dy - step }, ArrowDown: { dy: crop.dy + step },
      '+': { zoom: clampZoom(crop.zoom * 1.1) }, '=': { zoom: clampZoom(crop.zoom * 1.1) }, '-': { zoom: clampZoom(crop.zoom / 1.1) },
    };
    if (!moves[e.key]) return;
    e.preventDefault();
    onChange({ ...crop, ...moves[e.key] });
  };

  const backgrounds = [
    { value: 'transparent', label: 'Transparent', swatch: CHECKER },
    { value: '#ffffff', label: 'White', swatch: '#ffffff' },
    { value: '#000000', label: 'Black', swatch: '#000000' },
    ...(analysis.background && !['#ffffff', '#000000'].includes(analysis.background)
      ? [{ value: analysis.background, label: 'Original background', swatch: analysis.background }] : []),
  ];
  const small = contentPx(analysis) < 160;

  return (
    <div className="grid gap-4 rounded-md border border-line bg-page p-3 md:grid-cols-[auto_1fr]">
      <div>
        <div className="relative" style={{ width: VIEW, height: VIEW, background: CHECKER }}>
          <canvas ref={editor} width={VIEW * 2} height={VIEW * 2} tabIndex={0}
            aria-label="Logo crop area. Drag or use arrow keys to move, scroll or + and − to resize."
            onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}
            onKeyDown={key}
            className="size-full cursor-grab touch-none rounded-sm outline-offset-2 active:cursor-grabbing" />
          {/* Guide: keep the logo inside this box and it matches every other card. */}
          <div aria-hidden="true" className="pointer-events-none absolute border border-dashed border-accent/70"
            style={{ inset: `${SAFE_INSET * 100}%` }} />
        </div>
        <p className="mt-1.5 text-xs text-muted" style={{ width: VIEW }}>Drag to move · scroll to resize. Keep the logo inside the dashed box.</p>
      </div>

      <div className="space-y-4">
        <label className="block">
          <span className="mb-1 flex justify-between text-xs font-medium text-secondary">
            <span>Size</span><span className="font-mono">{Math.round(crop.zoom * 100)}%</span>
          </span>
          <input type="range" min={ZOOM_MIN * 100} max={ZOOM_MAX * 100} step={1} value={Math.round(crop.zoom * 100)}
            onChange={(e) => onChange({ ...crop, zoom: Number(e.target.value) / 100 })} className="w-full accent-accent" />
        </label>

        <div className="flex flex-wrap gap-2">
          <Button onClick={() => onChange(autoCrop(analysis, crop.bg))} title="Trim empty margins and use the standard size">Auto-fit</Button>
          <Button onClick={() => onChange(fillCrop(analysis, crop.bg))} title="Fill the whole square (edges may be cropped)">Fill square</Button>
          <Button onClick={() => onChange({ ...crop, dx: 0, dy: 0 })}>Centre</Button>
        </div>

        <div>
          <span className="mb-1 block text-xs font-medium text-secondary">Background</span>
          <div className="flex flex-wrap items-center gap-2">
            {backgrounds.map((b) => (
              <button key={b.value} type="button" title={b.label} aria-label={b.label} aria-pressed={crop.bg === b.value}
                onClick={() => onChange({ ...crop, bg: b.value })}
                className={`size-8 rounded-md border ${crop.bg === b.value ? 'border-accent ring-2 ring-accent/40' : 'border-line'}`}
                style={{ background: b.swatch }} />
            ))}
            <label title="Custom colour" className="flex items-center gap-1.5 text-xs text-secondary">
              <input type="color" value={crop.bg.startsWith('#') ? crop.bg : '#ffffff'} onChange={(e) => onChange({ ...crop, bg: e.target.value })}
                className="h-8 w-10 rounded-md border border-line bg-surface" /> Custom
            </label>
          </div>
          <p className="mt-1 text-xs text-muted">Transparent shows on a white tile. Use a dark background for white logos.</p>
        </div>

        <div>
          <span className="mb-1 block text-xs font-medium text-secondary">On the card</span>
          <div className="relative aspect-[16/10] w-52 overflow-hidden rounded-sm border border-black"
            style={{ backgroundColor: cardColor, backgroundImage: 'radial-gradient(rgb(0 0 0 / .28) 1px, transparent 1.7px)', backgroundSize: '7px 7px' }}>
            <canvas ref={preview} width={160} height={160}
              className="absolute left-1/2 top-[61%] h-[56%] -translate-x-1/2 -translate-y-1/2 border-2 border-black bg-white shadow-[3px_3px_0_#000]" />
          </div>
        </div>

        {small && (
          <p className="text-xs text-[#8a5a00]">
            This logo is only {contentPx(analysis)}px across, so it may look soft on cards. A larger image or an SVG will be sharper.
          </p>
        )}
      </div>
    </div>
  );
}
