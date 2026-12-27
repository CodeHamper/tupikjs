import { passwordFingerprint } from '@tupik/password';

// «sign in: the fingerprint goes in the token|login: o fingerprint vai no token»
const pwf = await passwordFingerprint(user.passwordHash);
const token = await signJwt({ sub: user.id, pwf }, env.JWT_SECRET, { expiresInSec: 2_592_000 });

// «each request: a password changed since then no longer matches|cada requisição: uma senha trocada desde então não confere mais»
if (claims.pwf !== (await passwordFingerprint(user.passwordHash))) return ctx.fail('SESSION_EXPIRED');
