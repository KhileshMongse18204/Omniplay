import type { FastifyPluginAsync } from 'fastify';
import { getObject } from '@omniplay/core/storage';

// Dev only (registered when R2 isn't configured): serves the worker's processed logo variants from
// <repo>/.media. Only finished variants are reachable (img|poster/<hash>-<size>.<fmt>), never raw uploads.
// In production, images come from R2's public domain through Cloudflare, not from the API.

const VARIANT = /^(?:img|poster)\/[a-f0-9]{20}-\d{2,4}\.(avif|webp)$/;
const TYPES = { avif: 'image/avif', webp: 'image/webp' } as const;

export const localMediaRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Params: { '*': string } }>('/media/*', { config: { rateLimit: false } }, async (req, reply) => {
    const key = req.params['*'];
    const m = VARIANT.exec(key);
    if (!m) return reply.code(404).send({ error: 'Not found' });
    const body = await getObject(key).catch(() => null);
    if (!body) return reply.code(404).send({ error: 'Not found' });
    return reply
      .header('content-type', TYPES[m[1] as keyof typeof TYPES])
      .header('cache-control', 'public, max-age=31536000, immutable') // content-addressed keys never change
      .header('cross-origin-resource-policy', 'cross-origin')
      .send(body);
  });
};
