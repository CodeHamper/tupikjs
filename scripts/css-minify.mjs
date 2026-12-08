// @ts-check
// Minificador de CSS dos pacotes de UI (@tupik/ui, ui-motion, ui-blocks e ui-charts), sem dependências.
// Os scripts de build de cada pacote importam daqui, para que os quatro gerem o .min.css do mesmo jeito.

// Passam intactos: texto entre aspas ("..." ou '...') e os comentários de licença (barra, asterisco, exclamação).
const KEEP = /("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|\/\*![\s\S]*?\*\/)/;

/**
 * Tira comentários (menos os de licença) e espaços. Não toca no que está entre aspas, como `content: "a: b"`.
 * @param {string} css
 * @returns {string}
 */
export function minify(css) {
  const noComments = css.replace(new RegExp(`${KEEP.source}|\\/\\*(?!!)[\\s\\S]*?\\*\\/`, 'g'), (m, str) => str ?? '');
  return noComments
    .split(KEEP)
    .map((part, i) =>
      i % 2 === 1
        ? part
        : part
            .replace(/\s+/g, ' ')
            .replace(/\s*([{};,>])\s*/g, '$1')
            .replace(/:\s+/g, ':')
            .replace(/;}/g, '}'),
    )
    .join('')
    .trim();
}
