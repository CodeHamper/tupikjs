// Deterministic corpus for the pages build benchmark: the same 50 posts, `home` and `sobre` pages and stylesheet are
// written into the three fixtures. No randomness and no clock: running it twice writes the same bytes.
//
//   node benchmarks/pages-bench/corpus/gerar.mjs          write the files
//   node benchmarks/pages-bench/corpus/gerar.mjs --check  fail when a committed file differs from the generator
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const FIXTURES = join(HERE, '..', 'fixtures');

export const POST_COUNT = 50;

/** Where each fixture keeps the corpus. The files are the same; only the folder follows the framework's habit. */
export const TARGETS = {
  tupik: { content: 'src/content', css: 'src/site.css' },
  astro: { content: 'src/content', css: 'src/styles/site.css' },
  next: { content: 'content', css: 'app/site.css' },
};

// The text avoids quotes, apostrophes, dashes and ellipses on purpose: typographic substitution differs between
// Markdown renderers, and the benchmark compares builds, not punctuation.
const TOPICS = [
  'routing tables', 'static assets', 'cache headers', 'build pipelines', 'content collections',
  'image formats', 'font loading', 'form handling', 'link checking', 'release notes',
];
const ANGLES = ['a field guide to', 'notes on', 'lessons from', 'a second look at', 'measuring'];
const OPENERS = [
  'Most teams meet {topic} for the first time when something is already slow.',
  'A small site is the best place to learn about {topic}.',
  'There is a short list of decisions about {topic} that are hard to change later.',
  'The documentation on {topic} tends to describe the happy path and stop there.',
  'People rarely budget time for {topic}, and the schedule shows it.',
  'Every project that grows past a few pages has to make up its mind about {topic}.',
  'It is easy to treat {topic} as a detail until the first production incident.',
];
const MIDDLES = [
  'The first measurement is usually a surprise, because the cost sits in a step nobody was watching.',
  'A plain list of what runs, in order, is worth more than any diagram drawn from memory.',
  'Defaults carry most of the weight, so it pays to read them once and write down which ones matter.',
  'Two runs on the same machine disagree by a few percent, and that noise has to be part of the report.',
  'The simplest version that works is a useful baseline, even when it will not be the final design.',
  'What looks like one task is often three, and only one of them scales with the number of pages.',
  'A change that helps a large site can cost a small one, so the size of the input belongs in every claim.',
  'Reading the output folder file by file takes ten minutes and answers most of the open questions.',
  'Numbers without the version they came from age badly and are hard to argue with later.',
  'The work that repeats on every page is where a small saving turns into a visible one.',
  'An error that names the file and the field saves more time than a faster build ever will.',
];
const CLOSERS = [
  'Write the result down with the date, the versions and the command that produced it.',
  'Keep the example small enough that a reader can run it before finishing the page.',
  'When the numbers move, look for what changed in the input before blaming the tool.',
  'Repeat the measurement after every upgrade, since the answer is allowed to change.',
  'Leave the experiment in the repository so the next person starts from evidence.',
  'Treat the conclusion as provisional until someone else reproduces it on another machine.',
];

const pick = (list, n) => list[n % list.length];
const pad = (n) => String(n).padStart(2, '0');

function post(index) {
  const topic = pick(TOPICS, index - 1);
  const angle = pick(ANGLES, Math.floor((index - 1) / TOPICS.length));
  const title = `${angle[0].toUpperCase()}${angle.slice(1)} ${topic}`;
  const date = `2026-${pad(((index - 1) % 12) + 1)}-${pad(((index * 7) % 28) + 1)}`;
  const excerpt = `Post ${index} of ${POST_COUNT}: ${angle} ${topic}, with one measurement and one recommendation.`;
  const paragraphs = [0, 1, 2, 3].map((p) => {
    const first = (index * 2 + p * 5) % MIDDLES.length;
    const second = (index * 3 + p * 7 + 1) % MIDDLES.length;
    return [
      pick(OPENERS, index + p * 3).replace('{topic}', topic),
      MIDDLES[first],
      // never the same sentence twice in one paragraph
      pick(MIDDLES, second === first ? second + 1 : second),
      pick(CLOSERS, index + p),
      `This is paragraph ${p + 1} of post ${index}.`,
    ].join(' ');
  });
  return { slug: `post-${pad(index)}`, title, date, excerpt, paragraphs };
}

