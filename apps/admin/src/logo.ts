// Logo editor maths, shared by the live preview and the final export. Every logo is saved as one 512×512
// square, so cards show all logos at the same size:
// - analyse() finds the logo's real content (trimming transparent or solid-colour margins) and any solid
//   background colour;
// - auto-fit scales by the content's AREA, not its longest side, so a wide wordmark and a square icon end up
//   about the same visual size (with a cap so wide/tall logos keep a margin);
// - the admin then drags (crop/move), zooms (resize) and picks a background; draw() renders that.
// The worker re-squares anything it receives, so other upload paths still come out the same shape.

export const LOGO_SIZE = 512;
/** Stored variant sizes; keep in sync with IMAGE_WIDTHS in packages/core/src/links.ts. */
export const LOGO_VARIANTS = [128, 256, 512] as const;

const TARGET = 0.6; // auto-fit: sqrt(content area) fills 60% of the square's side...
const MAX_FILL = 0.86; // ...but the content's longest side never exceeds 86% of it
export const SAFE_INSET = (1 - MAX_FILL) / 2; // as a fraction of the side, for the editor's guide box
export const ZOOM_MIN = 0.2;
export const ZOOM_MAX = 5;

export type Analysis = {
  w: number; h: number; // source size in px
  box: { x: number; y: number; w: number; h: number }; // the logo's content inside the source, in source px
  background: string | null; // a solid background colour the logo came on (#rrggbb), if any
};
/** zoom: 1 = auto-fit. dx/dy: shift of the content centre from the square's centre, in output px. */
export type Crop = { zoom: number; dx: number; dy: number; bg: string }; // bg: 'transparent' or #rrggbb

export function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that image. Try a PNG, JPG, WebP or SVG file.')); };
    img.src = url;
  });
}

const hex = (r: number, g: number, b: number) => `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;

export function analyse(img: HTMLImageElement): Analysis {
  const w = img.naturalWidth || LOGO_SIZE; // SVGs without a size report 0
  const h = img.naturalHeight || LOGO_SIZE;
  const full = { x: 0, y: 0, w, h };
  // Scan a downscaled copy: plenty to find the margins, and fast even for huge files.
  const k = Math.min(1, 256 / Math.max(w, h));
  const aw = Math.max(1, Math.round(w * k));
  const ah = Math.max(1, Math.round(h * k));
  const ctx = Object.assign(document.createElement('canvas'), { width: aw, height: ah }).getContext('2d', { willReadFrequently: true });
  if (!ctx) return { w, h, box: full, background: null };
  ctx.drawImage(img, 0, 0, aw, ah);
  const d = ctx.getImageData(0, 0, aw, ah).data;
  const at = (x: number, y: number) => { const i = (y * aw + x) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; };

  const corners = [at(0, 0), at(aw - 1, 0), at(0, ah - 1), at(aw - 1, ah - 1)];
  const ref = corners[0];
  const differs = (r: number, g: number, b: number) => Math.max(Math.abs(r - ref[0]), Math.abs(g - ref[1]), Math.abs(b - ref[2])) > 28;
  const transparentBg = corners.every((c) => c[3] < 16);
  const solidBg = !transparentBg && corners.every((c) => c[3] > 240 && !differs(c[0], c[1], c[2]));
  if (!transparentBg && !solidBg) return { w, h, box: full, background: null }; // busy edges: keep the whole image

  let x0 = aw, y0 = ah, x1 = -1, y1 = -1;
  for (let y = 0; y < ah; y++) {
    for (let x = 0; x < aw; x++) {
      const i = (y * aw + x) * 4;
      const content = d[i + 3] > 16 && (transparentBg || differs(d[i], d[i + 1], d[i + 2]));
      if (content) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  }
  const box = x1 < 0 ? full : { x: x0 / k, y: y0 / k, w: (x1 - x0 + 1) / k, h: (y1 - y0 + 1) / k };
  return { w, h, box, background: solidBg ? hex(ref[0], ref[1], ref[2]) : null };
}

/** Output px per source px at zoom 1. */
function autoScale(a: Analysis): number {
  const { w, h } = a.box;
  return Math.min((TARGET * LOGO_SIZE) / Math.sqrt(w * h), (MAX_FILL * LOGO_SIZE) / Math.max(w, h));
}

export const autoCrop = (a: Analysis, bg = a.background ?? 'transparent'): Crop => ({ zoom: 1, dx: 0, dy: 0, bg });

/** Whole image covering the square (edges cropped), centred on the image itself. */
export function fillCrop(a: Analysis, bg: string): Crop {
  const zoom = clampZoom(LOGO_SIZE / Math.min(a.w, a.h) / autoScale(a));
  const s = autoScale(a) * zoom;
  return { zoom, dx: (a.box.x + a.box.w / 2 - a.w / 2) * s, dy: (a.box.y + a.box.h / 2 - a.h / 2) * s, bg };
}

export const clampZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));

/** Renders the logo square into a size×size canvas context. */
export function draw(ctx: CanvasRenderingContext2D, img: HTMLImageElement, a: Analysis, crop: Crop, size: number) {
  const k = size / LOGO_SIZE;
  ctx.clearRect(0, 0, size, size);
  if (crop.bg !== 'transparent') { ctx.fillStyle = crop.bg; ctx.fillRect(0, 0, size, size); }
  const s = autoScale(a) * crop.zoom * k;
  const x = size / 2 + crop.dx * k - (a.box.x + a.box.w / 2) * s;
  const y = size / 2 + crop.dy * k - (a.box.y + a.box.h / 2) * s;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, x, y, a.w * s, a.h * s);
}

/** The final 512×512 PNG that gets uploaded (transparency kept). */
export function exportLogo(img: HTMLImageElement, a: Analysis, crop: Crop): Promise<Blob> {
  const canvas = Object.assign(document.createElement('canvas'), { width: LOGO_SIZE, height: LOGO_SIZE });
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error('Canvas is not available in this browser'));
  draw(ctx, img, a, crop, LOGO_SIZE);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not create the logo image'))), 'image/png'));
}

/** Content size in source px, to warn about logos that will look soft when scaled up. */
export const contentPx = (a: Analysis) => Math.round(Math.max(a.box.w, a.box.h));
