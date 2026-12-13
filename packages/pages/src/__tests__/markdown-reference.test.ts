import { micromark } from 'micromark';
import { gfm, gfmHtml } from 'micromark-extension-gfm';
import { describe, expect, it } from 'vitest';
import { renderMarkdown } from '../content.js';

// Differential test: each document below goes through the Tupik renderer and through micromark (the CommonMark + GFM
// reference behind remark). The HTML is compared after removing what differs on purpose (entity style, self-closing
// slashes, whitespace between tags, the newline CommonMark keeps at the end of a code block, the lazy image and task item
// attributes Tupik adds). Tupik keeps `1.` and `1)` in one list (CommonMark splits them), so no document mixes them.

const ENTITIES: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"' };

function normalize(html: string): string {
  return html
    .replace(/&#(\d+);/g, (_m, code: string) => String.fromCharCode(Number(code)))
    .replace(/&(amp|lt|gt|quot);/g, (_m, name: string) => ENTITIES[name] as string)
    .replace(/ loading="lazy" decoding="async"/g, '')
    .replace(/ class="task-list-item"/g, '')
    .replace(/=""/g, '')
    .replace(/\s*\/>/g, '>')
    .replace(/>\s+</g, '><')
    .replace(/\s+<\/code>/g, '</code>')
    .replace(/\s+/g, ' ')
    .trim();
}

const reference = (source: string): string => normalize(micromark(source, { extensions: [gfm()], htmlExtensions: [gfmHtml()] }));

const DOCUMENTS: Readonly<Record<string, string>> = {
  headings: '# One\n\n## Two ##\n\n###### Six',
  paragraphs: 'First line\nsecond line\n\nNew paragraph',
  emphasis: 'Some **bold**, *em*, __strong__, _under_ and ~~gone~~ text.',
  'code spans': 'Use `a < b` and ``a`b`` here.',
  links: '[Tupik](https://tupik.org "Home") and [rel](./a) and [hash](#top) and [mail](mailto:a@b.co).',
  images: '![A cat](/cat.png "A title") and ![x](https://a.dev/x.png)',
  'angle autolinks': 'See <https://tupik.org/docs> now.',
  'bare URLs': 'Visit https://tupik.org/pages for more.',
  'reference links': 'See [the guide][docs], [Docs][] and [docs].\n\n[docs]: https://tupik.org/docs "Docs"',
  'setext headings': 'Title\n=====\n\nSection\n-------\n\ntext',
  'indented code': 'Run:\n\n    cargo run\n\n    cargo test\n\ndone',
  'entities': 'A &copy; B &amp; C &#169; D &#x2014; E &bogus; F &#42;not em&#42;.',
  'emphasis across a line break': '**bold starts here\nand ends here** then *em starts\nand ends* and ~~gone\ntoo~~.',
  'link inside strong': '**see [the docs](https://tupik.org/docs) here** and *an [em](./a) link*.',
  'strong inside a link': '[**bold** text](https://tupik.org) and [*em*](./a).',
  'unpaired asterisks': 'Price 2 * 3 on one line\nand 4 * 5 on the next, a* footnote mark\nand another* one.',
  'strong inside emphasis': '***both*** and ___both___ and *a **b** c*.',
  'parentheses in a link': 'See [Rust](https://en.wikipedia.org/wiki/Rust_(programming_language)) and ![logo](/img/a_(1).png).',
  escapes: '\\*not em\\* and \\[not a link\\](x) and a\\_b',
  'hard breaks': 'one  \ntwo\\\nthree',
  'thematic breaks': 'before\n\n---\n\nafter\n\n***',
  blockquote: '> quoted\n> text\n>\n> > nested',
  'tight list': '- one\n- two\n- three',
  'nested list': '- one\n  - one.a\n  - one.b\n    - deep\n- two',
  'ordered list': '3. three\n4. four',
  'ordered with parens': '1) a\n2) b',
  'loose list': '- one\n\n- two\n\n  second paragraph',
  'list with code': '- step\n\n  ```bash\n  npm i\n  ```\n- next',
  'task list': '- [ ] todo\n- [x] done\n- plain',
  'fenced code': '```rust\nfn main() {\n    println!("<hi>");\n}\n```\n\n~~~\nplain ~~~ text\n~~~',
  'longer fence': '````md\n```js\ninner\n```\n````',
  table: '| Name | Price |\n| :--- | ---: |\n| **A** | `10` |\n| B | 20 |',
};

describe('Markdown matches the CommonMark + GFM reference', () => {
  for (const [name, source] of Object.entries(DOCUMENTS)) {
    it(name, () => {
      expect(normalize(renderMarkdown(source))).toBe(reference(source));
    });
  }
});