function markdown({ title, date, excerpt, paragraphs }) {
  const head = [`title: "${title}"`];
  if (date !== undefined) head.push(`date: "${date}"`);
  head.push(`excerpt: "${excerpt}"`);
  return `---\n${head.join('\n')}\n---\n\n${paragraphs.join('\n\n')}\n`;
}

/** Every corpus file as `[path relative to the content folder, text]`. */
export function corpus() {
  const files = [];
  for (let index = 1; index <= POST_COUNT; index += 1) {
    const entry = post(index);
    files.push([`posts/${entry.slug}.md`, markdown(entry)]);
  }
  files.push([
    'pages/home.md',
    markdown({
      title: 'Pages Bench',
      excerpt: 'Fifty generated posts, one home page and one about page, built by three frameworks.',
      paragraphs: [
        'This site exists to be built. It has fifty posts generated from a fixed list of sentences, a home page that lists them and an about page.',
        'The same Markdown files are committed in every fixture, so each framework reads the same input and writes the same pages.',
      ],
    }),
  ]);
  files.push([
    'pages/sobre.md',
    markdown({
      title: 'About this site',
      excerpt: 'What the benchmark fixture contains and why it is this small.',
      paragraphs: [
        'The fixture is a blog reduced to what a static build has to do: read Markdown with frontmatter, render a list page, render one page per post and write the files.',
        'It has no images, no client side components and no data fetching. Those are worth measuring, but each one needs its own fixture to be compared fairly.',
        'The text is generated by a script with no randomness, so the corpus can be audited and regenerated byte for byte.',
      ],
    }),
  ]);
  return files;
}

function expected() {
  const css = readFileSync(join(HERE, 'site.css'), 'utf8');
  const out = new Map();
  for (const [fixture, target] of Object.entries(TARGETS)) {
    for (const [file, text] of corpus()) out.set(join(FIXTURES, fixture, target.content, file), text);
    out.set(join(FIXTURES, fixture, target.css), css);
  }
  return out;
}

function main() {
  const check = process.argv.includes('--check');
  const files = expected();
  if (check) {
    const stale = [];
    for (const [file, text] of files) {
      let current = null;
      try {
        current = readFileSync(file, 'utf8');
      } catch {
        // a missing file is reported like a different one
      }
      if (current !== text) stale.push(file);
    }
    for (const [fixture, target] of Object.entries(TARGETS)) {
      for (const folder of ['posts', 'pages']) {
        const dir = join(FIXTURES, fixture, target.content, folder);
        let names = [];
        try {
          names = readdirSync(dir);
        } catch {
          // already reported above as missing files
        }
        for (const name of names) if (!files.has(join(dir, name))) stale.push(join(dir, name) + ' (not in the corpus)');
      }
    }
    if (stale.length > 0) {
      console.error(`corpus: ${stale.length} file(s) differ from the generator:\n  ${stale.join('\n  ')}`);
      process.exit(1);
    }
    console.log(`corpus: ${files.size} files match the generator`);
    return;
  }
  for (const [fixture, target] of Object.entries(TARGETS)) {
    for (const folder of ['posts', 'pages']) rmSync(join(FIXTURES, fixture, target.content, folder), { recursive: true, force: true });
  }
  for (const [file, text] of files) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
  console.log(`corpus: wrote ${files.size} files (${POST_COUNT} posts, 2 pages and the stylesheet in each of ${Object.keys(TARGETS).length} fixtures)`);
}

if (process.argv[1] !== undefined && fileURLToPath(import.meta.url) === process.argv[1]) main();
