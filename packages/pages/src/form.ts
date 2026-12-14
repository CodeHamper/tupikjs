import type { StandardSchemaV1 } from '@tupik/core';

/** Attributes of the control of one form field, read from the schema of the form by `fieldProps`. */
export interface FieldProps {
  /** The field name, as posted. */
  readonly name: string;
  /** The `type` of the `<input>`; `select` asks for a `<select>` with one `<option>` per entry of `options`. */
  readonly type: 'text' | 'email' | 'url' | 'date' | 'datetime-local' | 'number' | 'checkbox' | 'select';
  readonly required?: boolean;
  readonly minLength?: number;
  readonly maxLength?: number;
  /** For the HTML `pattern` attribute, which matches the whole value: a pattern that is not anchored comes wrapped. */
  readonly pattern?: string;
  readonly min?: number;
  readonly max?: number;
  /** `1` for an integer, `any` for a number, or the `multipleOf` of the schema. */
  readonly step?: string;
  /** The values of an enum of strings, for a `select`. */
  readonly options?: readonly string[];
}

/** Callbacks of `enhanceForms`. */
export interface EnhanceFormsOptions {
  /** Runs when the fields are valid, before the post; return `false` to stop the post (to send it yourself). */
  readonly onSubmit?: (form: HTMLFormElement, values: Record<string, unknown>) => boolean | void;
  /** Runs when the fields are invalid, with every issue of the schema, including the ones that name no field. */
  readonly onErrors?: (issues: ReadonlyArray<StandardSchemaV1.Issue>, form: HTMLFormElement) => void;
}

type JsonNode = Readonly<Record<string, unknown>>;

const isNode = (value: unknown): value is JsonNode => typeof value === 'object' && value !== null && !Array.isArray(value);
const isNull = (value: unknown): boolean => isNode(value) && value['type'] === 'null';

/** Keywords that compose a node from other nodes: reading a field through them would be a guess. */
const COMPOSED = ['$ref', 'allOf', 'anyOf', 'oneOf'] as const;
const isComposed = (node: JsonNode): boolean => COMPOSED.some((keyword) => keyword in node);

const FORMAT_TYPES: Readonly<Record<string, FieldProps['type']>> = {
  email: 'email',
  url: 'url',
  uri: 'url',
  date: 'date',
  'date-time': 'datetime-local',
};

/** The JSON Schema of what the schema takes in: Standard JSON Schema first, then a `jsonSchema` the schema carries. */
function inputSchemaOf(schema: StandardSchemaV1): JsonNode | undefined {
  const standard = schema['~standard'] as { readonly jsonSchema?: { readonly input?: (options: { target: string }) => unknown } };
  const input = standard.jsonSchema?.input?.({ target: 'draft-2020-12' });
  if (isNode(input)) return input;
  const own = (schema as { readonly jsonSchema?: unknown }).jsonSchema;
  return isNode(own) ? own : undefined;
}

/** `[type, null]` under `anyOf` or `oneOf` (either order) gives the type; any other composition gives nothing. */
function unwrapNullable(node: JsonNode): JsonNode | undefined {
  if (!isComposed(node)) return node;
  const keywords = COMPOSED.filter((keyword) => keyword in node);
  const branches = keywords.length === 1 && keywords[0] !== '$ref' && keywords[0] !== 'allOf' ? node[keywords[0] as string] : undefined;
  if (!Array.isArray(branches) || branches.length !== 2) return undefined;
  const inner = (branches as readonly unknown[]).filter((branch) => !isNull(branch));
  const [only] = inner;
  // One level only: a composition inside the nullable is not read.
  return inner.length === 1 && isNode(only) && !isComposed(only) ? only : undefined;
}

/** The single type of a node; `["string", "null"]` counts as `string`. */
function typeOf(node: JsonNode): unknown {
  const type = node['type'];
  if (!Array.isArray(type)) return type;
  const named = (type as readonly unknown[]).filter((entry) => entry !== 'null');
  return named.length === 1 ? named[0] : type;
}

