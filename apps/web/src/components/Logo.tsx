import { useBoot } from '../boot';

// Website logo in a fixed square tile, so every logo shows at the same size whatever was uploaded. Logos are
// normalised to a padded square at upload (the admin's logo editor + the worker) and served as AVIF/WebP at
// 128/256/512px. The tile's white backing keeps transparent logos readable on any category colour.
// No logo yet → the site's initials in the same tile: zero requests.

const SIZES = [128, 256, 512]; // keep in sync with IMAGE_WIDTHS in packages/core/src/links.ts

type Props = { image: string | null; title: string; sizes: string; eager?: boolean; className?: string };

export function Logo({ image, title, sizes, eager = false, className = '' }: Props) {
  const { site } = useBoot();
  const set = (fmt: string) => SIZES.map((s) => `${site.mediaUrl}/${image}-${s}.${fmt} ${s}w`).join(', ');
  return (
    <span className={`@container grid aspect-square place-items-center overflow-hidden border-[2.5px] border-black bg-white shadow-[3px_3px_0_#000] ${className}`}>
      {image && site.mediaUrl ? (
        // display:contents makes the <img> itself the tile's grid item, so size-full fills the tile.
        <picture className="contents">
          <source type="image/avif" srcSet={set('avif')} sizes={sizes} />
          <source type="image/webp" srcSet={set('webp')} sizes={sizes} />
          <img
            src={`${site.mediaUrl}/${image}-256.webp`} alt="" width={256} height={256}
            loading={eager ? 'eager' : 'lazy'} decoding="async" fetchPriority={eager ? 'high' : 'auto'}
            className="size-full object-contain"
          />
        </picture>
      ) : (
        <span aria-hidden="true" className="display text-[36cqi] leading-none text-black">{initials(title)}</span>
      )}
    </span>
  );
}

const initials = (title: string) =>
  title.replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('') || '?';
