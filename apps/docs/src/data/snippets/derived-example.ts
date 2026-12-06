import { classify, schemaDataClasses } from '@tupik/core';
import { z } from 'zod';

const User = classify(z.object({ id: z.string(), email: z.string(), passwordHash: z.string() }), {
  email: 'pii',
  passwordHash: 'secret',
});

// «the classes live on the field schemas, so derived schemas keep them|as classes ficam no schema do campo, então schemas derivados as mantêm»
const PublicUser = User.omit({ passwordHash: true });
schemaDataClasses(z.array(PublicUser)); // { pii: ['email'] }
schemaDataClasses(User.extend({ team: z.string() }).partial()); // { pii: ['email'], secret: ['passwordHash'] }

// «one field, marked directly|um campo, marcado direto»
const Contact = z.object({ name: z.string(), phone: classify(z.string(), 'pii') });
