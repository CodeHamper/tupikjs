import type { ComponentChildren } from 'preact';
import { CUSTOMERS } from '../../data/customers.js';
import { TODAY } from '../../data/tasks.js';

interface InvoiceFormProps {
  /** First message of each rejected field. */
  readonly errors: Readonly<Record<string, string | undefined>>;
  /** What the person typed, kept after a rejected post. */
  readonly values: Readonly<Record<string, string>>;
}

interface FieldProps {
  readonly id: string;
  readonly label: string;
  readonly error: string | undefined;
  readonly hint?: string;
  readonly optional?: boolean;
  readonly children: ComponentChildren;
}

function Field({ id, label, error, hint, optional = false, children }: FieldProps) {
  return (
    <div class="field">
      <label class="label" for={id}>
        {label} {optional ? <span class="label-optional">Optional</span> : null}
      </label>
      {children}
      {error ? (
        <p class="field-error" id={`${id}-note`}>
          {error}
        </p>
      ) : hint ? (
        <p class="hint" id={`${id}-note`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Attributes a rejected field needs: the state, and the message or hint that describes it. */
const state = (id: string, error: string | undefined) => ({ 'aria-invalid': error ? ('true' as const) : undefined, 'aria-describedby': `${id}-note` });

/** A plain form post. ui.js filters the customers while typing and opens the calendar; without it both are native fields. */
export function InvoiceForm({ errors, values }: InvoiceFormProps) {
  return (
    <form class="stack stack-lg" method="post" action="/new-invoice">
      <Field id="customer" label="Customer" error={errors['customer']} hint="Type part of the name, then choose it.">
        <div data-combobox="" data-combobox-filter="">
          <input
            id="customer"
            class="input"
            name="customer"
            role="combobox"
            aria-expanded="false"
            aria-controls="customer-list"
            aria-autocomplete="list"
            autocomplete="off"
            required
            value={values['customer'] ?? ''}
            {...state('customer', errors['customer'])}
          />
          <div id="customer-list" role="listbox" aria-label="Customers" hidden>
            {CUSTOMERS.map((customer) => (
              <div key={customer.id} role="option" data-keywords={`${customer.segment} ${customer.city}`}>
                {customer.name}
              </div>
            ))}
          </div>
        </div>
      </Field>
      <div class="grid gap-6 sm:grid-cols-2">
        <Field id="amount" label="Amount" error={errors['amount']} hint="From $1.00 to $1,000,000.00.">
          <div class="input-group">
            <span class="input-addon">US$</span>
            <input id="amount" class="input" name="amount" type="number" inputmode="decimal" min="1" max="1000000" step="0.01" required value={values['amount'] ?? ''} {...state('amount', errors['amount'])} />
          </div>
        </Field>
        <Field id="due" label="Due date" error={errors['due']} hint="Weekdays only, from today on.">
          <div class="date-field" data-date-field="" data-disabled-days="0,6">
            <input id="due" class="input" name="due" type="date" min={TODAY} required value={values['due'] ?? '2026-03-30'} {...state('due', errors['due'])} />
          </div>
        </Field>
      </div>
      <Field id="note" label="Note for the customer" optional error={errors['note']} hint="Up to 200 characters, printed at the end of the invoice.">
        <textarea id="note" class="textarea" name="note" rows={3} maxLength={200} value={values['note'] ?? ''} {...state('note', errors['note'])} />
      </Field>
      <div class="form-actions">
        <a class="btn" href="/invoices">
          Cancel
        </a>
        <button class="btn btn-primary" type="submit">
          Create invoice
        </button>
      </div>
    </form>
  );
}
