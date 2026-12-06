import { hashPassword, needsRehash, verifyPassword } from '@tupik/password';

const phc = await hashPassword(password); // $argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>
const ok = await verifyPassword(user.passwordHash, password); // «constant time|tempo constante»
if (ok && needsRehash(user.passwordHash)) await saveHash(user.id, await hashPassword(password));
