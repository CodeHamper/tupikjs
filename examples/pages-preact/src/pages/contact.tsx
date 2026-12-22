import { definePage } from '@tupik/pages';
import type { FormState } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { PageHeading } from '../components/PageHeading.js';

const SentProps = s.object({ sent: s.boolean() });

/** The fields of the form, rendered with `.map`. */
const FIELDS: readonly {
  readonly name: 'name' | 'email' | 'message';
  readonly label: string;
  readonly type: 'text' | 'email' | 'textarea';
  readonly hint: string;
  readonly autocomplete?: string;
}[] = [
  { name: 'name', label: 'Name', type: 'text', hint: 'How we should address you.', autocomplete: 'name' },
  { name: 'email', label: 'Email', type: 'email', hint: 'We reply to this address.', autocomplete: 'email' },
  { name: 'message', label: 'Message', type: 'textarea', hint: 'At least 10 characters.' },
];

const ContactInput = s.object({
  // `check` returns the message to show; a built-in rule (`min`, `format`) uses its own.
  name: s.string({ check: (value) => (value === '' ? 'Tell us your name' : undefined) }),
  email: s.string({ format: 'email' }),
  message: s.string({ check: (value) => (value.length < 10 ? 'Write at least 10 characters' : undefined) }),
});

function Field({ field, form }: { readonly field: (typeof FIELDS)[number]; readonly form: FormState | undefined }) {
  const value = form?.values[field.name] ?? '';
  const error = form?.errors[field.name]?.[0];
  const hintId = `${field.name}-hint`;
  const errorId = `${field.name}-error`;
  const describedBy = error ? `${hintId} ${errorId}` : hintId;
  const shared = {
    id: field.name,
    name: field.name,
    'aria-invalid': error ? 'true' : undefined,
    'aria-describedby': describedBy,
    required: true,
  } as const;
  return (
    <div class="field">
      <label class="label" for={field.name}>
        {field.label}
      </label>
      {field.type === 'textarea' ? (
        <textarea class="textarea" value={value} {...shared} />
      ) : (
        <input class="input" type={field.type} value={value} autocomplete={field.autocomplete} {...shared} />
      )}
      <p class="hint" id={hintId}>
        {field.hint}
      </p>
      {error && (
        <p class="field-error" id={errorId}>
          {error}
        </p>
      )}
    </div>
  );
}

/** A form POST to the page itself: same-origin check, size limit and validation run before `handle`. */
export default definePage({
  access: 'public',
  title: 'Contact',
  props: SentProps,
  load: (ctx) => ({ sent: ctx.query['sent'] === '1' }),
  action: {
    input: ContactInput,
    // DEMO ONLY: a real app would store the message or send it to a queue here.
    handle: (ctx) => ctx.redirect('/contact?sent=1', 303),
  },
  component: ({ sent, form }) => (
    <section class="section">
      <div class="container container-narrow stack stack-lg">
        <PageHeading
          eyebrow="Form action"
          title="Contact"
          lead="A POST to this page runs same-origin checks, a size limit and validation before the action handles it."
        />
        {sent && (
          <div class="alert alert-success" role="status">
            <div>
              <p class="alert-title">Your message passed every check</p>
              <p class="alert-body">This example has no inbox, so it was not stored. Send it to one in the action of src/pages/contact.tsx.</p>
            </div>
          </div>
        )}
        {form && (
          <div class="alert alert-danger" role="alert">
            <div>
              <p class="alert-title">The message was not sent</p>
              <p class="alert-body">Check the fields marked below. What you typed is still there.</p>
            </div>
          </div>
        )}
        {/* noValidate: this example shows the answer of the server. Remove it to let the browser check first. */}
        <form class="card ex-stage" method="post" noValidate>
          <div class="card-body stack">
            {FIELDS.map((field) => (
              <Field key={field.name} field={field} form={form} />
            ))}
            <div class="form-actions">
              <button class="btn btn-primary" type="submit">
                Send message
              </button>
            </div>
          </div>
        </form>
      </div>
    </section>
  ),
});
