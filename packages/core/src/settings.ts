import { eq } from 'drizzle-orm';
import { db } from './db.ts';
import { decrypt, encrypt } from './crypto.ts';
import { settings as table } from './schema.ts';

// Admin-editable settings, one JSONB row per group. Reads are cached in-process for 10s, so the hot path
// (rate limits, maintenance flag, page size) never touches Postgres; changes reach every process within 10s.

export const MASK = '••••••••'; // what the admin UI sees for a stored secret

// Community/support links shown on the public site (hero "Join Discord", "Support Donate"…). The platform
// picks the icon and brand colour; caption + label are the two lines of text. The web and admin apps keep
// their own copy of this list (they don't import core), so add a platform in all three places.
export const SOCIAL_PLATFORMS = ['discord', 'telegram', 'reddit', 'x', 'youtube', 'instagram', 'facebook', 'github', 'donate', 'website'] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];
export type SocialLink = { platform: SocialPlatform; caption: string; label: string; url: string; enabled: boolean };

// Support (donations) page. Money goes straight from the donor to the owner (UPI, crypto wallet, payment
// link or bank transfer): no gateway, so nothing to reconcile here. Donors are added by hand once verified.
export const CURRENCIES = ['INR', 'USD'] as const;
export type Currency = (typeof CURRENCIES)[number];
export const PAYMENT_TYPES = ['upi', 'crypto', 'link', 'bank'] as const;
export type PaymentType = (typeof PAYMENT_TYPES)[number];
export type SupportTier = { amount: number; emoji: string; note: string };
/** One flat shape for every type; only the fields of its `type` are used (upi: upiId+payeeName, crypto:
 * network+address, link: url, bank: details). */
export type PaymentMethod = {
  type: PaymentType; label: string; currency: Currency | 'any'; enabled: boolean;
  upiId: string; payeeName: string; network: string; address: string; url: string; details: string; note: string;
};
export type Donor = { name: string; amount: number; currency: Currency; method: string; date: string; featured: boolean; verified: boolean; visible: boolean };

const method = (m: Partial<PaymentMethod> & Pick<PaymentMethod, 'type' | 'label' | 'currency'>): PaymentMethod =>
  ({ enabled: true, upiId: '', payeeName: '', network: '', address: '', url: '', details: '', note: '', ...m });

/** A method is shown only once the field that makes it payable is filled in. */
export const methodReady = (m: PaymentMethod) => m.enabled && !!(
  m.type === 'upi' ? m.upiId : m.type === 'crypto' ? m.address : m.type === 'link' ? m.url : m.details.trim());

