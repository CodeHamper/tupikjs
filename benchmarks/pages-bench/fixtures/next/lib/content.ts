import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import matter from 'gray-matter';
import { marked } from 'marked';

// Next has no content collection of its own: the Markdown files are read from disk, with gray-matter for the
// frontmatter and marked for the body.
const CONTENT = join(process.cwd(), 'content');

export interface Entry<TData> {
  readonly slug: string;
  readonly data: TData;
  readonly html: string;
}

export interface PostData {
  readonly title: string;
  readonly date: string;
  readonly excerpt: string;
}

export interface PageData {
  readonly title: string;
  readonly excerpt: string;
}

function text(file: string, data: Record<string, unknown>, field: string): string {
  const value = data[field];
  if (typeof value !== 'string') throw new Error(`${file}: frontmatter field "${field}" must be a string`);
  return value;
}

function read(folder: string, slug: string): { file: string; data: Record<string, unknown>; html: string } {
  const file = join(CONTENT, folder, `${slug}.md`);
  const parsed = matter(readFileSync(file, 'utf8'));
  return { file, data: parsed.data, html: marked.parse(parsed.content, { async: false }) };
}

export function getPost(slug: string): Entry<PostData> {
  const { file, data, html } = read('posts', slug);
  return { slug, data: { title: text(file, data, 'title'), date: text(file, data, 'date'), excerpt: text(file, data, 'excerpt') }, html };
}

/** The 50 generated posts, in slug order. */
export function getPosts(): Entry<PostData>[] {
  return readdirSync(join(CONTENT, 'posts'))
    .filter((name) => name.endsWith('.md'))
    .map((name) => name.slice(0, -'.md'.length))
    .sort((a, b) => a.localeCompare(b))
    .map(getPost);
}

/** `home` or `sobre`. */
export function getPage(slug: string): Entry<PageData> {
  const { file, data, html } = read('pages', slug);
  return { slug, data: { title: text(file, data, 'title'), excerpt: text(file, data, 'excerpt') }, html };
}
