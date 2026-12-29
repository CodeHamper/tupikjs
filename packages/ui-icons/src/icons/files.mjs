// @ts-check
/** Arquivos e conteúdo. */

/** @type {readonly import('../icons.mjs').IconDef[]} */
export const filesIcons = [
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
  { name: 'file-plus', category: 'files', tags: ['add', 'new', 'document'], path: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5M12 11v6M9 14h6"/>' },
  { name: 'file-minus', category: 'files', tags: ['remove', 'delete', 'document'], path: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5M9 14h6"/>' },
  { name: 'folder-open', category: 'files', tags: ['directory', 'open', 'browse'], path: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v2H3V7Z"/><path d="M3 9h18l-2.5 10h-13L3 9Z"/>' },
  { name: 'folder-plus', category: 'files', tags: ['add', 'new', 'directory'], path: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/><path d="M12 11v6M9 14h6"/>' },
  { name: 'archive', category: 'files', tags: ['box', 'store', 'backup'], path: '<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M10 13h4"/>' },
  { name: 'notebook', category: 'files', tags: ['notes', 'journal', 'write'], path: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 3v18M2 7h3M2 12h3M2 17h3"/>' },
  { name: 'pen-signature', category: 'files', tags: ['sign', 'contract', 'write'], path: '<path d="M4 19c2.5 0 3.5-2 5.5-2s2 2 4.5 2 3-1.5 6-1.5"/><path d="m13 14 5-5 3 3-5 5-4 1 1-4Z"/>' },
  { name: 'file-signature', category: 'files', tags: ['document', 'contract', 'sign'], path: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5"/><path d="M8 17c1.2 0 1.5-1.5 2.5-1.5s1 1.5 2 1.5 1.5-1 2.5-1 1 1 2 1"/>' },
];
