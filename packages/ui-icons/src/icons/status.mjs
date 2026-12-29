// @ts-check
/** Estado. */

/** @type {readonly import('../icons.mjs').IconDef[]} */
export const statusIcons = [
  { name: 'check-circle', category: 'status', tags: ['success', 'done', 'complete'], path: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>' },
  { name: 'x-circle', category: 'status', tags: ['error', 'fail', 'cancel'], path: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>' },
  { name: 'alert-triangle', category: 'status', tags: ['warning', 'attention', 'caution'], path: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/>' },
  { name: 'info', category: 'status', tags: ['information', 'note', 'hint'], path: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>' },
  { name: 'help-circle', category: 'status', tags: ['question', 'support', 'faq'], path: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 1-1 1.7v.5M12 17h.01"/>' },
  { name: 'loader', category: 'status', tags: ['spinner', 'loading', 'wait'], path: '<path d="M21 12a9 9 0 1 1-6.2-8.55"/>' },
  { name: 'circle', category: 'status', tags: ['dot', 'status', 'radio'], path: '<circle cx="12" cy="12" r="8"/>' },
  { name: 'flag', category: 'status', tags: ['report', 'milestone', 'country'], path: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>' },
  { name: 'alert-circle', category: 'status', tags: ['warning', 'attention', 'error'], path: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5M12 16h.01"/>' },
  { name: 'alert-octagon', category: 'status', tags: ['warning', 'stop', 'danger'], path: '<path d="M8 3h8l5 5v8l-5 5H8l-5-5V8l5-5Z"/><path d="M12 8v5M12 16h.01"/>' },
  { name: 'check-check', category: 'status', tags: ['done', 'double', 'complete'], path: '<path d="m2 12 5 5 10-10M11 17l2 2 8-8"/>' },
  { name: 'ban', category: 'status', tags: ['block', 'forbidden', 'stop'], path: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>' },
  { name: 'clock-alert', category: 'status', tags: ['time', 'warning', 'late'], path: '<circle cx="11" cy="12" r="8"/><path d="M11 8v4l2.5 1.5"/><path d="m18 2 3 5h-6l3-5Z"/>' },
  { name: 'help', category: 'status', tags: ['question', 'support', 'faq'], path: '<path d="M8.5 8.5a3.5 3.5 0 1 1 5.5 2.8c-1.2.8-2 1.5-2 2.7M12 19h.01"/>' },
  { name: 'lightbulb', category: 'status', tags: ['idea', 'tip', 'hint'], path: '<path d="M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-.7.6-1 1.3-1 2H9c0-.7-.3-1.4-1-2Z"/>' },
];
