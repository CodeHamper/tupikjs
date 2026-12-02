import { classify, createApp, createModule } from '@tupik/core';
import type { StandardSchemaV1 } from '@tupik/core';

interface Note {
  id: string;
  title: string;
  ownerEmail?: string;
  diagnosis?: string;
  apiKey?: string;
}

/** Identity schema typed as `T`, optionally carrying a JSON Schema. */
export function schema<T>(jsonSchema?: Record<string, unknown>): StandardSchemaV1<unknown, T> & { jsonSchema?: Record<string, unknown> } {
  const base = { '~standard': { version: 1 as const, vendor: 'test', validate: (value: unknown) => ({ value: value as T }) } };
  return jsonSchema === undefined ? base : { ...base, jsonSchema };
}

export const noteSchema = classify(
  schema<Note>({ type: 'object', properties: { id: { type: 'string' }, title: { type: 'string' }, diagnosis: { type: 'string' } } }),
  { ownerEmail: 'pii', diagnosis: 'health', apiKey: 'secret' },
);

export const NOTES: Readonly<Record<string, { owner: string; title: string }>> = {
  n1: { owner: 'ana', title: 'Ana note' },
  n2: { owner: 'bia', title: 'Bia note' },
};

export const principals = { owner: { headers: { 'x-user': 'ana' } }, other: { headers: { 'x-user': 'bia' } } };

interface NewNote {
  title: string;
  tags?: string[];
}

const NEW_NOTE_JSON = {
  type: 'object',
  properties: { title: { type: 'string', maxLength: 100 }, tags: { type: 'array', items: { type: 'string' } } },
  required: ['title'],
};

/** Validating body schema: an object with a short string title and optional string tags. */
const newNoteSchema: StandardSchemaV1<unknown, NewNote> & { jsonSchema: Record<string, unknown> } = {
  jsonSchema: NEW_NOTE_JSON,
  '~standard': {
    version: 1,
    vendor: 'test',
    validate: (value: unknown) => {
      const note = value as Partial<NewNote> | null;
      const valid = typeof note === 'object' && note !== null && !Array.isArray(note)
        && typeof note.title === 'string' && note.title.length <= 100
        && (note.tags === undefined || (Array.isArray(note.tags) && note.tags.length <= 50 && note.tags.every((tag) => typeof tag === 'string')));
      return valid ? { value: note as NewNote } : { issues: [{ message: 'expected { title: string, tags?: string[] }' }] };
    },
  },
};

/** Notes app: an owner route, an authenticated list, a validated create, a shared read and a public echo. */
export function notesApp(options: { leaky?: boolean; broken?: boolean } = {}) {
  const notes = createModule('/notes')
    .get('/', { access: 'authenticated', handler: () => [] })
    .get('/:id', {
      access: { owner: (ctx) => NOTES[ctx.params['id'] ?? '']?.owner },
      schema: { response: { 200: noteSchema } },
      handler: (ctx) => ({ id: ctx.params.id, title: NOTES[ctx.params['id'] ?? '']?.title ?? '' }),
    })
    .post('/', {
      access: 'authenticated',
      // `broken`: the schema validates nothing and the handler trusts the body.
      schema: { body: options.broken === true ? schema<NewNote>(NEW_NOTE_JSON) : newNoteSchema },
      handler: (ctx) => {
        if (typeof ctx.body?.title !== 'string') throw new TypeError('title.trim is not a function');
        return ctx.status(201).json({ id: 'n3', title: ctx.body.title.slice(0, 10) });
      },
    });
  const shared = createModule('/shared')
    // Bug on purpose (when `leaky`): any signed-in user reads any note, with the diagnosis.
    .get('/:id', {
      access: options.leaky === true ? 'authenticated' : { owner: (ctx) => NOTES[ctx.params['id'] ?? '']?.owner },
      schema: { response: { 200: noteSchema } },
      handler: (ctx) => ({ id: ctx.params.id, title: NOTES[ctx.params['id'] ?? '']?.title ?? '', diagnosis: 'flu', apiKey: 'k-1' }),
    });
  const echo = createModule('/echo').post('/', { access: 'public', handler: (ctx) => ({ received: ctx.body === null ? 'null' : typeof ctx.body }) });
  return createApp({
    response: 'off',
    authenticate: (ctx) => {
      const user = ctx.req.headers.get('x-user');
      return user === null ? null : { id: user };
    },
  }).register(notes, shared, echo);
}
