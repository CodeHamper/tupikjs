import { classify, createModule } from '@tupik/core';
import { acceptAudit } from '@tupik/openapi';
import * as s from '@tupik/schema/builders';

const SignUp = classify(s.object({ email: s.string(), password: s.string() }), { email: 'pii', password: 'secret' });

createModule('/auth').post('/sign-up', {
  access: 'public',
  schema: { body: SignUp },
  // «the reason is mandatory and shows up in every report|o motivo é obrigatório e aparece em todo relatório»
  tags: [acceptAudit('public-sensitive-data', 'sign-up receives the e-mail before there is a user')],
  handler: () => ({ ok: true }),
});
