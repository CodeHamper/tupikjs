import { dedent } from './ui-markdown';
import { SITE_URL } from '../data/site';
import { uiDocHref, uiDocMdHref, uiDocs, uiGroups, uiMeta, UI_VERSION, type UiDocPage } from '../data/ui';

type Lang = 'en' | 'pt-BR';
const key = (lang: Lang): 'en' | 'pt' => (lang === 'en' ? 'en' : 'pt');

/** Uma página da doc em Markdown, para agentes (o mesmo conteúdo do HTML, sem a casca do site). */
export function uiPageMarkdown(page: UiDocPage, lang: Lang): string {
  const k = key(lang);
  const lines: string[] = [`# ${page.title[k]}`, '', `> ${page.description[k]}`, '', `${lang === 'en' ? 'Source' : 'Fonte'}: ${SITE_URL}${uiDocHref(page.slug)}`, ''];
  for (const section of page.sections) {
    lines.push(`## ${section.title[k]}`, '');
    for (const block of section.blocks) {
      if (block.kind === 'md') lines.push(dedent(block.text[k]), '');
      else if (block.kind === 'code') lines.push(`\`\`\`${block.lang}`, dedent(block.code), '```', '');
      else if (block.kind === 'example') lines.push('```html', dedent(typeof block.html === 'string' ? block.html : block.html[k]), '```', '');
      else if (block.markdown) lines.push(dedent(block.markdown[k]), '');
    }
  }
  // Junta linhas em branco repetidas só fora dos blocos de código: dentro deles o espaço é do exemplo.
  const text = lines
    .join('\n')
    .split(/(```[\s\S]*?\n```)/)
    .map((part, i) => (i % 2 === 0 ? part.replace(/\n{3,}/g, '\n\n') : part))
    .join('');
  return `${text.trim()}\n`;
}

/** Índice no formato llms.txt (llmstxt.org), em inglês com links para as versões PT. */
export function uiLlmsTxt(): string {
  const lines = [
    '# Tupik UI',
    '',
    `> ${uiMeta.description.en}`,
    '',
    'Rules for agents building with Tupik UI:',
    '',
    '- Start from a block or template (Blocks) or a section pattern (Marketing, App) instead of a blank page.',
    `- Use only classes listed in ${SITE_URL}/ui/assets/classes.txt. Do not invent classes or write new CSS when a component already solves it.`,
    '- Prefer components (.btn, .card, .stat) and layout primitives (.container, .stack, .cluster, .grid-auto, .split) over piles of utilities.',
    '- Colors always through semantic tokens (text-muted, bg-surface, border-subtle). Never hex in HTML.',
    `- Read "Design patterns" and "For AI agents" before generating a full screen. Rules file: ${SITE_URL}/ui/AGENTS.md`,
    '',
  ];
  for (const group of uiGroups) {
    const pages = uiDocs.filter((doc) => doc.group === group.id);
    if (pages.length === 0) continue;
    lines.push(`## ${group.title.en}`, '');
    for (const doc of pages) {
      lines.push(`- [${doc.title.en}](${SITE_URL}${uiDocMdHref(doc.slug)}): ${doc.description.en} ([pt-BR](${SITE_URL}${uiDocMdHref(doc.slug, 'pt-BR')}))`);
    }
    lines.push('');
  }
  lines.push(
    '## Files',
    '',
    `- [Every page in one file](${SITE_URL}/ui/llms-full.txt)`,
    `- [Rules for agents (AGENTS.md)](${SITE_URL}/ui/AGENTS.md)`,
    `- [Visual component catalog](${SITE_URL}/ui/components/): every component rendered live, grouped by category, with links to its page`,
    `- [Manifest (JSON)](${SITE_URL}/ui/manifest.json): tokens, components with their classes, states, attributes, accessibility and usage rules`,
    `- [All valid classes](${SITE_URL}/ui/assets/classes.txt)`,
    `- [Tupik UI for React Native](${SITE_URL}/docs/ui-native.md): the guide of @tupik/ui-native, a separate package with components instead of classes`,
    `- [CSS](${SITE_URL}/ui/assets/ui.css) and [optional JS](${SITE_URL}/ui/assets/ui.js)`,
    '',
  );
  return lines.join('\n');
}

/** Todas as páginas em inglês num arquivo só. */
export function uiLlmsFull(): string {
  return `# Tupik UI ${UI_VERSION}: full documentation\n\n${uiMeta.description.en}\n\n---\n\n${uiDocs.map((doc) => uiPageMarkdown(doc, 'en')).join('\n---\n\n')}`;
}
