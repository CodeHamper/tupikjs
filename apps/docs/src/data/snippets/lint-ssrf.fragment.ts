import { assertPublicHttpsUrl } from '@tupik/middleware';

const target = assertPublicHttpsUrl(ctx.body.webhook); // «TypeError when refused|TypeError quando recusada»
const response = await fetch(target, { method: 'POST', body: payload, redirect: 'manual' });