/**
 * The JSON Schema `pattern` may match any part of the value; the HTML attribute has to match all of it. A pattern
 * anchored at both ends (and with no alternative, which could escape the anchors) is the same in both.
 */
function htmlPattern(source: string): string {
  const anchored = source.startsWith('^') && /(?<!\\)(?:\\\\)*\$$/.test(source) && !source.includes('|');
  return anchored ? source : `[\\s\\S]*(?:${source})[\\s\\S]*`;
}

const numberAt = (node: JsonNode, key: string): number | undefined => (typeof node[key] === 'number' ? (node[key] as number) : undefined);

/**
 * Attributes for the control of the field `field`, read from the JSON Schema of what `schema` takes in: `name`,
 * `type`, and `required`, `minLength`, `maxLength`, `pattern`, `min`, `max`, `step` and `options` when the schema
 * states them. Spread the result into an `<input>`; `type: 'select'` asks for a `<select>` with the `options`.
 *
 * These attributes only give the visitor feedback before the post: a browser can skip every one of them. The schema
 * of the action still validates the fields on the server, and that answer is the one that counts.
 *
 * The schema has to expose its JSON Schema (`~standard.jsonSchema`, or a `jsonSchema` of its own) as an object with
 * `properties`. A field that is missing, of a type no single control holds (array, object, literal, an enum with a
 * value that is not a string) or behind `$ref`, `allOf`, `anyOf` or `oneOf` throws an error that names the field; the
 * one exception is a nullable field (`anyOf`/`oneOf` of a type and `null`), read as its type. A checkbox is never
 * `required`: an unchecked box posts nothing, and the attribute would demand a checked one.
 */
export function fieldProps(schema: StandardSchemaV1, field: string): FieldProps {
  const fail = (reason: string): Error => new Error(`pages: fieldProps(${JSON.stringify(field)}): ${reason}`);
  const root = inputSchemaOf(schema);
  if (root === undefined) throw fail('the schema does not expose `~standard.jsonSchema`');
  const properties = root['properties'];
  if (isComposed(root) || !isNode(properties)) throw fail('unsupported shape: the schema is not a plain object with `properties`');
  const declared = Object.hasOwn(properties, field) ? properties[field] : undefined;
  if (!isNode(declared)) throw fail(`the schema has no such field; it has: ${Object.keys(properties).join(', ')}`);
  const node = unwrapNullable(declared);
  if (node === undefined) throw fail('unsupported shape: `$ref`, `allOf`, `anyOf` and `oneOf` are read only as a type or `null`');

  const required = Array.isArray(root['required']) && (root['required'] as readonly unknown[]).includes(field);
  const type = typeOf(node);
  const values = node['enum'];
  let control: Pick<FieldProps, 'type' | 'step' | 'options'>;
  if (Array.isArray(values)) {
    const options = (values as readonly unknown[]).filter((value): value is string => typeof value === 'string');
    if ((type !== undefined && type !== 'string') || options.length !== values.length) throw fail('unsupported type: an enum with a value that is not a string');
    control = { type: 'select', options };
  } else if (type === 'boolean') {
    control = { type: 'checkbox' };
  } else if (type === 'integer' || type === 'number') {
    const multiple = numberAt(node, 'multipleOf');
    control = { type: 'number', step: multiple === undefined ? (type === 'integer' ? '1' : 'any') : String(multiple) };
  } else if (type === 'string') {
    const format = node['format'];
    control = { type: (typeof format === 'string' ? FORMAT_TYPES[format] : undefined) ?? 'text' };
  } else {
    throw fail(type === undefined ? 'unsupported type: the field declares none' : `unsupported type ${JSON.stringify(type)}`);
  }

  const minLength = numberAt(node, 'minLength');
  const maxLength = numberAt(node, 'maxLength');
  const pattern = node['pattern'];
  const min = numberAt(node, 'minimum');
  const max = numberAt(node, 'maximum');
  return {
    name: field,
    type: control.type,
    ...(required && control.type !== 'checkbox' ? { required: true } : {}),
    ...(minLength === undefined ? {} : { minLength }),
    ...(maxLength === undefined ? {} : { maxLength }),
    ...(typeof pattern === 'string' ? { pattern: htmlPattern(pattern) } : {}),
    ...(min === undefined ? {} : { min }),
    ...(max === undefined ? {} : { max }),
    ...(control.step === undefined ? {} : { step: control.step }),
    ...(control.options === undefined ? {} : { options: control.options }),
  };
}

