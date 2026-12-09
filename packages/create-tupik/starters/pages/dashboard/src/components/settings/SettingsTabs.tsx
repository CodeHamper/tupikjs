import type { ComponentChildren } from 'preact';

const TABS = [
  { id: 'profile', label: 'Profile' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'billing', label: 'Billing' },
  { id: 'security', label: 'Security' },
] as const;

type SettingsTabId = (typeof TABS)[number]['id'];

/**
 * Tab strip with `data-tabs`: ui.js switches the panels, moves the selection and handles the arrow keys.
 * Without script the first panel shows and the others stay in the markup.
 */
export function SettingsTabs({ panels }: { readonly panels: Readonly<Record<SettingsTabId, ComponentChildren>> }) {
  return (
    <div data-tabs>
      <div class="tabs" role="tablist" aria-label="Settings sections">
        {TABS.map((tab, index) => (
          <button key={tab.id} class="tab" type="button" role="tab" id={`tab-${tab.id}-btn`} aria-controls={`tab-${tab.id}`} aria-selected={index === 0}>
            {tab.label}
          </button>
        ))}
      </div>
      {TABS.map((tab, index) => (
        <div key={tab.id} class="mt-6" role="tabpanel" id={`tab-${tab.id}`} aria-labelledby={`tab-${tab.id}-btn`} hidden={index !== 0}>
          {panels[tab.id]}
        </div>
      ))}
    </div>
  );
}
