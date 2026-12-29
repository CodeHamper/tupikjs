// @ts-check
/** Comércio. */

/** @type {readonly import('../icons.mjs').IconDef[]} */
export const commerceIcons = [
  { name: 'shopping-cart', category: 'commerce', tags: ['cart', 'buy', 'store'], path: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2.5 3.5h2.5l2.6 11.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20.5 7H6"/>' },
  { name: 'shopping-bag', category: 'commerce', tags: ['bag', 'buy', 'store'], path: '<path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>' },
  { name: 'credit-card', category: 'commerce', tags: ['payment', 'card', 'billing'], path: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/>' },
  { name: 'wallet', category: 'commerce', tags: ['money', 'purse', 'balance'], path: '<path d="M4 7a2 2 0 0 1 2-2h12v4"/><path d="M4 7v11a2 2 0 0 0 2 2h14V9H6a2 2 0 0 1-2-2Z"/><path d="M16 14.5h.01"/>' },
  { name: 'gift', category: 'commerce', tags: ['present', 'reward', 'offer'], path: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8c-1.5-3.5-5-4-5-1.5S10 8 12 8Zm0 0c1.5-3.5 5-4 5-1.5S14 8 12 8Z"/>' },
  { name: 'package', category: 'commerce', tags: ['box', 'parcel', 'shipping', 'product'], path: '<path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="m3 8 9 5 9-5M12 13v8"/>' },
  { name: 'receipt', category: 'commerce', tags: ['invoice', 'bill', 'nota'], path: '<path d="M5 3v18l2.5-1.5L10 21l2-1.5L14 21l2.5-1.5L19 21V3l-2.5 1.5L14 3l-2 1.5L10 3 7.5 4.5 5 3Z"/><path d="M9 9h6M9 13h6"/>' },
  { name: 'percent', category: 'commerce', tags: ['discount', 'sale', 'rate'], path: '<path d="M19 5 5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>' },
  { name: 'dollar-sign', category: 'commerce', tags: ['money', 'price', 'currency', 'cash'], path: '<path d="M12 2v20M17 6.5C16 5 14.3 4.5 12 4.5c-3 0-5 1.4-5 3.8 0 5.2 10 2.6 10 7.9 0 2.4-2.1 3.8-5 3.8-2.6 0-4.4-1-5.4-2.5"/>' },
  { name: 'store', category: 'commerce', tags: ['shop', 'storefront', 'retail'], path: '<path d="M5 9v11h14V9M3 9l2-5h14l2 5H3Z"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M9 20v-6h6v6"/>' },
  { name: 'truck', category: 'commerce', tags: ['shipping', 'delivery', 'transport'], path: '<path d="M2 6h11v10H2V6ZM13 9h4l4 4v3h-8V9Z"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>' },
  { name: 'coins', category: 'commerce', tags: ['money', 'cash', 'change'], path: '<circle cx="9" cy="9" r="6"/><circle cx="15" cy="15" r="6"/>' },
  { name: 'banknote', category: 'commerce', tags: ['money', 'bill', 'cash'], path: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 10v4M18 10v4"/>' },
  { name: 'piggy-bank', category: 'commerce', tags: ['savings', 'money', 'save'], path: '<ellipse cx="11" cy="13" rx="7.5" ry="5.5"/><path d="M18.5 11.5H20a1 1 0 0 1 1 1v1a1 1 0 0 1-1 1h-1.5M7 17.5V21M15 17.5V21M9 9.5h4M5.5 9.5 5 5.5l3.5 2"/>' },
  { name: 'barcode', category: 'commerce', tags: ['scan', 'product', 'code'], path: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7.5 8v8M11 8v8M14 8v8M16.5 8v8"/>' },
  { name: 'qr-code', category: 'commerce', tags: ['qr', 'scan', 'code'], path: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 19h2v2h-2z"/>' },
  { name: 'ticket', category: 'commerce', tags: ['event', 'admission', 'pass'], path: '<path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4V6Z"/><path d="M15 6v12"/>' },
  { name: 'scale', category: 'commerce', tags: ['balance', 'weight', 'justice'], path: '<path d="M12 3v18M5 21h14M4 8h16"/><path d="M2 14h6l-3-6-3 6ZM16 14h6l-3-6-3 6Z"/>' },
  { name: 'calculator', category: 'commerce', tags: ['math', 'numbers', 'calculate'], path: '<rect x="4" y="2" width="16" height="20" rx="2"/><rect x="7" y="5" width="10" height="4" rx="1"/><path d="M7 12h2M11 12h2M15 12h2M7 16h2M11 16h2M15 16h2M7 20h2M11 20h2M15 20h2"/>' },
  { name: 'cart', category: 'commerce', tags: ['shopping', 'buy', 'basket'], path: '<path d="M2 4h3l2 11h11l2-8H6"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>' },
  { name: 'gem', category: 'commerce', tags: ['diamond', 'jewel', 'premium'], path: '<path d="M6 3h12l4 6-10 13L2 9l4-6Z"/><path d="M11 3 8 9l4 13 4-13-3-6"/><path d="M2 9h20"/>' },
  { name: 'sparkles', category: 'commerce', tags: ['magic', 'stars', 'shine'], path: '<path d="M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8L11 3Z"/><path d="M19 14l.8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8L19 14Z"/><path d="M5 16l.5 1.5L7 18l-1.5.5L5 20l-.5-1.5L3 18l1.5-.5L5 16Z"/>' },
  { name: 'apple', category: 'commerce', tags: ['fruit', 'food', 'product'], path: '<path d="M12 7c-2.5-2.5-8-1.5-8 4 0 5 3 10 5.5 10 1 0 1.7-.5 2.5-.5s1.5.5 2.5.5C17 21 20 16 20 11c0-5.5-5.5-6.5-8-4Z"/><path d="M12 7c0-3 1.5-5 4-5"/>' },
  { name: 'utensils', category: 'commerce', tags: ['food', 'restaurant', 'fork', 'knife'], path: '<path d="M6 3v4M9 3v4M12 3v4a3 3 0 0 1-6 0V3M9 10v11"/><path d="M17 3c-2 2-3 4-3 7 0 2 1 3 3 3h1V3h-1ZM17 13v8"/>' },
];
