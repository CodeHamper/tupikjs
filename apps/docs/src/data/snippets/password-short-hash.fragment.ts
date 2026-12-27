import { shortHash } from '@tupik/password';

const key = `login:${await shortHash(email.trim().toLowerCase(), { secret: env.RATE_LIMIT_SECRET })}`;
