import type { Scene } from '../lib/scene.js';
import { honoMount } from './hono.js';
import { mcpServer } from './mcp.js';
import { minimal } from './minimal.js';
import { realtime } from './realtime.js';
import { saas } from './saas.js';
import { webhooks } from './webhooks.js';

export const SCENES: readonly Scene[] = [minimal, saas, webhooks, realtime, honoMount, mcpServer];
