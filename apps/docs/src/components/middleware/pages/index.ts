import type { MiddlewareDoc } from '../shared.js';
import { compress } from './compress.js';
import { cookies } from './cookies.js';
import { cors } from './cors.js';
import { csrf } from './csrf.js';
import { helmet } from './helmet.js';
import { jwt } from './jwt.js';
import { logger } from './logger.js';
import { rateLimit } from './rate-limit.js';
import { requestId } from './request-id.js';
import { timing } from './timing.js';

/** Hand-written middleware pages, keyed by the slug used in `/docs/middleware/<slug>/`. */
export const handWritten: Readonly<Record<string, MiddlewareDoc>> = {
  cors,
  'rate-limit': rateLimit,
  jwt,
  logger,
  compress,
  helmet,
  'request-id': requestId,
  cookies,
  timing,
  csrf,
};
