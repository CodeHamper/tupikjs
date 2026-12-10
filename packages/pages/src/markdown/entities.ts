/** Named character references most documents use; an unknown name stays as written, as in CommonMark. */
const NAMED: Readonly<Record<string, string>> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', copy: '©', reg: '®', trade: '™',
  hellip: '…', mdash: '—', ndash: '–', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»',
  bull: '•', middot: '·', deg: '°', plusmn: '±', times: '×', divide: '÷', frac12: '½', frac14: '¼', frac34: '¾',
  para: '¶', sect: '§', euro: '€', pound: '£', yen: '¥', cent: '¢', larr: '←', rarr: '→', uarr: '↑', darr: '↓',
  harr: '↔', rArr: '⇒', lArr: '⇐', ne: '≠', le: '≤', ge: '≥', infin: '∞', check: '✓', hearts: '♥', star: '☆',
  shy: '­', ensp: ' ', emsp: ' ', thinsp: ' ', zwj: '‍', zwnj: '‌',
  iexcl: '¡', iquest: '¿', ordf: 'ª', ordm: 'º', sup1: '¹', sup2: '²', sup3: '³', micro: 'µ',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú',
  agrave: 'à', egrave: 'è', Agrave: 'À', Egrave: 'È', acirc: 'â', ecirc: 'ê', ocirc: 'ô', Acirc: 'Â', Ecirc: 'Ê', Ocirc: 'Ô',
  atilde: 'ã', otilde: 'õ', ntilde: 'ñ', Atilde: 'Ã', Otilde: 'Õ', Ntilde: 'Ñ', ccedil: 'ç', Ccedil: 'Ç',
  auml: 'ä', euml: 'ë', iuml: 'ï', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß',
};

export const ENTITY = /&(?:#[xX]([0-9a-fA-F]{1,6})|#([0-9]{1,7})|([a-zA-Z][a-zA-Z0-9]{1,31}));/g;

/**
 * The character an entity stands for, or `undefined` to keep the text as written. Code points that are not
 * characters, and the private-use block the renderer reserves, become U+FFFD.
 */
export function decodeEntity(hex: string | undefined, decimal: string | undefined, name: string | undefined): string | undefined {
  if (name !== undefined) return Object.hasOwn(NAMED, name) ? NAMED[name] : undefined;
  const code = hex !== undefined ? Number.parseInt(hex, 16) : Number(decimal);
  const invalid = code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff) || (code >= 0xe000 && code <= 0xe0ff);
  return invalid ? '�' : String.fromCodePoint(code);
}

const PUNCTUATION = /^[!-/:-@[-`{-~]$/;

/** Entities as the characters they stand for; punctuation rides escaped, so `&#42;` is never emphasis. */
export function entities(value: string): string {
  return value.replace(ENTITY, (match, hex: string | undefined, decimal: string | undefined, name: string | undefined) => {
    const char = decodeEntity(hex, decimal, name);
    if (char === undefined) return match;
    return PUNCTUATION.test(char) ? String.fromCharCode(0xe000 + char.charCodeAt(0)) : char;
  });
}