export const DEFAULTS = {
  apis: {
    tmdbKey: '',
    rawgKey: '',
    shortener: { provider: 'bitly' as 'bitly' | 'custom', endpoint: '', apiKey: '' },
  },
  performance: {
    cloudflare: { zoneId: '', apiToken: '' },
    publicPageSize: 24,
    adminPageSize: 50,
  },
  seo: {
    siteUrl: 'http://localhost:5173',
    title: 'OmniPlay: every playground on the internet',
    description: 'A hand-checked library of sites to watch, listen, play and read, sorted by what you feel like doing.',
    ogImage: '',
    headScripts: '',
    bodyScripts: '',
    adsTxt: '',
  },
  automation: {
    linkCheck: {
      enabled: true, everyMinutes: 30, batchSize: 50, concurrency: 8, timeoutMs: 8000, recheckHours: 12, failureThreshold: 3,
    },
    backups: { enabled: false, cron: '0 3 * * *', keep: 7 },
  },
  security: {
    maintenance: { enabled: false, message: 'OmniPlay is getting a tune-up. Back in a few minutes!' },
    rateLimits: { publicPerMinute: 300, searchPerMinute: 60, reportsPerHour: 5, loginPer15Min: 10 },
    registration: {
      openSignup: false, allowedDomains: [] as string[], defaultRole: 'moderator' as 'moderator' | 'editor', requireApproval: true,
    },
    smtp: { host: '', port: 587, secure: false, user: '', pass: '', from: '' },
  },
  stories: {
    // Categories with no live stories show their top sites as stories instead (the original behaviour).
    autoFill: true,
  },
  social: {
    // A link shows on the site only while it is enabled AND has a URL, so these start out invisible.
    links: [
      { platform: 'discord', caption: 'Join', label: 'Discord', url: '', enabled: true },
      { platform: 'telegram', caption: 'Channel', label: 'Telegram', url: '', enabled: true },
      { platform: 'reddit', caption: 'Follow', label: 'Reddit', url: '', enabled: true },
      { platform: 'donate', caption: 'Support', label: 'Donate', url: '', enabled: true },
    ] as SocialLink[],
  },
  // The About section (About us, Benefits, Methodology, Request a site, DMCA): contact details and promises
  // that are the owner's to make, so they live here rather than in the page copy.
  about: {
    contactEmail: '', // About + Request pages
    dmcaEmail: '', // takedown notices; falls back to contactEmail when empty
    reviewTime: 'a few days', // "We review suggestions within …"
    dmcaTime: '48 hours', // "Complete notices are handled within …"
    requestsOpen: true, // the "Suggest a website" form accepts submissions
  },
  support: {
    enabled: true,
    title: "We're glad you're here",
    intro: 'OmniPlay is free for everyone: no accounts, no paywalls. Your support pays for the servers, the 24/7 link checker and the time it takes to hand-check every new site.',
    thanks: "Thank you! Send your name and the transaction ID to us on Discord, Telegram or email, and we'll add you to the Top Donors wall once we've checked it.",
    contactEmail: '',
    defaultCurrency: 'INR' as Currency,
    currencies: {
      INR: {
        enabled: true, custom: true,
        tiers: [
          { amount: 100, emoji: '☕', note: 'A coffee for the team' },
          { amount: 250, emoji: '🍔', note: 'Covers a day of servers' },
          { amount: 500, emoji: '🚀', note: 'Funds new features' },
          { amount: 1000, emoji: '👑', note: 'Helps us grow faster' },
        ] as SupportTier[],
      },
      USD: {
        enabled: true, custom: true,
        tiers: [
          { amount: 2, emoji: '☕', note: 'A coffee for the team' },
          { amount: 5, emoji: '🍔', note: 'Covers a day of servers' },
          { amount: 10, emoji: '🚀', note: 'Funds new features' },
          { amount: 25, emoji: '👑', note: 'Helps us grow faster' },
        ] as SupportTier[],
      },
    },
    // Starter rows with the payable field empty: hidden on the site until the owner fills them in.
    methods: [
      method({ type: 'upi', label: 'UPI', currency: 'INR', payeeName: 'OmniPlay' }),
      method({ type: 'crypto', label: 'USDT (TRC20)', currency: 'USD', network: 'TRC20', note: 'Send only USDT on the TRON (TRC20) network.' }),
    ],
    donors: [] as Donor[],
    reasons: [
      { emoji: '🖥️', title: 'Keep servers running', text: 'Hosting, the image CDN and the 24/7 link checker cost money every month.' },
      { emoji: '🧭', title: 'Add more sites', text: 'Every new site is opened and checked by a person before it goes live.' },
      { emoji: '🛡️', title: 'Stay independent', text: 'Support from visitors means no paywalls and no sign-up walls.' },
      { emoji: '🤝', title: 'Back a small team', text: 'Your support goes straight to the people who build and curate OmniPlay.' },
    ],
    faq: [
      { q: 'Is my payment secure?', a: 'You pay from your own UPI app, wallet or bank, straight to us. OmniPlay never sees your card, bank login or UPI PIN.' },
      { q: 'How will my donation be used?', a: 'Server and CDN bills come first. The rest goes into tools for finding, checking and adding new sites.' },
      { q: 'Can I donate a custom amount?', a: 'Yes. Pick "Custom" and type any amount you like.' },
      { q: 'Do I get anything for donating?', a: "Your name (or \"Anonymous\", if you prefer) on the Top Donors wall, once we've verified the payment." },
      { q: 'Can I get a receipt?', a: 'Your UPI app, wallet or bank keeps the transaction record. Message us with the transaction ID if you need a written acknowledgement.' },
      { q: 'How do I get listed as a donor?', a: 'After paying, send your name and the transaction ID on Discord, Telegram or email.' },
    ],
  },
};

