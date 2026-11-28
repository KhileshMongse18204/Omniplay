// Story editor helpers: labels shared with the public viewer, and the poster crop maths behind the live preview
// and the final upload. Labels mirror apps/web/src/stories.ts (keep them in sync).
//
// Posters are 9:16 (1080×1920). Crop model: zoom 1 = the image just covers the frame; below 1 the whole image
// shows on a blurred or solid background (good for landscape key art); dx/dy move it, in output px.

export { loadImage } from './logo';

export const POSTER_W = 1080;
export const POSTER_H = 1920;
/** Stored widths; keep in sync with POSTER_WIDTHS in packages/core/src/links.ts. */
export const POSTER_VARIANTS = [360, 720, 1080] as const;
export const PZOOM_MIN = 0.3;
export const PZOOM_MAX = 4;

export type StoryType = 'movie' | 'series' | 'game' | 'anime' | 'music' | 'book' | 'other';
export const STORY_TYPES: Record<StoryType, { icon: string; label: string; verb: string }> = {
  movie: { icon: '🎬', label: 'Movie', verb: 'Watch' },
  series: { icon: '📺', label: 'Series', verb: 'Watch' },
  game: { icon: '🎮', label: 'Game', verb: 'Play' },
  anime: { icon: '🌸', label: 'Anime', verb: 'Watch' },
  music: { icon: '🎵', label: 'Music', verb: 'Listen' },
  book: { icon: '📚', label: 'Book', verb: 'Read' },
  other: { icon: '✨', label: 'New', verb: 'Open' },
};

export const ctaText = (s: { cta: string; type: StoryType; siteTitle: string }) =>
  s.cta || (s.type === 'other' ? `Open ${s.siteTitle}` : `${STORY_TYPES[s.type].verb} on ${s.siteTitle}`);

/** Same rules as the site: a release date wins, so "Coming 12 Dec" turns into "Out today" / "Out now" by itself. */
export function releaseLabel(s: { releaseDate: string | null; comingSoon: boolean }, now = new Date()): { text: string; sub?: string; soon: boolean } {
  if (!s.releaseDate) return s.comingSoon ? { text: 'Coming soon', soon: true } : { text: 'Out now', soon: false };
  const [y, m, d] = s.releaseDate.split('-').map(Number);
  const day = new Date(y, m - 1, d);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((day.getTime() - today.getTime()) / 86_400_000);
  const date = day.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(y !== now.getFullYear() ? { year: 'numeric' } : {}) });
  if (days > 0) return { text: `Coming ${date}`, sub: days === 1 ? 'tomorrow' : `in ${days} days`, soon: true };
  if (days === 0) return { text: 'Out today', soon: false };
  return { text: 'Out now', sub: days >= -60 ? `since ${date}` : undefined, soon: false };
}

/** bg: 'blur' (a blurred copy of the image) or a #rrggbb colour, seen only when the image doesn't cover the frame. */
export type PosterCrop = { zoom: number; dx: number; dy: number; bg: string };

const size = (img: HTMLImageElement) => ({ w: img.naturalWidth || POSTER_W, h: img.naturalHeight || POSTER_H });
const coverScale = (img: HTMLImageElement) => { const { w, h } = size(img); return Math.max(POSTER_W / w, POSTER_H / h); };

export const clampPZoom = (z: number) => Math.min(PZOOM_MAX, Math.max(PZOOM_MIN, z));
/** Zoom at which the whole image is visible. */
export const fitZoom = (img: HTMLImageElement) => { const { w, h } = size(img); return clampPZoom(Math.min(POSTER_W / w, POSTER_H / h) / coverScale(img)); };
export const coverCrop = (bg = 'blur'): PosterCrop => ({ zoom: 1, dx: 0, dy: 0, bg });
/** Default for a new image: portrait art covers the frame; wide art is shown whole on a blurred background. */
export const autoPosterCrop = (img: HTMLImageElement): PosterCrop => {
  const { w, h } = size(img);
  return w / h > 0.8 ? { ...coverCrop(), zoom: fitZoom(img) } : coverCrop();
};

/** Keeps the image from sliding out of the frame (or, when it's smaller than the frame, outside it). */
export function clampCrop(img: HTMLImageElement, c: PosterCrop): PosterCrop {
  const { w, h } = size(img);
  const s = coverScale(img) * c.zoom;
  const mx = Math.abs(w * s - POSTER_W) / 2;
  const my = Math.abs(h * s - POSTER_H) / 2;
  return { ...c, dx: Math.min(mx, Math.max(-mx, c.dx)), dy: Math.min(my, Math.max(-my, c.dy)) };
}

// A blurred background without ctx.filter (not in every browser): shrink the image to a few pixels, then let
// smooth upscaling spread it back out.
const blurCache = new WeakMap<HTMLImageElement, HTMLCanvasElement>();
function blurred(img: HTMLImageElement): HTMLCanvasElement {
  let c = blurCache.get(img);
  if (!c) {
    const tiny = Object.assign(document.createElement('canvas'), { width: 18, height: 32 });
    const t = tiny.getContext('2d')!;
    const { w, h } = size(img);
    const s = Math.max(18 / w, 32 / h);
    t.drawImage(img, (18 - w * s) / 2, (32 - h * s) / 2, w * s, h * s);
    c = Object.assign(document.createElement('canvas'), { width: 108, height: 192 }); // two steps = smoother
    const cx = c.getContext('2d')!;
    cx.imageSmoothingQuality = 'high';
    cx.drawImage(tiny, 0, 0, 108, 192);
    blurCache.set(img, c);
  }
  return c;
}

/** Renders the poster into a canvas `width` px wide (and width × 16/9 tall). */
export function drawPoster(ctx: CanvasRenderingContext2D, img: HTMLImageElement, crop: PosterCrop, width: number) {
  const height = (width * 16) / 9;
  const k = width / POSTER_W;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (crop.bg === 'blur') {
    ctx.drawImage(blurred(img), 0, 0, width, height);
    ctx.fillStyle = 'rgb(0 0 0 / 0.3)';
    ctx.fillRect(0, 0, width, height);
  } else {
    ctx.fillStyle = crop.bg;
    ctx.fillRect(0, 0, width, height);
  }
  const { w, h } = size(img);
  const s = coverScale(img) * crop.zoom * k;
  ctx.drawImage(img, width / 2 + crop.dx * k - (w * s) / 2, height / 2 + crop.dy * k - (h * s) / 2, w * s, h * s);
}

/** The 1080×1920 JPEG that gets uploaded (posters are opaque, so JPEG keeps uploads small). */
export function exportPoster(img: HTMLImageElement, crop: PosterCrop): Promise<Blob> {
  const canvas = Object.assign(document.createElement('canvas'), { width: POSTER_W, height: POSTER_H });
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error('Canvas is not available in this browser'));
  drawPoster(ctx, img, crop, POSTER_W);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not create the poster image'))), 'image/jpeg', 0.9));
}

/** How much the source is enlarged at this crop (> 1.6 starts to look soft on a phone). */
export const upscale = (img: HTMLImageElement, crop: PosterCrop) => coverScale(img) * crop.zoom;
