import type { Context } from 'hono';
import { createApp } from '@tupik/core';
import { honoAuthenticate } from '@tupik/hono';

type AppEnv = { Variables: { user: User | undefined } };

const v2 = createApp({ authenticate: honoAuthenticate((c: Context<AppEnv>) => c.get('user')) });
