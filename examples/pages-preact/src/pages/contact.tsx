import { definePage } from '@tupik/pages';
import type { FormState } from '@tupik/pages';
import { z } from 'zod';

const SentProps = z.object({ sent: z.boolean() });

/** The fields of the form, rendered with `.map`. */
const FIELDS: readonly { readonly name: 'name' | 'email' | 'message'; readonly label: string; readonly type: string }[] = [
  { name: 'name', label: 'Name', type: 'text' },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'message', label: 'Message', type: 'textarea' },
];

const ContactInput = z.object({
  name: z.string().min(1, 'Tell us your name'),
  email: z.email('Use a valid email'),
  message: z.string().min(10, 'Write at least 10 characters'),
});

function Field({ field, form }: { field: (typeof FIELDS)[number]; form: FormState | undefined }) {
  const value = form?.values[field.name] ?? '';
  const error = form?.errors[field.name]?.[0];
  return (
    <p>
      <label for={field.name}>{field.label}</label>
      {field.type === 'textarea' ? (
        <textarea id={field.name} name={field.name} aria-invalid={error ? 'true' : undefined}>
          {value}
        </textarea>
      ) : (
        <input id={field.name} name={field.name} type={field.type} value={value} aria-invalid={error ? 'true' : undefined} />
      )}
      {error && <small role="alert">{error}</small>}
    </p>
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
    <>
      <h1>Contact</h1>
      {sent && <p role="status">Thanks, your message was sent.</p>}
      <form method="post">
        {FIELDS.map((field) => (
          <Field key={field.name} field={field} form={form} />
        ))}
        <button type="submit">Send</button>
      </form>
    </>
  ),
});
