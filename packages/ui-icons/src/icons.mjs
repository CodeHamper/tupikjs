// @ts-check
/**
 * Fonte única dos ícones do Tupik UI. O build (scripts/build.mjs) gera a partir daqui
 * o sprite, os arquivos SVG avulsos e o índice JSON.
 *
 * Regras de desenho: grade 24x24, traço (stroke="currentColor"), cantos e pontas arredondados.
 * O traço e a cor vêm da classe `.icon` do @tupik/ui; por isso o conteúdo não define stroke.
 */

/**
 * @typedef {'arrows' | 'interface' | 'security' | 'files' | 'communication' | 'commerce' | 'data' | 'devices' | 'media' | 'people' | 'status' | 'places' | 'tools' | 'nature'} IconCategory
 */

/**
 * @typedef {object} IconDef
 * @property {string} name Nome em kebab-case em inglês (vira `i-<name>` no sprite).
 * @property {IconCategory} category
 * @property {readonly string[]} tags Palavras extras para a busca (em inglês).
 * @property {string} path Marcação interna do SVG (um ou mais elementos), sem o <svg> externo.
 */

/** @type {readonly IconDef[]} */
export const icons = [
  // Setas e navegação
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

  // Interface
  { name: 'menu', category: 'interface', tags: ['hamburger', 'navigation'], path: '<path d="M4 7h16M4 12h16M4 17h16"/>' },
  { name: 'x', category: 'interface', tags: ['close', 'remove', 'cancel'], path: '<path d="M6 6l12 12M18 6 6 18"/>' },
  { name: 'plus', category: 'interface', tags: ['add', 'new', 'create'], path: '<path d="M12 5v14M5 12h14"/>' },
  { name: 'minus', category: 'interface', tags: ['remove', 'less', 'collapse'], path: '<path d="M5 12h14"/>' },
  { name: 'check', category: 'interface', tags: ['done', 'ok', 'confirm'], path: '<path d="M20 6 9 17l-5-5"/>' },
  { name: 'search', category: 'interface', tags: ['find', 'lookup'], path: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>' },
  { name: 'filter', category: 'interface', tags: ['funnel', 'sort'], path: '<path d="M4 5h16l-6 8v6l-4-2v-4L4 5Z"/>' },
  { name: 'sliders', category: 'interface', tags: ['controls', 'preferences', 'adjust'], path: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>' },
  { name: 'more-horizontal', category: 'interface', tags: ['dots', 'menu', 'options'], path: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>' },
  { name: 'more-vertical', category: 'interface', tags: ['dots', 'menu', 'options'], path: '<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>' },
  { name: 'settings', category: 'interface', tags: ['gear', 'config', 'preferences'], path: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5l1.6 2.6 3-.7.4 3 2.8 1.2-1.2 2.8 1.9 2.4-2.6 1.6.3 3-3 .4-1.2 2.8-2.8-1.1L12 21.5l-2.4-2.6-2.8 1.1-1.2-2.8-3-.4.3-3-2.6-1.6 1.9-2.4-1.2-2.8 2.8-1.2.4-3 3 .7Z"/>' },
  { name: 'grid', category: 'interface', tags: ['dashboard', 'apps', 'layout'], path: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>' },
  { name: 'list', category: 'interface', tags: ['items', 'bullets'], path: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>' },
  { name: 'eye', category: 'interface', tags: ['show', 'visible', 'preview'], path: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>' },
  { name: 'eye-off', category: 'interface', tags: ['hide', 'hidden', 'password'], path: '<path d="M3 3l18 18M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.6 3.4M6.6 6.6A16 16 0 0 0 2.5 12S6 18.5 12 18.5a9.6 9.6 0 0 0 4.4-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>' },
  { name: 'bookmark', category: 'interface', tags: ['save', 'saved'], path: '<path d="M6 3h12v18l-6-4.5L6 21V3Z"/>' },
  { name: 'star', category: 'interface', tags: ['favorite', 'rating'], path: '<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9L12 2.5Z"/>' },
  { name: 'heart', category: 'interface', tags: ['like', 'favorite'], path: '<path d="M12 20s-7.5-4.4-9.2-9A4.8 4.8 0 0 1 12 6.6 4.8 4.8 0 0 1 21.2 11C19.5 15.6 12 20 12 20Z"/>' },
  { name: 'tag', category: 'interface', tags: ['label', 'price'], path: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9Z"/><circle cx="8" cy="8" r="1.5"/>' },
  { name: 'power', category: 'interface', tags: ['on', 'off', 'shutdown'], path: '<path d="M12 3v8"/><path d="M6.3 6.3a8 8 0 1 0 11.4 0"/>' },
  { name: 'zap', category: 'interface', tags: ['bolt', 'fast', 'energy'], path: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>' },
  { name: 'sparkle', category: 'interface', tags: ['magic', 'ai', 'new'], path: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>' },
  { name: 'clock', category: 'interface', tags: ['time', 'hour', 'history'], path: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>' },
  { name: 'calendar', category: 'interface', tags: ['date', 'schedule', 'agenda'], path: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>' },
  { name: 'layers', category: 'interface', tags: ['stack', 'levels'], path: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>' },
  { name: 'hash', category: 'interface', tags: ['number', 'tag', 'channel'], path: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>' },

  // Segurança
  { name: 'lock', category: 'security', tags: ['private', 'closed', 'password'], path: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>' },
  { name: 'unlock', category: 'security', tags: ['open', 'access'], path: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.8-1.2"/>' },
  { name: 'key', category: 'security', tags: ['access', 'api', 'login'], path: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M14 9l2 2"/>' },
  { name: 'shield', category: 'security', tags: ['protect', 'security', 'privacy'], path: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/>' },
  { name: 'shield-check', category: 'security', tags: ['verified', 'secure', 'protected'], path: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/>' },

  // Arquivos e conteúdo
  { name: 'file', category: 'files', tags: ['document', 'page'], path: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5"/>' },
  { name: 'file-text', category: 'files', tags: ['document', 'report', 'text'], path: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>' },
  { name: 'folder', category: 'files', tags: ['directory', 'project'], path: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/>' },
  { name: 'book', category: 'files', tags: ['docs', 'guide', 'library'], path: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Z"/><path d="M4 19a2 2 0 0 1 2-2h13"/>' },
  { name: 'clipboard', category: 'files', tags: ['copy', 'list', 'paste'], path: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 12h6M9 16h4"/>' },
  { name: 'paperclip', category: 'files', tags: ['attach', 'attachment'], path: '<path d="m20 11-8.5 8.5a5 5 0 0 1-7-7L13 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/>' },
  { name: 'save', category: 'files', tags: ['disk', 'store'], path: '<path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M8 3v5h7V3M7 21v-7h10v7"/>' },
  { name: 'printer', category: 'files', tags: ['print'], path: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>' },
  { name: 'code', category: 'files', tags: ['developer', 'html', 'source'], path: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/>' },
  { name: 'terminal', category: 'files', tags: ['console', 'shell', 'command'], path: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3M13 15h4"/>' },
  { name: 'download', category: 'files', tags: ['save', 'export'], path: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>' },
  { name: 'upload', category: 'files', tags: ['import', 'send'], path: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>' },
  { name: 'copy', category: 'files', tags: ['duplicate', 'clipboard'], path: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>' },
  { name: 'trash', category: 'files', tags: ['delete', 'remove', 'bin'], path: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>' },
  { name: 'edit', category: 'files', tags: ['pencil', 'modify', 'write'], path: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/>' },
  { name: 'cloud', category: 'files', tags: ['storage', 'sync', 'backup'], path: '<path d="M7 18a5 5 0 0 1-.6-9.96A6.5 6.5 0 0 1 19 9.5 4 4 0 0 1 18 18H7Z"/>' },
  { name: 'share', category: 'files', tags: ['send', 'social', 'distribute'], path: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>' },
  { name: 'link', category: 'files', tags: ['url', 'chain', 'anchor'], path: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>' },

  // Comunicação
  { name: 'mail', category: 'communication', tags: ['email', 'envelope', 'message'], path: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>' },
  { name: 'message-square', category: 'communication', tags: ['chat', 'comment', 'conversation'], path: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"/>' },
  { name: 'phone', category: 'communication', tags: ['call', 'telephone'], path: '<path d="M5 4h3.5l1.5 4.5-2.2 1.5a11 11 0 0 0 6.2 6.2L15 14.5l4.5 1.5V19.5a1.5 1.5 0 0 1-1.5 1.5A16.5 16.5 0 0 1 3.5 5.5 1.5 1.5 0 0 1 5 4Z"/>' },
  { name: 'send', category: 'communication', tags: ['submit', 'paper plane'], path: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4 18-7Z"/>' },
  { name: 'at-sign', category: 'communication', tags: ['mention', 'handle', 'email'], path: '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>' },
  { name: 'megaphone', category: 'communication', tags: ['announce', 'marketing', 'broadcast'], path: '<path d="M3 10v4a1 1 0 0 0 1 1h3l6 4V5L7 9H4a1 1 0 0 0-1 1Z"/><path d="M17 8.5a5 5 0 0 1 0 7"/>' },
  { name: 'bell', category: 'communication', tags: ['notification', 'alert', 'alarm'], path: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>' },
  { name: 'inbox', category: 'communication', tags: ['mail', 'messages', 'tray'], path: '<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5.5 5h13L21 13v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6l2.5-8Z"/>' },
  { name: 'video', category: 'communication', tags: ['call', 'meeting', 'camera'], path: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-3v10l-6-3"/>' },

  // Comércio
  { name: 'shopping-cart', category: 'commerce', tags: ['cart', 'buy', 'store'], path: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2.5 3.5h2.5l2.6 11.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20.5 7H6"/>' },
  { name: 'shopping-bag', category: 'commerce', tags: ['bag', 'buy', 'store'], path: '<path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>' },
  { name: 'credit-card', category: 'commerce', tags: ['payment', 'card', 'billing'], path: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/>' },
  { name: 'wallet', category: 'commerce', tags: ['money', 'purse', 'balance'], path: '<path d="M4 7a2 2 0 0 1 2-2h12v4"/><path d="M4 7v11a2 2 0 0 0 2 2h14V9H6a2 2 0 0 1-2-2Z"/><path d="M16 14.5h.01"/>' },
  { name: 'gift', category: 'commerce', tags: ['present', 'reward', 'offer'], path: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8c-1.5-3.5-5-4-5-1.5S10 8 12 8Zm0 0c1.5-3.5 5-4 5-1.5S14 8 12 8Z"/>' },
  { name: 'package', category: 'commerce', tags: ['box', 'parcel', 'shipping', 'product'], path: '<path d="M21 8 12 3 3 8v8l9 5 9-5V8Z"/><path d="m3 8 9 5 9-5M12 13v8"/>' },
  { name: 'receipt', category: 'commerce', tags: ['invoice', 'bill', 'nota'], path: '<path d="M5 3v18l2.5-1.5L10 21l2-1.5L14 21l2.5-1.5L19 21V3l-2.5 1.5L14 3l-2 1.5L10 3 7.5 4.5 5 3Z"/><path d="M9 9h6M9 13h6"/>' },
  { name: 'percent', category: 'commerce', tags: ['discount', 'sale', 'rate'], path: '<path d="M19 5 5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>' },
  { name: 'dollar-sign', category: 'commerce', tags: ['money', 'price', 'currency', 'cash'], path: '<path d="M12 2v20M17 6.5C16 5 14.3 4.5 12 4.5c-3 0-5 1.4-5 3.8 0 5.2 10 2.6 10 7.9 0 2.4-2.1 3.8-5 3.8-2.6 0-4.4-1-5.4-2.5"/>' },

  // Dados e gráficos
  { name: 'chart-bar', category: 'data', tags: ['bars', 'graph', 'statistics'], path: '<path d="M5 20V11M12 20V4M19 20v-6"/>' },
  { name: 'chart-line', category: 'data', tags: ['graph', 'trend', 'line'], path: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>' },
  { name: 'chart-pie', category: 'data', tags: ['pie', 'share', 'distribution'], path: '<path d="M21 12A9 9 0 1 1 12 3v9h9Z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15V3.5Z"/>' },
  { name: 'activity', category: 'data', tags: ['pulse', 'health', 'monitor'], path: '<path d="M3 12h4l3-8 4 16 3-8h4"/>' },
  { name: 'table', category: 'data', tags: ['grid', 'spreadsheet', 'rows'], path: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16"/>' },
  { name: 'trending-up', category: 'data', tags: ['growth', 'increase', 'up'], path: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>' },
  { name: 'trending-down', category: 'data', tags: ['decline', 'decrease', 'down'], path: '<path d="M3 7l6 6 4-4 8 8"/><path d="M15 17h6v-6"/>' },
  { name: 'target', category: 'data', tags: ['goal', 'aim', 'objective'], path: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>' },
  { name: 'database', category: 'data', tags: ['storage', 'db', 'data'], path: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>' },

  // Dispositivos
  { name: 'monitor', category: 'devices', tags: ['desktop', 'screen', 'display'], path: '<rect x="2.5" y="3.5" width="19" height="13" rx="2"/><path d="M8 21h8M12 16.5V21"/>' },
  { name: 'laptop', category: 'devices', tags: ['notebook', 'computer'], path: '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M2.5 19h19"/>' },
  { name: 'smartphone', category: 'devices', tags: ['mobile', 'cell', 'phone'], path: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.5h2"/>' },
  { name: 'tablet', category: 'devices', tags: ['ipad', 'mobile'], path: '<rect x="4" y="2.5" width="16" height="19" rx="2.5"/><path d="M11 18.5h2"/>' },
  { name: 'server', category: 'devices', tags: ['hosting', 'backend', 'machine'], path: '<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.01M7 17.5h.01"/>' },
  { name: 'cpu', category: 'devices', tags: ['processor', 'chip', 'hardware'], path: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 2.5v3.5M15 2.5v3.5M9 18v3.5M15 18v3.5M2.5 9h3.5M2.5 15h3.5M18 9h3.5M18 15h3.5"/>' },
  { name: 'wifi', category: 'devices', tags: ['wireless', 'network', 'signal'], path: '<path d="M2 9a14 14 0 0 1 20 0M5 12.5a9.5 9.5 0 0 1 14 0M8.5 16a4.5 4.5 0 0 1 7 0"/><path d="M12 19.5h.01"/>' },
  { name: 'battery', category: 'devices', tags: ['power', 'charge', 'energy'], path: '<rect x="2.5" y="7" width="17" height="10" rx="2"/><path d="M22 10.5v3M6 10.5v3"/>' },

  // Mídia
  { name: 'play', category: 'media', tags: ['start', 'video', 'audio'], path: '<path d="M7 4.5v15l12.5-7.5L7 4.5Z"/>' },
  { name: 'pause', category: 'media', tags: ['stop', 'video', 'audio'], path: '<path d="M8 5v14M16 5v14"/>' },
  { name: 'skip-back', category: 'media', tags: ['previous', 'rewind', 'track'], path: '<path d="M19 5v14L8.5 12 19 5Z"/><path d="M5 5v14"/>' },
  { name: 'skip-forward', category: 'media', tags: ['next', 'track'], path: '<path d="M5 5v14l10.5-7L5 5Z"/><path d="M19 5v14"/>' },
  { name: 'volume', category: 'media', tags: ['sound', 'speaker', 'audio'], path: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5Z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>' },
  { name: 'music', category: 'media', tags: ['song', 'audio', 'note'], path: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>' },
  { name: 'camera', category: 'media', tags: ['photo', 'picture', 'capture'], path: '<path d="M3 8a2 2 0 0 1 2-2h2.5L9 4h6l1.5 2H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8Z"/><circle cx="12" cy="13" r="3.5"/>' },
  { name: 'film', category: 'media', tags: ['movie', 'video', 'cinema'], path: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>' },
  { name: 'headphones', category: 'media', tags: ['audio', 'music', 'listen'], path: '<path d="M3 15v-3a9 9 0 0 1 18 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>' },
  { name: 'image', category: 'media', tags: ['picture', 'photo', 'gallery'], path: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>' },

  // Pessoas
  { name: 'user', category: 'people', tags: ['person', 'profile', 'account'], path: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.2-6 8-6s7 2 8 6"/>' },
  { name: 'users', category: 'people', tags: ['team', 'group', 'people', 'customers'], path: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c1.9.7 3.1 2.6 3.5 5.5"/>' },
  { name: 'user-plus', category: 'people', tags: ['add user', 'invite', 'new'], path: '<circle cx="9" cy="8" r="4"/><path d="M2 21c.8-3.6 3.6-6 7-6s6.2 2.4 7 6M19 8v6M16 11h6"/>' },
  { name: 'user-check', category: 'people', tags: ['verified', 'approved'], path: '<circle cx="9" cy="8" r="4"/><path d="M2 21c.8-3.6 3.6-6 7-6s6.2 2.4 7 6M16 11l2 2 4-4"/>' },
  { name: 'user-x', category: 'people', tags: ['remove user', 'block', 'delete'], path: '<circle cx="9" cy="8" r="4"/><path d="M2 21c.8-3.6 3.6-6 7-6s6.2 2.4 7 6M16 9l5 5M21 9l-5 5"/>' },
  { name: 'smile', category: 'people', tags: ['happy', 'face', 'feedback'], path: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>' },

  // Estado
  { name: 'check-circle', category: 'status', tags: ['success', 'done', 'complete'], path: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>' },
  { name: 'x-circle', category: 'status', tags: ['error', 'fail', 'cancel'], path: '<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6M15 9l-6 6"/>' },
  { name: 'alert-triangle', category: 'status', tags: ['warning', 'attention', 'caution'], path: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/>' },
  { name: 'info', category: 'status', tags: ['information', 'note', 'hint'], path: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>' },
  { name: 'help-circle', category: 'status', tags: ['question', 'support', 'faq'], path: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 1-1 1.7v.5M12 17h.01"/>' },
  { name: 'loader', category: 'status', tags: ['spinner', 'loading', 'wait'], path: '<path d="M21 12a9 9 0 1 1-6.2-8.55"/>' },
  { name: 'circle', category: 'status', tags: ['dot', 'status', 'radio'], path: '<circle cx="12" cy="12" r="8"/>' },
  { name: 'flag', category: 'status', tags: ['report', 'milestone', 'country'], path: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>' },

  // Lugares
  { name: 'map-pin', category: 'places', tags: ['location', 'address', 'place'], path: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>' },
  { name: 'map', category: 'places', tags: ['route', 'directions', 'atlas'], path: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z"/><path d="M9 4v14M15 6v14"/>' },
  { name: 'navigation', category: 'places', tags: ['direction', 'arrow', 'compass'], path: '<path d="M12 2.5 19.5 21 12 17l-7.5 4L12 2.5Z"/>' },
  { name: 'globe', category: 'places', tags: ['world', 'web', 'international'], path: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9Z"/>' },
  { name: 'building', category: 'places', tags: ['office', 'company', 'store'], path: '<rect x="4" y="3" width="11" height="18" rx="1.5"/><path d="M15 9h4a1 1 0 0 1 1 1v10h-5M8 7h3M8 11h3M8 15h3M4 21h16"/>' },
  { name: 'compass', category: 'places', tags: ['explore', 'direction', 'navigate'], path: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/>' },

  // Ferramentas
  { name: 'wrench', category: 'tools', tags: ['settings', 'repair', 'tool'], path: '<path d="M14.5 5.5a4.5 4.5 0 0 0 4 6.3L10 20.3 3.7 14l8.5-8.5a4.5 4.5 0 0 0 2.3 0Z"/>' },
  { name: 'layout', category: 'tools', tags: ['panels', 'sidebar', 'template'], path: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/>' },
  { name: 'toggle', category: 'tools', tags: ['switch', 'on off', 'option'], path: '<rect x="2" y="7" width="20" height="10" rx="5"/><circle cx="16" cy="12" r="3"/>' },
  { name: 'briefcase', category: 'tools', tags: ['work', 'job', 'business'], path: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>' },

  // Natureza e clima
  { name: 'sun', category: 'nature', tags: ['light', 'day', 'weather', 'theme'], path: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>' },
  { name: 'moon', category: 'nature', tags: ['dark', 'night', 'theme'], path: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z"/>' },
  { name: 'cloud-rain', category: 'nature', tags: ['weather', 'rain', 'forecast'], path: '<path d="M7 15a4.5 4.5 0 0 1-.5-9 6 6 0 0 1 11.5 1.5A3.5 3.5 0 0 1 17.5 15H7Z"/><path d="M8 18l-1 2M12 18l-1 2M16 18l-1 2"/>' },
  { name: 'droplet', category: 'nature', tags: ['water', 'liquid', 'drop'], path: '<path d="M12 3s6 6.2 6 10.5a6 6 0 0 1-12 0C6 9.2 12 3 12 3Z"/>' },
  { name: 'leaf', category: 'nature', tags: ['eco', 'plant', 'sustainable', 'natural'], path: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10Z"/><path d="M2 22 13 11"/>' },
  { name: 'flame', category: 'nature', tags: ['fire', 'hot', 'trending', 'streak'], path: '<path d="M12 22a6 6 0 0 0 6-6c0-4-3-6-4-10-2 2-2 4-2 4S9 8 8.5 6C7 8 6 10 6 16a6 6 0 0 0 6 6Z"/>' },
];