/** The fields as the server reads them (`readForm`): a repeated name becomes an array. */
function valuesOf(form: HTMLFormElement, submitter: HTMLElement | null): Record<string, unknown> {
  // With the button, so its own name and value are among the fields, as in the post.
  const data = submitter === null ? new FormData(form) : new FormData(form, submitter);
  // A Map, not `{}`: a field named `constructor` or `__proto__` must not meet Object.prototype.
  const fields = new Map<string, unknown>();
  for (const [name, value] of data) {
    const previous = fields.get(name);
    if (previous === undefined) fields.set(name, value);
    else fields.set(name, Array.isArray(previous) ? [...(previous as unknown[]), value] : [previous, value]);
  }
  return Object.fromEntries(fields);
}

/** The field an issue is about: the first segment of its path, when that is a string. */
function fieldOf(issue: StandardSchemaV1.Issue): string | undefined {
  const head = issue.path?.[0];
  const key = typeof head === 'object' ? head.key : head;
  return typeof key === 'string' ? key : undefined;
}

/** `value` for a quoted attribute selector. */
const quoted = (value: string): string => value.replace(/["\\\n\r\f]/g, (char) => `\\${char.charCodeAt(0).toString(16)} `);

/** An id for the error element of `field` that no other element of the document has. */
function freeId(form: HTMLFormElement, field: string): string {
  // No white space: `aria-describedby` is a list separated by it.
  const base = `error-${field.replace(/\s+/g, '-')}`;
  let id = base;
  for (let n = 2; form.ownerDocument.getElementById(id) !== null; n += 1) id = `${base}-${n}`;
  return id;
}

/** Marks the fields the issues name; returns what undoes each mark. */
function markFields(form: HTMLFormElement, issues: ReadonlyArray<StandardSchemaV1.Issue>): (() => void)[] {
  const undo: (() => void)[] = [];
  const seen = new Set<string>();
  let first: HTMLElement | undefined;
  for (const issue of issues) {
    const field = fieldOf(issue);
    // The first message of a field is the one shown.
    if (field === undefined || seen.has(field)) continue;
    seen.add(field);
    const input = form.querySelector<HTMLElement>(`[name="${quoted(field)}"]`);
    let target = form.querySelector<HTMLElement>(`[data-error-for="${quoted(field)}"]`);
    if (target === null) {
      if (input === null) continue;
      const span = form.ownerDocument.createElement('span');
      span.setAttribute('data-field-error', '');
      span.id = freeId(form, field);
      // Right after the input; at the end of the form on an engine without `after()`.
      if (typeof input.after === 'function') input.after(span);
      else form.append(span);
      undo.push(() => span.remove());
      target = span;
    } else {
      const slot = target;
      if (slot.id === '') slot.id = freeId(form, field);
      undo.push(() => void (slot.textContent = ''));
    }
    // textContent, never markup: a message may quote what the visitor typed.
    target.textContent = issue.message;
    if (input === null) continue;
    const described = input.getAttribute('aria-describedby');
    const ids = described === null ? [] : described.split(/\s+/).filter((id) => id !== '');
    input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', ids.includes(target.id) ? ids.join(' ') : [...ids, target.id].join(' '));
    undo.push(() => {
      input.removeAttribute('aria-invalid');
      if (described === null) input.removeAttribute('aria-describedby');
      else input.setAttribute('aria-describedby', described);
    });
    first ??= input;
  }
  if (first !== undefined) {
    try {
      first.focus({ preventScroll: true });
    } catch {
      // An engine that does not take the options.
      first.focus();
    }
  }
  return undo;
}

/**
 * Validates every `<form>` under `root` with `schema` when it is submitted, before the post leaves the browser, and
 * returns a function that removes the listeners. The fields are read as the server reads them (a repeated name is
 * an array).
 *
 * - Valid: the marks of an earlier attempt are cleared and the native post goes on: nothing is fetched, the action
 *   of the page answers as always. `onSubmit(form, values)` runs first and stops the post by returning `false`.
 * - Invalid: the post is stopped. For each field an issue names (the first segment of its path), the control
 *   `[name="<field>"]` gets `aria-invalid="true"` and `aria-describedby`, and the first message of the field is
 *   written, as text, into the `[data-error-for="<field>"]` element of the form, or into a
 *   `<span data-field-error id="error-<field>">` created after the control. The first invalid control, in the order
 *   of the issues, takes focus. `onErrors(issues, form)` gets every issue, including the ones that name no field.
 *
 * This is feedback before the post, nothing more: a visitor can post without this script, so the schema of the
 * action still validates on the server, and that answer is the one that counts.
 *
 * A schema that validates asynchronously cannot keep the submit event waiting: the post is stopped, and the form
 * is submitted again (`requestSubmit`, with the same button) once the fields prove valid, so other `submit`
 * listeners of the form see two events. When the validation itself throws or rejects, the post goes on and the
 * server decides. Forms added to `root` later are not covered: call `enhanceForms` again for them.
 */
export function enhanceForms(root: ParentNode, schema: StandardSchemaV1, options: EnhanceFormsOptions = {}): () => void {
  const marks = new WeakMap<HTMLFormElement, (() => void)[]>();
  // Forms being submitted again after an asynchronous validation: their fields were already checked.
  const passing = new WeakSet<HTMLFormElement>();

  /** Shows the outcome of a validation; `true` when the post may go on. */
  const settle = (form: HTMLFormElement, result: StandardSchemaV1.Result<unknown>, values: Record<string, unknown>): boolean => {
    for (const undo of marks.get(form) ?? []) undo();
    marks.delete(form);
    if (result.issues === undefined) return options.onSubmit?.(form, values) !== false;
    marks.set(form, markFields(form, result.issues));
    options.onErrors?.(result.issues, form);
    return false;
  };

  const submitAgain = (form: HTMLFormElement, submitter: HTMLElement | null): void => {
    // Older engines have no requestSubmit; submit() posts without the event (and without the button).
    if (typeof form.requestSubmit !== 'function') return form.submit();
    passing.add(form);
    try {
      form.requestSubmit(submitter);
    } finally {
      // The event was dispatched inside the call, or never (the browser refused the fields).
      passing.delete(form);
    }
  };

  const listeners = Array.from(root.querySelectorAll('form'), (form) => {
    const listener = (event: Event): void => {
      if (passing.has(form)) return;
      const submitter = (event as SubmitEvent).submitter ?? null;
      const values = valuesOf(form, submitter);
      const result = schema['~standard'].validate(values);
      if (!(result instanceof Promise)) {
        if (!settle(form, result, values)) event.preventDefault();
        return;
      }
      // The event ends before the answer comes: stop this post, and submit again when the fields are valid.
      event.preventDefault();
      result.then(
        (settled) => {
          if (settle(form, settled, values)) submitAgain(form, submitter);
        },
        (error: unknown) => {
          console.error('tupik-pages: form validation failed', error);
          submitAgain(form, submitter);
        },
      );
    };
    form.addEventListener('submit', listener);
    return (): void => form.removeEventListener('submit', listener);
  });

  return () => {
    for (const remove of listeners.splice(0)) remove();
  };
}
