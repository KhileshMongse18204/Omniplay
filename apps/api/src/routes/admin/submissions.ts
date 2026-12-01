import { Type, type FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { eq, sql } from 'drizzle-orm';
import { logActivity } from '@omniplay/core/activity';
import { db } from '@omniplay/core/db';
import { submissions } from '@omniplay/core/schema';
import { HOST_RE } from '../../http.ts';
import { httpError, Id } from './util.ts';

// "Suggest a website" queue (public Request page). Editors decide, because a good suggestion becomes a link:
// the admin's "Add as link" opens the link editor prefilled and marks the suggestion added once it's saved.

const Status = (opts: { default?: string } = {}) =>
  Type.Union([Type.Literal('pending'), Type.Literal('added'), Type.Literal('rejected')], opts);
const editor = { config: { role: 'editor' as const } };

export const submissionRoutes: FastifyPluginAsyncTypebox = async (app) => {
  // Newest first, with the category and, when the same site is already in the directory (any status), that
  // link's status, so duplicates are obvious before anyone re-adds them.
  app.get('/submissions', {
    ...editor,
    schema: { querystring: Type.Object({ status: Status({ default: 'pending' }) }, { additionalProperties: false }) },
  }, async (req) =>
    db.execute(sql`
      SELECT s.id, s.url, s.title, s.note, s.contact, s.status, s.category_id AS "categoryId",
             s.created_at AS "createdAt", s.reviewed_at AS "reviewedAt",
             c.name AS "categoryName", c.icon AS "categoryIcon", u.name AS "reviewer",
             (SELECT l.status FROM links l
               WHERE substring(lower(l.url) from ${HOST_RE}) = substring(lower(s.url) from ${HOST_RE}) LIMIT 1) AS "existing"
      FROM submissions s
      LEFT JOIN categories c ON c.id = s.category_id
      LEFT JOIN users u ON u.id = s.reviewed_by
      WHERE s.status = ${req.query.status}
      ORDER BY s.created_at DESC
      LIMIT 200`));

  app.get('/submissions/count', editor, async () => {
    const [row] = await db.select({ pending: sql<number>`count(*)::int` }).from(submissions).where(eq(submissions.status, 'pending'));
    return row;
  });

  app.patch('/submissions/:id', {
    ...editor,
    schema: { params: Id, body: Type.Object({ status: Status() }, { additionalProperties: false }) },
  }, async (req) => {
    const { status } = req.body;
    const pending = status === 'pending';
    const [s] = await db.update(submissions)
      .set({ status, reviewedBy: pending ? null : req.user.sub, reviewedAt: pending ? null : new Date() })
      .where(eq(submissions.id, req.params.id))
      .returning({ title: submissions.title });
    if (!s) throw httpError(404, 'Suggestion not found');
    const verb = { added: 'Marked as added', rejected: 'Rejected', pending: 'Moved back to pending' }[status];
    void logActivity(req.user.sub, `submission.${status}`, `${verb}: suggested site “${s.title}”`);
    return { ok: true };
  });

  app.delete('/submissions/:id', { ...editor, schema: { params: Id } }, async (req) => {
    const [s] = await db.delete(submissions).where(eq(submissions.id, req.params.id)).returning({ title: submissions.title });
    if (!s) throw httpError(404, 'Suggestion not found');
    void logActivity(req.user.sub, 'submission.delete', `Deleted suggested site “${s.title}”`);
    return { ok: true };
  });
};
