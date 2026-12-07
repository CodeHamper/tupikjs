// @ts-check
/** Setas e navegação. */

/** @type {readonly import('../icons.mjs').IconDef[]} */
export const arrowsIcons = [
  { name: 'arrow-left', category: 'arrows', tags: ['back', 'previous'], path: '<path d="M19 12H5M11 6l-6 6 6 6"/>' },
  { name: 'arrow-right', category: 'arrows', tags: ['next', 'forward'], path: '<path d="M5 12h14M13 6l6 6-6 6"/>' },
  { name: 'arrow-up', category: 'arrows', tags: ['top'], path: '<path d="M12 19V5M6 11l6-6 6 6"/>' },
  { name: 'arrow-down', category: 'arrows', tags: ['bottom'], path: '<path d="M12 5v14M6 13l6 6 6-6"/>' },
  { name: 'arrow-up-right', category: 'arrows', tags: ['growth', 'link', 'open'], path: '<path d="M7 17 17 7M8 7h9v9"/>' },
  { name: 'arrow-down-right', category: 'arrows', tags: ['decrease'], path: '<path d="M7 7l10 10M17 8v9H8"/>' },
  { name: 'chevron-up', category: 'arrows', tags: ['collapse', 'expand'], path: '<path d="m6 15 6-6 6 6"/>' },
  { name: 'chevron-down', category: 'arrows', tags: ['dropdown', 'expand'], path: '<path d="m6 9 6 6 6-6"/>' },
  { name: 'chevron-left', category: 'arrows', tags: ['previous', 'carousel'], path: '<path d="m15 6-6 6 6 6"/>' },
  { name: 'chevron-right', category: 'arrows', tags: ['next', 'carousel', 'breadcrumb'], path: '<path d="m9 6 6 6-6 6"/>' },
  { name: 'refresh', category: 'arrows', tags: ['reload', 'sync'], path: '<path d="M20 11a8 8 0 0 0-14.6-4.5L4 9M4 4v5h5M4 13a8 8 0 0 0 14.6 4.5L20 15M20 20v-5h-5"/>' },
  { name: 'corner-down-left', category: 'arrows', tags: ['reply', 'return'], path: '<path d="M9 10l-5 5 5 5M20 4v7a4 4 0 0 1-4 4H4"/>' },
  { name: 'external-link', category: 'arrows', tags: ['open', 'new tab'], path: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>' },
  { name: 'expand', category: 'arrows', tags: ['fullscreen', 'maximize'], path: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>' },
  { name: 'repeat', category: 'arrows', tags: ['loop', 'recurring'], path: '<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>' },
  { name: 'arrow-up-left', category: 'arrows', tags: ['northwest', 'diagonal'], path: '<path d="M17 17 7 7M7 7h9M7 7v9"/>' },
  { name: 'arrow-down-left', category: 'arrows', tags: ['southwest', 'diagonal'], path: '<path d="M17 7 7 17M7 8v9h9"/>' },
  { name: 'move', category: 'arrows', tags: ['drag', 'direction', 'all'], path: '<path d="M12 3v18M3 12h18M12 3l-2 2M12 3l2 2M12 21l-2-2M12 21l2-2M3 12l2-2M3 12l2 2M21 12l-2-2M21 12l-2 2"/>' },
  { name: 'shuffle', category: 'arrows', tags: ['random', 'mix', 'cross'], path: '<path d="M3 7h2a4 4 0 0 1 2.8 1.2L17 17h4M3 17h2a4 4 0 0 0 2.8-1.2L17 7h4"/><path d="m17 3 4 4-4 4M17 13l4 4-4 4"/>' },
  { name: 'undo', category: 'arrows', tags: ['back', 'revert', 'cancel'], path: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>' },
  { name: 'redo', category: 'arrows', tags: ['forward', 'repeat', 'again'], path: '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>' },
];
