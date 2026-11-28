// Link field helpers shared by the API (admin CRUD) and the worker (bulk import),
// so both write identical search_text and tags.

/**
 * Logo variants the worker encodes (square, AVIF + WebP each). The largest is the normalised master size.
 * Keep in sync with apps/web's <Logo> srcset and the admin previews (apps/admin/src/logo.ts).
 */
export const IMAGE_WIDTHS = [128, 256, 512] as const;

/**
 * Story posters: 9:16 portrait, AVIF + WebP at each width (height = width × 16/9). The largest is the master.
 * Keep in sync with apps/web's story viewer srcset and apps/admin/src/poster.ts.
 */
export const POSTER_WIDTHS = [360, 720, 1080] as const;

export const isHttpUrl = (u: string) => {
  try { return ['http:', 'https:'].includes(new URL(u).protocol); } catch { return false; }
};

export const hostOf = (u: string) => {
  try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; }
};

/** Lowercase, trimmed, de-duplicated, at most 12 tags of 30 chars. Small arrays keep the GIN index lean. */
export const normalizeTags = (tags: string[]) =>
  [...new Set(tags.map((t) => t.trim().toLowerCase().replace(/\s+/g, '-').slice(0, 30)).filter(Boolean))].slice(0, 12);

/** Lowercased haystack (title, description, tags, host) behind the trigram index, so search is a single LIKE. */
export const searchText = (l: { title: string; description?: string; tags?: string[]; url?: string }) =>
  [l.title, l.description ?? '', ...(l.tags ?? []), hostOf(l.url ?? '')].join(' ').toLowerCase().slice(0, 2000);
