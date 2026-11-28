import { useBoot } from '../boot';

// Story poster: 9:16, AVIF/WebP at 360/720/1080px wide (keep in sync with POSTER_WIDTHS in
// packages/core/src/links.ts). `sizes` lets the browser fetch the small file for ring thumbnails.

const WIDTHS = [360, 720, 1080];

type Props = { poster: string; sizes: string; eager?: boolean; className?: string };

export function Poster({ poster, sizes, eager = false, className = '' }: Props) {
  const { site } = useBoot();
  const set = (fmt: string) => WIDTHS.map((w) => `${site.mediaUrl}/${poster}-${w}.${fmt} ${w}w`).join(', ');
  return (
    <picture className="contents">
      <source type="image/avif" srcSet={set('avif')} sizes={sizes} />
      <source type="image/webp" srcSet={set('webp')} sizes={sizes} />
      <img src={`${site.mediaUrl}/${poster}-720.webp`} alt="" width={720} height={1280} decoding="async"
        loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} className={`object-cover ${className}`} />
    </picture>
  );
}
