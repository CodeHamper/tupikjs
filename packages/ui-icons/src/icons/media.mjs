// @ts-check
/** Mídia. */

/** @type {readonly import('../icons.mjs').IconDef[]} */
export const mediaIcons = [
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
  { name: 'mic-vocal', category: 'media', tags: ['studio', 'singing', 'voice'], path: '<circle cx="15" cy="9" r="5"/><path d="M11.5 5.5l7 7M11.4 12.6l-7.1 7.1a1.4 1.4 0 0 0 2 2l7.1-7.1"/>' },
  { name: 'radio-tower', category: 'media', tags: ['signal', 'broadcast', 'antenna'], path: '<path d="M9 21 12 4l3 17M9 21h6M10 15h4M10.5 10h3"/><path d="M16 6a6 6 0 0 1 0 6M18.5 3a9 9 0 0 1 0 12"/>' },
  { name: 'cast', category: 'media', tags: ['screen', 'stream', 'share'], path: '<path d="M21 16V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v2"/><path d="M3 12a8 8 0 0 1 8 8M3 16a4 4 0 0 1 4 4M3 20h.01"/>' },
  { name: 'airplay', category: 'media', tags: ['stream', 'screen', 'device'], path: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="m12 10 5 7H7l5-7Z"/>' },
  { name: 'subtitles', category: 'media', tags: ['captions', 'text', 'accessibility'], path: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M6 11h5M13 11h5M6 15h3M11 15h7"/>' },
  { name: 'aperture', category: 'media', tags: ['lens', 'camera', 'shutter'], path: '<circle cx="12" cy="12" r="9"/><path d="m14 8 5 9M10 8h10M7 12l5-9M10 16l-5-9M14 16H4M17 12l-5 9"/>' },
];
