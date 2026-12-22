import { NAV_SECTIONS } from '../config.js';
import { CUSTOMERS } from '../data/customers.js';
import { Icon } from './Icon.js';

/** Command palette, opened by the search box or Ctrl K (Cmd K on a Mac). ui.js filters the options and handles the keys. */
export function CommandMenu() {
  return (
    <dialog class="modal command" id="command-menu" data-command="" aria-label="Command menu">
      <div class="command-search">
        <Icon name="search" />
        <input class="command-input" type="text" role="combobox" aria-expanded="true" aria-controls="command-list" aria-label="Search pages, actions and customers" placeholder="Search pages, actions and customers" autocomplete="off" />
        <button class="btn btn-ghost btn-icon btn-sm" type="button" data-close="" aria-label="Close">
          <Icon name="x" />
        </button>
      </div>
      <div class="command-list" id="command-list" role="listbox" aria-label="Results">
        <div role="group" aria-labelledby="command-actions">
          <p class="command-group" id="command-actions">
            Actions
          </p>
          <a class="command-item" role="option" href="/new-invoice" data-keywords="create bill charge">
            <Icon name="plus" />
            New invoice
          </a>
          <a class="command-item" role="option" href="/invoices?status=overdue" data-keywords="late unpaid">
            <Icon name="alert-triangle" />
            See overdue invoices
          </a>
          <button class="command-item" type="button" role="option" data-value="theme" data-keywords="dark light mode">
            <Icon name="moon" />
            Switch the theme
          </button>
        </div>
        <div role="group" aria-labelledby="command-pages">
          <p class="command-group" id="command-pages">
            Go to
          </p>
          {NAV_SECTIONS.flatMap((section) => section.items).map((item) => (
            <a key={item.href} class="command-item" role="option" href={item.href}>
              <Icon name={item.icon} />
              {item.label}
            </a>
          ))}
        </div>
        <div role="group" aria-labelledby="command-customers">
          <p class="command-group" id="command-customers">
            Invoices of a customer
          </p>
          {CUSTOMERS.map((customer) => (
            <a key={customer.id} class="command-item" role="option" href={`/invoices?q=${encodeURIComponent(customer.name)}`} data-keywords={`${customer.segment} ${customer.city}`}>
              <Icon name="building" />
              {customer.name}
              <span class="text-xs text-subtle ml-auto">{customer.city}</span>
            </a>
          ))}
        </div>
      </div>
      <p class="command-empty" hidden>
        Nothing found. Try a page, a customer or a city.
      </p>
    </dialog>
  );
}
