import { Icon } from '../Icon.js';
import { Panel } from '../Panel.js';

/** navigation.css (breadcrumb, pagination, steps, navbar), tabs.css, menu.css (dropdown-menu, menu items). */
export function NavigationShowcase() {
  return (
    <div class="stack stack-lg">
      <Panel id="tabs-title" title="Tabs" description="tabs.css: tabs, tab, tabs-pills, with data-tabs so ui.js switches the panels and the arrow keys.">
        <div class="stack">
          <div data-tabs>
            <div class="tabs" role="tablist" aria-label="Report period">
              <button class="tab" type="button" role="tab" id="demo-tab-week" aria-controls="demo-panel-week" aria-selected="true">Week</button>
              <button class="tab" type="button" role="tab" id="demo-tab-month" aria-controls="demo-panel-month" aria-selected="false">Month</button>
              <button class="tab" type="button" role="tab" id="demo-tab-year" aria-controls="demo-panel-year" aria-selected="false">Year</button>
            </div>
            <div class="pt-4" role="tabpanel" id="demo-panel-week" aria-labelledby="demo-tab-week">
              <p class="text-sm text-muted">Last seven days: $6,420.00 received.</p>
            </div>
            <div class="pt-4" role="tabpanel" id="demo-panel-month" aria-labelledby="demo-tab-month" hidden>
              <p class="text-sm text-muted">March so far: $48,230.00 received.</p>
            </div>
            <div class="pt-4" role="tabpanel" id="demo-panel-year" aria-labelledby="demo-tab-year" hidden>
              <p class="text-sm text-muted">This year: $112,480.00 received.</p>
            </div>
          </div>
          <div class="tabs tabs-pills" role="tablist" aria-label="Views">
            <button class="tab" type="button" role="tab" aria-selected="true">All</button>
            <button class="tab" type="button" role="tab" aria-selected="false">Open</button>
          </div>
        </div>
      </Panel>

      <Panel id="menu-title" title="Menus and dropdowns" description="menu.css: dropdown, dropdown-menu, menu-label, menu-item, menu-item-danger, menu-divider. Native details, so no script is needed.">
        <details class="dropdown">
          <summary class="btn btn-sm">Actions for INV-1052</summary>
          <div class="dropdown-menu" role="menu">
            <p class="menu-label">Invoice</p>
            <a class="menu-item" role="menuitem" href="/invoices">
              <Icon name="download" />
              Download PDF
            </a>
            <a class="menu-item" role="menuitem" href="/invoices">
              <Icon name="copy" />
              Copy the payment link
            </a>
            <div class="menu-divider" />
            <a class="menu-item menu-item-danger" role="menuitem" href="/invoices">
              <Icon name="trash" />
              Delete
            </a>
          </div>
        </details>
      </Panel>

      <Panel id="pagination-title" title="Breadcrumb, pagination and steps" description="navigation.css: breadcrumb, pagination, page-link, steps and step.">
        <div class="stack">
          <nav class="breadcrumb" aria-label="Breadcrumb">
            <a href="/">Overview</a>
            <Icon name="chevron-right" size="sm" />
            <a href="/invoices">Invoices</a>
            <Icon name="chevron-right" size="sm" />
            <span aria-current="page">INV-1052</span>
          </nav>
          <nav aria-label="Example pages">
            <div class="pagination">
              <span class="page-link" aria-disabled="true">
                <Icon name="chevron-left" />
              </span>
              <a class="page-link" href="/invoices" aria-current="page">1</a>
              <a class="page-link" href="/invoices">2</a>
              <a class="page-link" href="/invoices">3</a>
              <a class="page-link" href="/invoices" aria-label="Next page">
                <Icon name="chevron-right" />
              </a>
            </div>
          </nav>
          <ol class="steps" aria-label="Setup progress">
            <li class="step" aria-current="step">Company</li>
            <li class="step">Bank account</li>
            <li class="step">First invoice</li>
          </ol>
        </div>
      </Panel>

      <Panel id="navbar-title" title="Navbar" description="navigation.css: navbar, navbar-inner, navbar-brand, navbar-links, nav-link (marketing header; shown here as a sample).">
        <header class="navbar">
          <div class="container navbar-inner">
            <a class="navbar-brand" href="/components">
              Studio Lume
            </a>
            <nav class="navbar-links" aria-label="Sample">
              <a class="nav-link" href="/components">Components</a>
              <a class="nav-link" href="/reports">Reports</a>
            </nav>
          </div>
        </header>
      </Panel>
    </div>
  );
}
