// Data layer for a static-hosted SPA. Every read goes through load(): one promise per URL, shared by every
// component, and React's use() + Suspense render it, so nothing is fetched twice (not even after a failure:
// see load()). Responses are already
// cached by Cloudflare + Redis upstream. Analytics are fire-and-forget beacons that never block a click.

export const API = import.meta.env.VITE_API_URL;

export type Card = {
  id: number; title: string; url: string; description: string; tags: string[];
  image: string | null; categoryId: number; featured: boolean; isNew: boolean;
};
export type Category = {
  id: number; parentId: number | null; slug: string; name: string; description: string; icon: string; color: string; count: number;
};
export type Bootstrap = {
  site: {
    title: string; description: string; ogImage: string; headScripts: string; bodyScripts: string;
    mediaUrl: string; pageSize: number; maintenance: { enabled: boolean; message: string };
    /** The Support (donations) page is switched on. */
    support: boolean;
  };
  categories: Category[];
  trending: number[];
  stats: { links: number; categories: number };
  /** Community/support links set in admin Settings → Social links (only enabled ones with a URL). */
  social: SocialLink[];
};
export type SocialPlatform = 'discord' | 'telegram' | 'reddit' | 'x' | 'youtube' | 'instagram' | 'facebook' | 'github' | 'donate' | 'website';
/** `url` is external (https://…) or, for Donate, our own `/support` page. */
export type SocialLink = { platform: SocialPlatform; caption: string; label: string; url: string };

export type Currency = 'INR' | 'USD';
export type SupportTier = { amount: number; emoji: string; note: string };
/** One flat shape; only the fields of its `type` are filled (upi: upiId+payeeName, crypto: network+address,
 * link: url, may contain `{amount}`, bank: details). */
export type PaymentMethod = {
  type: 'upi' | 'crypto' | 'link' | 'bank'; label: string; currency: Currency | 'any';
  upiId: string; payeeName: string; network: string; address: string; url: string; details: string; note: string;
};
export type Donor = { name: string; amount: number; currency: Currency; method: string; date: string; featured: boolean; verified: boolean };
/** /v1/support: everything on the Support page. When `enabled` is false the rest is empty. */
export type SupportRes = {
  enabled: boolean; title: string; intro: string; thanks: string; contactEmail: string; defaultCurrency: Currency;
  currencies: { code: Currency; custom: boolean; tiers: SupportTier[] }[];
  methods: PaymentMethod[];
  donors: Donor[];
  reasons: { emoji: string; title: string; text: string }[];
  faq: { q: string; a: string }[];
};
export type Page = { items: Card[]; hasMore: boolean };
export type StoryType = 'movie' | 'series' | 'game' | 'anime' | 'music' | 'book' | 'other';
/** A release written by staff: a new movie, game, series… on one of the directory's sites. */
export type Story = {
  id: number; linkId: number; type: StoryType; title: string; description: string;
  poster: string | null; releaseDate: string | null; comingSoon: boolean;
  cta: string; url: string; duration: number; siteTitle: string; siteUrl: string; siteImage: string | null;
};
/** /v1/stories: per top-level category, its live stories and its top sites (auto stories + Surprise pool). */
export type StoriesRes = { autoFill: boolean; rings: { categoryId: number; stories: Story[]; sites: Card[] }[] };

const cache = new Map<string, Promise<unknown>>();

export function load<T>(path: string): Promise<T> {
  let p = cache.get(path) as Promise<T> | undefined;
  if (!p) {
    // Same URL + default CORS mode as the <link rel="preload"> in index.html, so bootstrap reuses that download.
    p = fetch(API + path).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))) as Promise<T>;
    // A failed promise stays cached on purpose. use() must get the SAME rejected promise back when React
    // re-renders, so the error reaches <ErrorBoundary>. Evicting it here made every re-render start a new
    // fetch that suspended again: an endless request loop whenever the API was down. Retrying is the
    // Offline screen's job (it reloads the page, which clears this cache).
    p.catch(() => {}); // stop "unhandled rejection" noise; React still sees the rejection through use()
    cache.set(path, p);
  }
  return p;
}

const beacon = (path: string) => {
  try { navigator.sendBeacon(API + path); } catch { /* analytics must never break the UI */ }
};
export const trackClick = (id: number) => beacon(`/v1/links/${id}/click`);
export const trackView = () => beacon('/v1/pv');
export const logSearch = (q: string, results: number) => beacon(`/v1/search/log?q=${encodeURIComponent(q)}&n=${results}`);

export type Reason = 'dead' | 'wrong_link' | 'malicious';
export async function sendReport(linkId: number, reason: Reason, note: string): Promise<void> {
  const res = await fetch(`${API}/v1/reports`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ linkId, reason, note }),
  });
  if (res.status === 429) throw new Error('Too many reports from your network. Try again in a bit.');
  if (!res.ok) throw new Error('Could not send the report.');
}

/** /v1/about: contact details and response times for the About pages, plus the live link-checker schedule. */
export type AboutRes = {
  contactEmail: string; dmcaEmail: string; reviewTime: string; dmcaTime: string; requestsOpen: boolean;
  linkCheck: { enabled: boolean; recheckHours: number; failureThreshold: number };
};

export type Suggestion = { url: string; title: string; categoryId: number | null; note: string; contact: string; website: string };
/** Resolves `{ listed: true }` when the site is already in the directory. */
export async function sendSuggestion(s: Suggestion): Promise<{ listed: boolean }> {
  const res = await fetch(`${API}/v1/submissions`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(s),
  });
  if (res.status === 429) throw new Error('Too many suggestions from your network. Please try again in an hour.');
  const data = await res.json().catch(() => null) as { listed?: boolean; error?: string } | null;
  if (!res.ok) throw new Error(data?.error ?? 'Could not send your suggestion. Please try again.');
  return { listed: !!data?.listed };
}

export const hostOf = (url: string) => {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; }
};
