import { randomUUID } from 'node:crypto';
import { Type, type FastifyPluginAsyncTypebox, type Static, type TSchema } from '@fastify/type-provider-typebox';
import { asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@omniplay/core/db';
import { isHttpUrl } from '@omniplay/core/links';
import { enqueue } from '@omniplay/core/queue';
import { categories, links, stories, storyType } from '@omniplay/core/schema';
import { getSettings, saveSettings } from '@omniplay/core/settings';
import { mediaUrl, putObject, uploadsReady } from '@omniplay/core/storage';
import { pgCode } from '../../http.ts';
import { contentChanged, httpError, Id } from './util.ts';

// Stories manager: new movies, games, series… on the directory's websites, shown full-screen on the home page.
// CRUD, duplicate, bulk publish/unpublish/delete, drag order inside a ring, poster upload (the worker encodes
// it) and the "auto stories" switch. Every write clears the public cache, so changes show within a request.

const Lit = <T extends string>(...v: T[]) => Type.Union(v.map((x) => Type.Literal(x)));
// Null first: Fastify's Ajv coerces types, and with the string branch first a JSON null would arrive as "".
const Nullable = <T extends TSchema>(t: T) => Type.Union([Type.Null(), t]);

const Body = Type.Object({
  linkId: Type.Integer({ minimum: 1 }),
  categoryId: Type.Optional(Nullable(Type.Integer({ minimum: 1 }))), // ring override; null = the site's category
  type: Type.Optional(Lit(...storyType.enumValues)),
  title: Type.String({ minLength: 1, maxLength: 120 }),
  description: Type.Optional(Type.String({ maxLength: 280 })),
  availability: Type.Optional(Lit('out_now', 'coming_soon')),
  releaseDate: Type.Optional(Nullable(Type.String({ pattern: '^\\d{4}-\\d{2}-\\d{2}$' }))),
  ctaLabel: Type.Optional(Type.String({ maxLength: 40 })),
  ctaUrl: Type.Optional(Type.String({ maxLength: 2000 })),
  duration: Type.Optional(Type.Integer({ minimum: 3, maximum: 20 })),
  status: Type.Optional(Lit('draft', 'published')),
  startsAt: Type.Optional(Nullable(Type.String({ maxLength: 40 }))), // ISO 8601, checked below
  endsAt: Type.Optional(Nullable(Type.String({ maxLength: 40 }))),
}, { additionalProperties: false });
type In = Partial<Static<typeof Body>>;

/** Where a story stands right now, computed in SQL so the list and the public query agree. */
const state = sql<'draft' | 'scheduled' | 'live' | 'expired'>`CASE
  WHEN ${stories.status} = 'draft' THEN 'draft'
  WHEN ${stories.endsAt} IS NOT NULL AND ${stories.endsAt} <= now() THEN 'expired'
  WHEN ${stories.startsAt} IS NOT NULL AND ${stories.startsAt} > now() THEN 'scheduled'
  ELSE 'live' END`;
/** The ring (top-level category) a story shows in. */
const ring = sql<number>`coalesce(${stories.categoryId}, ${categories.parentId}, ${categories.id})`;

const instant = (v: string | null | undefined, what: string): Date | null | undefined => {
  if (v === undefined) return undefined;
  if (!v) return null; // null or ""

  const t = Date.parse(v);
  if (Number.isNaN(t)) throw httpError(400, `${what} is not a valid date and time`);
  return new Date(t);
};

const badLink = (err: unknown): never => {
  if (pgCode(err) === '23503') throw httpError(400, 'That website no longer exists');
  throw err;
};

/** Validate a create/patch body (merged with the current row for cross-field checks) into column values. */
async function columns(b: In, cur?: { startsAt: Date | null; endsAt: Date | null }) {
  const startsAt = instant(b.startsAt, 'The start');
  const endsAt = instant(b.endsAt, 'The end');
  const title = b.title?.trim();
  if (b.title !== undefined && !title) throw httpError(400, 'Give the story a title');
  const ctaUrl = b.ctaUrl?.trim();
  if (ctaUrl && !isHttpUrl(ctaUrl)) throw httpError(400, 'The button link must start with http:// or https://');
  if (b.releaseDate && Number.isNaN(Date.parse(b.releaseDate))) throw httpError(400, 'The release date is not a valid date');
  const releaseDate = b.releaseDate === '' ? null : b.releaseDate;
  const start = startsAt !== undefined ? startsAt : cur?.startsAt ?? null;
  const end = endsAt !== undefined ? endsAt : cur?.endsAt ?? null;
  if (start && end && end <= start) throw httpError(400, 'The end must be after the start');
  if (b.categoryId) {
    const [c] = await db.select({ parentId: categories.parentId }).from(categories).where(eq(categories.id, b.categoryId));
    if (!c) throw httpError(400, 'Category not found');
    if (c.parentId) throw httpError(400, 'Stories are grouped by top-level category: pick a main category');
  }
  return {
    ...b, title, ctaUrl, startsAt, endsAt, releaseDate, categoryId: b.categoryId === 0 ? null : b.categoryId,
    description: b.description?.trim(),
    ctaLabel: b.ctaLabel?.trim(),
  };
}

export const storyRoutes: FastifyPluginAsyncTypebox = async (app) => {
  // Raw poster bytes (PUT body = the file), like link logos. The admin's editor uploads a cropped 1080×1920 JPEG.
  app.addContentTypeParser(/^image\/(png|jpeg|webp|avif)$/, { parseAs: 'buffer', bodyLimit: 8 * 1024 * 1024 },
    (_req, body, done) => done(null, body));

  const editor = { config: { role: 'editor' as const } };

  app.get('/stories', editor, async () => {
    const items = await db.select({
      id: stories.id, linkId: stories.linkId, categoryId: stories.categoryId, ringId: ring,
      type: stories.type, title: stories.title, description: stories.description,
      availability: stories.availability, releaseDate: stories.releaseDate,
      ctaLabel: stories.ctaLabel, ctaUrl: stories.ctaUrl, posterKey: stories.posterKey, duration: stories.duration,
      status: stories.status, startsAt: stories.startsAt, endsAt: stories.endsAt, sortOrder: stories.sortOrder,
      updatedAt: stories.updatedAt, state,
      linkTitle: links.title, linkUrl: links.url, linkImage: links.imageKey, linkStatus: links.status, linkCategoryId: links.categoryId,
    }).from(stories)
      .innerJoin(links, eq(links.id, stories.linkId))
      .innerJoin(categories, eq(categories.id, links.categoryId))
      .orderBy(asc(stories.sortOrder), desc(stories.id))
      .limit(1000);
    return { items, mediaUrl, uploads: uploadsReady, autoFill: (await getSettings('stories')).autoFill };
  });

  app.post('/stories', { ...editor, schema: { body: Body } }, async (req, reply) => {
    const v = await columns(req.body);
    const [s] = await db.insert(stories)
      // New stories go first in their ring.
      .values({ ...v, linkId: req.body.linkId, title: v.title!, createdBy: req.user.sub, sortOrder: sql`(SELECT coalesce(min(sort_order), 0) - 1 FROM stories)` })
      .returning({ id: stories.id })
      .catch(badLink);
    await contentChanged(req.user.sub, 'story.create', `Added the story “${v.title}”`);
    return reply.code(201).send(s);
  });

  app.patch('/stories/:id', { ...editor, schema: { params: Id, body: Type.Partial(Body) } }, async (req) => {
    const [cur] = await db.select({ title: stories.title, startsAt: stories.startsAt, endsAt: stories.endsAt })
      .from(stories).where(eq(stories.id, req.params.id));
    if (!cur) throw httpError(404, 'Story not found');
    const v = await columns(req.body, cur);
    await db.update(stories).set({ ...v, updatedAt: new Date() }).where(eq(stories.id, req.params.id)).catch(badLink);
    await contentChanged(req.user.sub, 'story.update', `Edited the story “${v.title ?? cur.title}”`);
    return { ok: true };
  });

  // shortcut: poster variants stay in storage (content-addressed, possibly shared by a duplicate), like link logos.
  app.delete('/stories/:id', { ...editor, schema: { params: Id } }, async (req) => {
    const [s] = await db.delete(stories).where(eq(stories.id, req.params.id)).returning({ title: stories.title });
    if (!s) throw httpError(404, 'Story not found');
    await contentChanged(req.user.sub, 'story.delete', `Deleted the story “${s.title}”`);
    return { ok: true };
  });

  // A draft copy next to the original, sharing its poster: handy for a series of similar releases.
  app.post('/stories/:id/duplicate', { ...editor, schema: { params: Id } }, async (req, reply) => {
    const [src] = await db.select().from(stories).where(eq(stories.id, req.params.id));
    if (!src) throw httpError(404, 'Story not found');
    const { id: _, createdAt: __, updatedAt: ___, ...copy } = src;
    const title = `${src.title} (copy)`.slice(0, 120);
    const [s] = await db.insert(stories).values({ ...copy, title, status: 'draft', createdBy: req.user.sub }).returning({ id: stories.id });
    await contentChanged(req.user.sub, 'story.create', `Duplicated the story “${src.title}”`);
    return reply.code(201).send(s);
  });

  app.post('/stories/bulk', {
    ...editor,
    schema: {
      body: Type.Object({
        ids: Type.Array(Type.Integer({ minimum: 1 }), { minItems: 1, maxItems: 500 }),
        action: Lit('publish', 'unpublish', 'delete'),
      }, { additionalProperties: false }),
    },
  }, async (req) => {
    const { ids, action } = req.body;
    const where = inArray(stories.id, ids);
    if (action === 'delete') await db.delete(stories).where(where);
    else await db.update(stories).set({ status: action === 'publish' ? 'published' : 'draft', updatedAt: new Date() }).where(where);
    await contentChanged(req.user.sub, `story.bulk.${action}`, `Bulk ${action} on ${ids.length} stor${ids.length === 1 ? 'y' : 'ies'}`);
    return { ok: true, count: ids.length };
  });

  // New order for one ring: ids in display order. One UPDATE … FROM (VALUES …) however many stories move.
  app.post('/stories/reorder', {
    ...editor,
    schema: { body: Type.Object({ ids: Type.Array(Type.Integer({ minimum: 1 }), { minItems: 1, maxItems: 500 }) }, { additionalProperties: false }) },
  }, async (req) => {
    const values = sql.join(req.body.ids.map((id, i) => sql`(${id}::int, ${i}::int)`), sql`, `);
    await db.execute(sql`UPDATE stories s SET sort_order = v.ord FROM (VALUES ${values}) AS v(id, ord) WHERE s.id = v.id`);
    await contentChanged(req.user.sub, 'story.reorder', `Reordered ${req.body.ids.length} stories`);
    return { ok: true };
  });

  app.put('/stories/:id/poster', { ...editor, bodyLimit: 8 * 1024 * 1024, schema: { params: Id } }, async (req, reply) => {
    if (!uploadsReady) throw httpError(503, 'Uploads need Cloudflare R2: set the R2_* variables in .env');
    const body = req.body as unknown;
    if (!Buffer.isBuffer(body) || !body.length) throw httpError(415, 'Send the image bytes with an image/* content type');
    const [s] = await db.select({ id: stories.id }).from(stories).where(eq(stories.id, req.params.id));
    if (!s) throw httpError(404, 'Story not found');
    const rawKey = `raw/${randomUUID()}`;
    await putObject(rawKey, body, String(req.headers['content-type']), 'no-store');
    const job = await enqueue('story-poster', { storyId: s.id, rawKey });
    return reply.code(202).send({ jobId: job.id });
  });

  app.delete('/stories/:id/poster', { ...editor, schema: { params: Id } }, async (req) => {
    await db.update(stories).set({ posterKey: null, updatedAt: new Date() }).where(eq(stories.id, req.params.id));
    await contentChanged(req.user.sub, 'story.poster', `Removed the poster from story #${req.params.id}`);
    return { ok: true };
  });

  app.put('/stories/options', {
    ...editor,
    schema: { body: Type.Object({ autoFill: Type.Boolean() }, { additionalProperties: false }) },
  }, async (req) => {
    const saved = await saveSettings('stories', req.body, req.user.sub);
    await contentChanged(req.user.sub, 'settings.update', `Turned auto stories ${saved.autoFill ? 'on' : 'off'}`);
    return saved;
  });
};
