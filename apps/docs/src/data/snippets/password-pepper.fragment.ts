import { hashPassword, needsRehash, verifyPassword } from '@tupik/password';

const pepper = { secret: env.PASSWORD_PEPPER };

const peppered = await verifyPassword(user.passwordHash, password, pepper);
// «no match: it may be a hash from before the pepper|não conferiu: pode ser um hash de antes do pepper»
if (!peppered && !(await verifyPassword(user.passwordHash, password))) return ctx.fail('INVALID_CREDENTIALS');
if (!peppered || needsRehash(user.passwordHash)) {
  user.passwordHash = await hashPassword(password, pepper); // «a token issued below needs the new hash|um token emitido abaixo precisa do hash novo»
  await db.updateHash(user.id, user.passwordHash);
}
