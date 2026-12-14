import { classify, schemaDataClasses } from '@tupik/core';
import * as s from '@tupik/schema/builders';

const User = classify(s.object({ id: s.string(), email: s.string(), passwordHash: s.string() }), {
  email: 'pii',
  passwordHash: 'secret',
});

// «the classes live on the field schemas, so derived schemas keep them|as classes ficam no schema do campo, então schemas derivados as mantêm»
const PublicUser = s.object({ id: User.entries.id, email: User.entries.email });
schemaDataClasses(s.array(PublicUser)); // { pii: ['email'] }
schemaDataClasses(s.object({ ...User.entries, team: s.string() })); // { pii: ['email'], secret: ['passwordHash'] }

// «one field, marked directly|um campo, marcado direto»
const Contact = s.object({ name: s.string(), phone: s.string().pii() });
