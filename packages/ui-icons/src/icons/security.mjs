// @ts-check
/** Segurança. */

/** @type {readonly import('../icons.mjs').IconDef[]} */
export const securityIcons = [
  { name: 'lock', category: 'security', tags: ['private', 'closed', 'password'], path: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>' },
  { name: 'unlock', category: 'security', tags: ['open', 'access'], path: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.8-1.2"/>' },
  { name: 'key', category: 'security', tags: ['access', 'api', 'login'], path: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M14 9l2 2"/>' },
  { name: 'shield', category: 'security', tags: ['protect', 'security', 'privacy'], path: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/>' },
  { name: 'shield-check', category: 'security', tags: ['verified', 'secure', 'protected'], path: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/>' },
  { name: 'shield-alert', category: 'security', tags: ['warning', 'protect', 'risk'], path: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/><path d="M12 8v4M12 16h.01"/>' },
  { name: 'shield-off', category: 'security', tags: ['disabled', 'unprotected', 'off'], path: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/><path d="m4 4 16 16"/>' },
  { name: 'fingerprint', category: 'security', tags: ['identity', 'biometric', 'scan'], path: '<path d="M6 19c-1.3-2-2-4.3-2-6.5a8 8 0 0 1 16 0c0 2.2-.7 4.5-2 6.5"/><path d="M9 20c-.7-1.5-1-3.2-1-5a4 4 0 0 1 8 0c0 1.8-.3 3.5-1 5"/><path d="M12 20v-4"/>' },
  { name: 'scan', category: 'security', tags: ['scan', 'frame', 'inspect'], path: '<path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/><path d="M4 12h16"/>' },
  { name: 'key-round', category: 'security', tags: ['access', 'password', 'unlock'], path: '<circle cx="7" cy="12" r="4"/><path d="M11 12h10M17 12v3M20 12v2"/>' },
  { name: 'lock-keyhole', category: 'security', tags: ['locked', 'secure', 'private'], path: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/><circle cx="12" cy="15" r="1.5"/><path d="M12 16.5v2"/>' },
  { name: 'user-lock', category: 'security', tags: ['account', 'locked', 'private'], path: '<circle cx="9" cy="8" r="4"/><path d="M2 21c.8-3.6 3.6-6 7-6 1.2 0 2.4.3 3.4.9"/><rect x="14" y="15" width="8" height="6" rx="1.5"/><path d="M16 15v-2a2 2 0 0 1 4 0v2"/>' },
  { name: 'eye-scan', category: 'security', tags: ['scan', 'vision', 'identity'], path: '<path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4"/><path d="M6.5 12S9 8 12 8s5.5 4 5.5 4-2.5 4-5.5 4-5.5-4-5.5-4Z"/><circle cx="12" cy="12" r="1.5"/>' },
  { name: 'badge-check', category: 'security', tags: ['verified', 'badge', 'trust'], path: '<circle cx="12" cy="9" r="5"/><path d="m9 13-1 8 4-2 4 2-1-8"/><path d="m10 9 1.5 1.5L14.5 7"/>' },
  { name: 'siren', category: 'security', tags: ['alarm', 'alert', 'emergency'], path: '<path d="M6 18v-5a6 6 0 0 1 12 0v5"/><rect x="3" y="18" width="18" height="3" rx="1.5"/><path d="M12 3v2M4.5 6.5l1.5 1.5M19.5 6.5 18 8"/>' },
];
