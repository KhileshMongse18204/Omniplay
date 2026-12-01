import { Type, type FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { and, arrayContains, asc, desc, eq, sql } from 'drizzle-orm';
import { db } from '@omniplay/core/db';
import { enqueue } from '@omniplay/core/queue';
import { DAY_TTL, K, dayKey, redis } from '@omniplay/core/redis';
import { categories, links, reports, submissions } from '@omniplay/core/schema';
import { CURRENCIES, getSettings, methodReady } from '@omniplay/core/settings';
import { mediaUrl } from '@omniplay/core/storage';
import { escapeLike, HOST_RE, pgCode, siteHost, visitor } from '../http.ts';

// Public read API for the SPA. Every read is Redis-cached (config.cache) and edge-cacheable; every
// write is a fire-and-forget Redis counter that the worker flushes to Postgres once a minute.
// Response schemas list exactly the fields the cards render: fast-json-stringify drops anything else.

const Card = Type.Object({
  id: Type.Integer(),
  title: Type.String(),
  url: Type.String(),
  description: Type.String(),
  tags: Type.Array(Type.String()),
  image: Type.Union([Type.String(), Type.Null()]),
  categoryId: Type.Integer(),
  featured: Type.Boolean(),
  isNew: Type.Boolean(),
});
const Page = Type.Object({ items: Type.Array(Card), hasMore: Type.Boolean() });
const Nullable = (t: ReturnType<typeof Type.String>) => Type.Union([t, Type.Null()]);
const Story = Type.Object({
  id: Type.Integer(), linkId: Type.Integer(), type: Type.String(), title: Type.String(), description: Type.String(),
  poster: Nullable(Type.String()), releaseDate: Nullable(Type.String()), comingSoon: Type.Boolean(),
  cta: Type.String(), url: Type.String(), duration: Type.Integer(),
  siteTitle: Type.String(), siteUrl: Type.String(), siteImage: Nullable(Type.String()),
});

const card = {
  id: links.id, title: links.title, url: links.url, description: links.description, tags: links.tags,
  image: links.imageKey, categoryId: links.categoryId, featured: links.isFeatured,
  isNew: sql<boolean>`${links.createdAt} > now() - interval '14 days'`,
};
// Matches links_public_idx / links_feed_idx (scanned backward), so Postgres reads rows already sorted.
const ranked = [desc(links.isFeatured), desc(links.popularity), desc(links.id)];

// A category is listed when it and its parent (if any) are visible. Selecting a parent includes its
// subcategories. Done as one subquery, so a listing is a single round trip with no N+1.
const visibleCategoryIds = (slug?: string) => sql`(
  SELECT c.id FROM categories c LEFT JOIN categories p ON p.id = c.parent_id
  WHERE c.is_visible AND (p.id IS NULL OR p.is_visible)
  ${slug ? sql`AND (c.slug = ${slug} OR p.slug = ${slug})` : sql``})`;
const listed = (slug?: string) => and(eq(links.status, 'active'), sql`${links.categoryId} IN ${visibleCategoryIds(slug)}`);

const S = Type.String();
const SupportRes = Type.Object({
  enabled: Type.Boolean(), title: S, intro: S, thanks: S, contactEmail: S, defaultCurrency: S,
  currencies: Type.Array(Type.Object({
    code: S, custom: Type.Boolean(), tiers: Type.Array(Type.Object({ amount: Type.Number(), emoji: S, note: S })),
  })),
  methods: Type.Array(Type.Object({
    type: S, label: S, currency: S, upiId: S, payeeName: S, network: S, address: S, url: S, details: S, note: S,
  })),
  donors: Type.Array(Type.Object({
    name: S, amount: Type.Number(), currency: S, method: S, date: S, featured: Type.Boolean(), verified: Type.Boolean(),
  })),
  reasons: Type.Array(Type.Object({ emoji: S, title: S, text: S })),
  faq: Type.Array(Type.Object({ q: S, a: S })),
});

const Slug = Type.String({ maxLength: 80, pattern: '^[a-z0-9-]+$' });
const Reason = Type.Union([Type.Literal('dead'), Type.Literal('wrong_link'), Type.Literal('malicious')]);
const fail = (what: string) => (err: unknown) => console.warn(`${what} failed`, err);

export const publicRoutes: FastifyPluginAsyncTypebox = async (app) => {
  // Maintenance mode: every /v1 route except bootstrap answers 503 (bootstrap tells the SPA to show the notice).
  // The settings read is in-process cached, so this costs nothing per request.
  app.addHook('onRequest', async (req, reply) => {
    if (!req.url.startsWith('/v1/') || req.url.startsWith('/v1/bootstrap')) return;
    const { maintenance } = await getSettings('security');
    if (maintenance.enabled) return reply.code(503).header('retry-after', '120').send({ error: maintenance.message });
  });

  // Everything the first paint needs, in one request (index.html preloads it in parallel with the JS).
  app.get('/v1/bootstrap', {
    config: { cache: 60 },
    schema: {
      response: {
        200: Type.Object({
          site: Type.Object({
            title: Type.String(), description: Type.String(), ogImage: Type.String(),
            headScripts: Type.String(), bodyScripts: Type.String(), mediaUrl: Type.String(), pageSize: Type.Integer(),
            maintenance: Type.Object({ enabled: Type.Boolean(), message: Type.String() }),
            support: Type.Boolean(), // the Support page is on: show its nav link
          }),
          categories: Type.Array(Type.Object({
            id: Type.Integer(), parentId: Type.Union([Type.Integer(), Type.Null()]), slug: Type.String(), name: Type.String(),
            description: Type.String(), icon: Type.String(), color: Type.String(), count: Type.Integer(),
          })),
          trending: Type.Array(Type.Integer()),
          stats: Type.Object({ links: Type.Integer(), categories: Type.Integer() }),
          social: Type.Array(Type.Object({ platform: Type.String(), caption: Type.String(), label: Type.String(), url: Type.String() })),
        }),
      },
    },
  }, async () => {
    const [seo, security, perf, social, support, trending, cats] = await Promise.all([
      getSettings('seo'), getSettings('security'), getSettings('performance'), getSettings('social'), getSettings('support'),
      redis.get(K.trending),
      db.select({
        id: categories.id, parentId: categories.parentId, slug: categories.slug, name: categories.name,
        description: categories.description, icon: categories.icon, color: categories.color,
        count: sql<number>`count(${links.id})::int`,
      }).from(categories)
        .leftJoin(links, and(eq(links.categoryId, categories.id), eq(links.status, 'active')))
        .where(sql`${categories.id} IN ${visibleCategoryIds()}`)
        .groupBy(categories.id)
        .orderBy(asc(categories.sortOrder), asc(categories.id)),
    ]);
    const total = cats.reduce((n, c) => n + c.count, 0);
    const byId = new Map(cats.map((c) => [c.id, c]));
    for (const c of cats) if (c.parentId) { const p = byId.get(c.parentId); if (p) p.count += c.count; } // parents include subcategories
    return {
      site: {
        title: seo.title, description: seo.description, ogImage: seo.ogImage, headScripts: seo.headScripts,
        bodyScripts: seo.bodyScripts, mediaUrl, pageSize: perf.publicPageSize, maintenance: security.maintenance,
        support: support.enabled,
      },
      categories: cats,
      trending: trending ? (JSON.parse(trending) as { id: number }[]).map((t) => t.id) : [],
      stats: { links: total, categories: cats.length },
      // A Donate link left without a URL points at our own Support page (when it's on). Schema drops `enabled`.
      social: social.links
        .map((l) => (l.platform === 'donate' && !l.url && support.enabled ? { ...l, url: '/support' } : l))
        .filter((l) => l.enabled && l.url),
    };
  });

  // The Support page: only what's public and ready. Payment methods appear once their payable field is
  // filled in; donors once marked visible. When the page is off, nothing but `enabled: false` is sent.
  app.get('/v1/support', { config: { cache: 60 }, schema: { response: { 200: SupportRes } } }, async () => {
    const s = await getSettings('support');
    if (!s.enabled) {
      return { enabled: false, title: '', intro: '', thanks: '', contactEmail: '', defaultCurrency: '', currencies: [], methods: [], donors: [], reasons: [], faq: [] };
    }
    return {
      ...s,
      currencies: CURRENCIES.filter((c) => s.currencies[c].enabled).map((code) => ({ code, ...s.currencies[code] })),
      methods: s.methods.filter(methodReady),
      donors: s.donors.filter((d) => d.visible),
      reasons: s.reasons.filter((r) => r.title.trim()),
      faq: s.faq.filter((f) => f.q.trim()),
    };
  });

  // Category grid AND the home "all sites" grid (no category = everything, featured first then most popular).
  app.get('/v1/links', {
    config: { cache: 60 },
    schema: {
      querystring: Type.Object({
        category: Type.Optional(Slug),
        tag: Type.Optional(Type.String({ maxLength: 30 })),
        page: Type.Integer({ minimum: 1, maximum: 500, default: 1 }),
      }, { additionalProperties: false }),
      response: { 200: Page },
    },
  }, async (req) => {
    const { category, tag, page } = req.query;
    const size = (await getSettings('performance')).publicPageSize;
    const rows = await db.select(card).from(links)
      .where(and(listed(category), tag ? arrayContains(links.tags, [tag]) : undefined))
      .orderBy(...ranked)
      .limit(size + 1) // one extra row says whether there's a next page, with no COUNT(*)
      .offset((page - 1) * size);
    return { items: rows.slice(0, size), hasMore: rows.length > size };
  });

  // Story rings, one per top-level category: the live stories staff wrote (new movies, games…) plus the
  // category's top 6 sites (auto stories for rings without any, and the "Surprise me" pool). Two windowed
  // queries, no N+1. Schedules are evaluated with now(), so a story goes live/expires within the cache TTL.
  app.get('/v1/stories', {
    config: { cache: 120 },
    schema: {
      response: {
        200: Type.Object({
          autoFill: Type.Boolean(),
          rings: Type.Array(Type.Object({ categoryId: Type.Integer(), stories: Type.Array(Story), sites: Type.Array(Card) })),
        }),
      },
    },
  }, async () => {
    const [sites, live, { autoFill }] = await Promise.all([
      db.execute<{ ring: number } & Record<string, unknown>>(sql`
        SELECT * FROM (
          SELECT l.id, l.title, l.url, l.description, l.tags, l.image_key AS image, l.category_id AS "categoryId",
                 l.is_featured AS featured, l.created_at > now() - interval '14 days' AS "isNew",
                 coalesce(c.parent_id, c.id) AS ring,
                 row_number() OVER (PARTITION BY coalesce(c.parent_id, c.id)
                                    ORDER BY l.is_featured DESC, l.popularity DESC, l.id DESC) AS rn
          FROM links l JOIN categories c ON c.id = l.category_id
          WHERE l.status = 'active' AND l.category_id IN ${visibleCategoryIds()}
        ) s WHERE rn <= 6 ORDER BY ring, rn`),
      db.execute<{ ring: number } & Record<string, unknown>>(sql`
        SELECT * FROM (
          SELECT s.id, s.link_id AS "linkId", s.type, s.title, s.description, s.poster_key AS poster,
                 to_char(s.release_date, 'YYYY-MM-DD') AS "releaseDate", s.availability = 'coming_soon' AS "comingSoon",
                 s.cta_label AS cta, CASE WHEN s.cta_url <> '' THEN s.cta_url ELSE l.url END AS url, s.duration,
                 l.title AS "siteTitle", l.url AS "siteUrl", l.image_key AS "siteImage",
                 coalesce(s.category_id, c.parent_id, c.id) AS ring,
                 row_number() OVER (PARTITION BY coalesce(s.category_id, c.parent_id, c.id) ORDER BY s.sort_order, s.id DESC) AS rn
          FROM stories s JOIN links l ON l.id = s.link_id JOIN categories c ON c.id = l.category_id
          WHERE s.status = 'published' AND (s.starts_at IS NULL OR s.starts_at <= now()) AND (s.ends_at IS NULL OR s.ends_at > now())
            AND l.status = 'active' AND l.category_id IN ${visibleCategoryIds()}
        ) x WHERE rn <= 30 ORDER BY ring, rn`),
      getSettings('stories'),
    ]);
    const rings = new Map<number, { stories: unknown[]; sites: unknown[] }>();
    const at = (id: number) => rings.get(id) ?? rings.set(id, { stories: [], sites: [] }).get(id)!;
    for (const r of live) at(r.ring).stories.push(r);
    for (const r of sites) at(r.ring).sites.push(r);
    return { autoFill, rings: [...rings].map(([categoryId, r]) => ({ categoryId, ...r }) as never) };
  });

  // Infix search over the trigram index. Results are cacheable; the query is logged separately by
  // /v1/search/log once the user stops typing, so keystroke prefixes don't pollute analytics.
  app.get('/v1/search', {
    config: {
      cache: 60,
      rateLimit: { max: async () => (await getSettings('security')).rateLimits.searchPerMinute, timeWindow: 60_000 },
    },
    schema: {
      querystring: Type.Object({ q: Type.String({ minLength: 2, maxLength: 60 }) }, { additionalProperties: false }),
      response: { 200: Type.Object({ items: Type.Array(Card) }) },
    },
  }, async (req) => {
    const term = escapeLike(req.query.q.trim().toLowerCase());
    const items = await db.select(card).from(links)
      .where(and(listed(), sql`${links.searchText} LIKE ${`%${term}%`}`))
      .orderBy(sql`${links.title} ILIKE ${`${term}%`} DESC`, ...ranked)
      .limit(30);
    return { items };
  });

  // --- Beacons. 204 straight away; the Redis writes finish after the response. ---

  app.post('/v1/search/log', {
    config: { rateLimit: { max: 30, timeWindow: 60_000 } },
    schema: {
      querystring: Type.Object({
        q: Type.String({ minLength: 2, maxLength: 60 }), n: Type.Integer({ minimum: 0, maximum: 1000 }),
      }, { additionalProperties: false }),
    },
  }, async (req, reply) => {
    const q = req.query.q.trim().toLowerCase().replace(/\s+/g, ' ');
    const day = dayKey();
    redis.multi()
      .hincrby(K.search(day), q, 1).expire(K.search(day), DAY_TTL)
      .hset(K.searchResults(day), q, req.query.n).expire(K.searchResults(day), DAY_TTL)
      .hincrby(K.traffic(day), 'searches', 1).expire(K.traffic(day), DAY_TTL)
      .exec().catch(fail('search log'));
    return reply.code(204).send();
  });

  app.post('/v1/links/:id/click', {
    schema: { params: Type.Object({ id: Type.Integer({ minimum: 1 }) }) },
  }, async (req, reply) => {
    const id = req.params.id;
    const day = dayKey();
    // Counts each visitor once per link per hour, so repeat clicks can't game Trending.
    // Unknown ids are dropped by the flush job's join on links.
    redis.set(K.clickSeen(id, visitor(req)), '1', 'EX', 3600, 'NX')
      .then((fresh) => fresh && redis.multi()
        .hincrby(K.clicks(day), String(id), 1).expire(K.clicks(day), DAY_TTL)
        .hincrby(K.traffic(day), 'clicks', 1).expire(K.traffic(day), DAY_TTL)
        .exec())
      .catch(fail('click'));
    return reply.code(204).send();
  });

  app.post('/v1/pv', async (req, reply) => {
    const day = dayKey();
    redis.multi()
      .hincrby(K.traffic(day), 'pv', 1).expire(K.traffic(day), DAY_TTL)
      .pfadd(K.visitors(day), visitor(req)).expire(K.visitors(day), DAY_TTL)
      .exec().catch(fail('pageview'));
    return reply.code(204).send();
  });

  // Anonymous reports, rate-limited per IP. One per link per visitor per day; duplicates still get 202
  // so spammers learn nothing.
  app.post('/v1/reports', {
    config: {
      rateLimit: { max: async () => (await getSettings('security')).rateLimits.reportsPerHour, timeWindow: 3_600_000 },
    },
    schema: {
      body: Type.Object({
        linkId: Type.Integer({ minimum: 1 }), reason: Reason, note: Type.Optional(Type.String({ maxLength: 500 })),
      }, { additionalProperties: false }),
    },
  }, async (req, reply) => {
    const { linkId, reason, note = '' } = req.body;
    const v = visitor(req);
    if (await redis.set(K.reportSeen(linkId, v), '1', 'EX', 86_400, 'NX')) {
      try {
        await db.insert(reports).values({ linkId, reason, note: note.trim(), ipHash: v });
      } catch (err) {
        if (pgCode(err) === '23503') return reply.code(404).send({ error: 'Unknown link' });
        throw err;
      }
    }
    return reply.code(202).send();
  });

  // About section facts: contact details and the owner's response times, plus the live link-checker schedule
  // that the Methodology page quotes (so the page never promises more than the worker actually does).
  app.get('/v1/about', {
    config: { cache: 300 },
    schema: {
      response: {
        200: Type.Object({
          contactEmail: S, dmcaEmail: S, reviewTime: S, dmcaTime: S, requestsOpen: Type.Boolean(),
          linkCheck: Type.Object({ enabled: Type.Boolean(), recheckHours: Type.Integer(), failureThreshold: Type.Integer() }),
        }),
      },
    },
  }, async () => {
    const [about, { linkCheck }] = await Promise.all([getSettings('about'), getSettings('automation')]);
    return { ...about, dmcaEmail: about.dmcaEmail || about.contactEmail, linkCheck };
  });

  // "Suggest a website". Rate-limited per IP like reports. A hidden honeypot field catches form-filling bots;
  // they get the same 202 as people and nothing is stored. Sites already listed say so; a site already
  // waiting in the queue isn't stored twice. (Host matching scans links once: fine at directory scale.)
  app.post('/v1/submissions', {
    config: {
      rateLimit: { max: async () => (await getSettings('security')).rateLimits.reportsPerHour, timeWindow: 3_600_000 },
    },
    schema: {
      body: Type.Object({
        url: Type.String({ maxLength: 500, pattern: '^https?://[^\\s]+$' }),
        title: Type.String({ maxLength: 120, pattern: '\\S' }),
        categoryId: Type.Optional(Type.Union([Type.Integer({ minimum: 1 }), Type.Null()])),
        note: Type.Optional(Type.String({ maxLength: 1000 })),
        contact: Type.Optional(Type.String({ maxLength: 200 })),
        website: Type.Optional(Type.String({ maxLength: 200 })), // honeypot: hidden from people, filled by bots
      }, { additionalProperties: false }),
      response: { 202: Type.Object({ listed: Type.Boolean() }), '4xx': Type.Object({ error: Type.String() }) },
    },
  }, async (req, reply) => {
    if (!(await getSettings('about')).requestsOpen) {
      return reply.code(403).send({ error: 'Suggestions are paused right now. Please try again later.' });
    }
    const { url, title, categoryId = null, note = '', contact = '', website = '' } = req.body;
    if (website) return reply.code(202).send({ listed: false });
    let host: string;
    try { host = siteHost(url.trim()); } catch { return reply.code(400).send({ error: "That doesn't look like a website address." }); }

    const [listed] = await db.execute(sql`
      SELECT 1 FROM links WHERE status = 'active' AND substring(lower(url) from ${HOST_RE}) = ${host} LIMIT 1`);
    if (listed) return reply.code(202).send({ listed: true });
    const [queued] = await db.execute(sql`
      SELECT 1 FROM submissions WHERE status = 'pending' AND substring(lower(url) from ${HOST_RE}) = ${host} LIMIT 1`);
    if (!queued) {
      try {
        await db.insert(submissions).values({
          url: url.trim(), title: title.trim(), categoryId, note: note.trim(), contact: contact.trim(), ipHash: visitor(req),
        });
      } catch (err) {
        if (pgCode(err) === '23503') return reply.code(400).send({ error: 'Please pick a category from the list.' });
        throw err;
      }
    }
    return reply.code(202).send({ listed: false });
  });

  // Served on the site's own domain via a Cloudflare Pages Function proxy (apps/web/functions).
  app.get('/ads.txt', { config: { cache: 3600 } }, async (_req, reply) =>
    reply.type('text/plain; charset=utf-8').send((await getSettings('seo')).adsTxt));

  // The Sitemap line must be an absolute URL, so it's built from the admin's SEO site URL.
  app.get('/robots.txt', { config: { cache: 3600 } }, async (_req, reply) => {
    const site = (await getSettings('seo')).siteUrl.replace(/\/$/, '');
    return reply.type('text/plain; charset=utf-8').send(`User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', { config: { cache: 3600 } }, async (_req, reply) => {
    const xml = await redis.get(K.sitemap);
    if (xml) return reply.type('application/xml; charset=utf-8').send(xml);
    await enqueue('sitemap', {}, { jobId: 'sitemap-on-demand' }); // built by the worker, not on the request path
    return reply.code(503).header('retry-after', '60').send({ error: 'Sitemap is being generated' });
  });
};