export type Settings = typeof DEFAULTS;
export type Group = keyof Settings;
export const GROUPS = Object.keys(DEFAULTS) as Group[];

const SECRETS: Record<Group, string[]> = {
  apis: ['tmdbKey', 'rawgKey', 'shortener.apiKey'],
  performance: ['cloudflare.apiToken'],
  seo: [],
  automation: [],
  security: ['smtp.pass'],
  stories: [],
  social: [],
  about: [],
  support: [],
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Deep-merge `patch` onto `base`, keeping only keys that exist in `base` (unknown keys are dropped). */
function merge(base: unknown, patch: unknown): unknown {
  if (patch === undefined) return base;
  if (!isObj(base) || !isObj(patch)) return patch;
  const out: Obj = { ...base };
  for (const [k, v] of Object.entries(patch)) if (k in base) out[k] = merge(base[k], v);
  return out;
}
const getPath = (o: Obj, path: string) => path.split('.').reduce<unknown>((v, k) => (isObj(v) ? v[k] : undefined), o);
function setPath(o: Obj, path: string, value: unknown) {
  const keys = path.split('.');
  const last = keys.pop()!;
  let cur = o;
  for (const k of keys) cur = cur[k] as Obj;
  cur[last] = value;
}

const cache = new Map<Group, { at: number; value: unknown }>();

async function load(group: Group): Promise<Obj> {
  const [row] = await db.select({ value: table.value }).from(table).where(eq(table.key, group));
  const value = merge(structuredClone(DEFAULTS[group]), row?.value) as Obj;
  for (const p of SECRETS[group]) {
    const v = getPath(value, p);
    if (typeof v === 'string' && v) {
      try { setPath(value, p, decrypt(v)); } catch { setPath(value, p, ''); } // SECRETS_KEY rotated: treat as unset
    }
  }
  return value;
}

export async function getSettings<G extends Group>(group: G): Promise<Settings[G]> {
  const hit = cache.get(group);
  if (hit && Date.now() - hit.at < 10_000) return hit.value as Settings[G];
  const value = await load(group);
  cache.set(group, { at: Date.now(), value });
  return value as Settings[G];
}

/** Merge a (validated) patch into a group. Secrets equal to MASK are kept; '' clears them. */
export async function saveSettings<G extends Group>(group: G, patch: unknown, actorId: number | null): Promise<Settings[G]> {
  const current = await load(group);
  const next = merge(structuredClone(current), patch) as Obj;
  const stored = structuredClone(next);
  for (const p of SECRETS[group]) {
    if (getPath(next, p) === MASK) setPath(next, p, getPath(current, p));
    const plain = getPath(next, p);
    setPath(stored, p, typeof plain === 'string' && plain ? encrypt(plain) : '');
  }
  const now = new Date();
  await db.insert(table).values({ key: group, value: stored, updatedBy: actorId, updatedAt: now })
    .onConflictDoUpdate({ target: table.key, set: { value: stored, updatedBy: actorId, updatedAt: now } });
  cache.delete(group);
  return next as Settings[G];
}

/** Copy with secrets replaced by MASK, safe to send to the admin UI. */
export function maskSecrets<G extends Group>(group: G, value: Settings[G]): Settings[G] {
  const out = structuredClone(value) as Obj;
  for (const p of SECRETS[group]) if (getPath(out, p)) setPath(out, p, MASK);
  return out as Settings[G];
}
