export const ACCOUNT = {
  name: 'Carla Souza',
  email: 'carla@studiolume.com',
  plan: 'Growth',
  workspace: 'Studio Lume',
  // Secret: the loader returns it, the page schema cuts it before the component (and the HTML) see it.
  apiKey: 'tk_live_DEMO_KEY_NOT_REAL',
} as const;

export const SESSIONS = [
  { id: 's-1', device: 'Chrome on macOS', place: 'Austin, TX', when: 'Now, this device', current: true },
  { id: 's-2', device: 'Safari on iPhone', place: 'Austin, TX', when: 'Yesterday, 18:20', current: false },
  { id: 's-3', device: 'Edge on Windows', place: 'Dallas, TX', when: 'Mar 2, 09:14', current: false },
] as const;

export const ACCOUNT_STATS = [
  { label: 'Member since', value: 'Apr 12, 2023' },
  { label: 'Role', value: 'Owner' },
  { label: 'Workspace', value: 'Studio Lume' },
] as const;
