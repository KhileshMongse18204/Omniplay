import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { eq } from 'drizzle-orm';
import { clearCache } from '@omniplay/core/cache';
import { db } from '@omniplay/core/db';
import { IMAGE_WIDTHS, POSTER_WIDTHS } from '@omniplay/core/links';
import { links, stories } from '@omniplay/core/schema';
import { deleteObject, getObject, putObject } from '@omniplay/core/storage';

// Website logo pipeline: raw upload → one transparent square master → AVIF + WebP at every size → storage
// (immutable, edge-cached). The admin's logo editor already uploads a padded 512×512 square; squaring again
// here means any other upload (wide, tall, tiny favicon) still comes out the same shape and size on cards.
// One libvips thread and no libvips cache, so a big upload can't starve the API on a 2-vCPU box.
sharp.concurrency(1);
sharp.cache(false);

const MASTER = Math.max(...IMAGE_WIDTHS);
const transparent = { r: 0, g: 0, b: 0, alpha: 0 };
/** Content-addressed key: re-uploading the same file reuses URLs, and new files never collide with cached ones. */
const keyFor = (prefix: string, raw: Buffer) => `${prefix}/${createHash('sha256').update(raw).digest('hex').slice(0, 20)}`;

export async function processImage(linkId: number, rawKey: string): Promise<{ imageKey: string }> {
  const raw = await getObject(rawKey);
  const imageKey = keyFor('img', raw);
  const master = await sharp(raw, { animated: false, limitInputPixels: 40_000_000 })
    .rotate() // honour EXIF orientation
    .resize(MASTER, MASTER, { fit: 'contain', background: transparent }) // letterbox to a square; small logos are scaled up
    .png()
    .toBuffer();

  for (const size of IMAGE_WIDTHS) {
    const resized = sharp(master).resize(size, size);
    const [avif, webp] = await Promise.all([
      resized.clone().avif({ quality: 60, effort: 4 }).toBuffer(),
      resized.clone().webp({ quality: 82, effort: 4 }).toBuffer(),
    ]);
    await Promise.all([
      putObject(`${imageKey}-${size}.avif`, avif, 'image/avif'),
      putObject(`${imageKey}-${size}.webp`, webp, 'image/webp'),
    ]);
  }

  await db.update(links).set({ imageKey, updatedAt: new Date() }).where(eq(links.id, linkId));
  await Promise.all([deleteObject(rawKey), clearCache()]);
  return { imageKey };
}

// Story posters: raw upload → 9:16 master → AVIF + WebP at every width. The admin's poster editor already
// uploads a cropped 1080×1920 image; "cover" here only matters for other upload paths.
const POSTER_W = Math.max(...POSTER_WIDTHS);
const posterH = (w: number) => Math.round((w * 16) / 9);

export async function processPoster(storyId: number, rawKey: string): Promise<{ posterKey: string }> {
  const raw = await getObject(rawKey);
  const posterKey = keyFor('poster', raw);
  const master = await sharp(raw, { animated: false, limitInputPixels: 40_000_000 })
    .rotate()
    .resize(POSTER_W, posterH(POSTER_W), { fit: 'cover', position: 'centre' })
    .flatten({ background: '#000000' }) // posters are opaque
    .png()
    .toBuffer();

  for (const w of POSTER_WIDTHS) {
    const resized = sharp(master).resize(w, posterH(w));
    const [avif, webp] = await Promise.all([
      resized.clone().avif({ quality: 55, effort: 4 }).toBuffer(),
      resized.clone().webp({ quality: 78, effort: 4 }).toBuffer(),
    ]);
    await Promise.all([
      putObject(`${posterKey}-${w}.avif`, avif, 'image/avif'),
      putObject(`${posterKey}-${w}.webp`, webp, 'image/webp'),
    ]);
  }

  await db.update(stories).set({ posterKey, updatedAt: new Date() }).where(eq(stories.id, storyId));
  await Promise.all([deleteObject(rawKey), clearCache()]);
  return { posterKey };
}
