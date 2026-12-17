import type { Localized } from '@site-data/i18n';
import { T } from './T.js';

interface FooterLink {
  readonly href: string;
  readonly label: Localized;
}

export const LEARN_LINKS: readonly FooterLink[] = [
  { href: '/examples/', label: { en: 'Examples', pt: 'Exemplos' } },
  { href: '/ui/docs/getting-started/', label: { en: 'Getting started', pt: 'Começar' } },
  { href: '/ui/docs/concepts/', label: { en: 'Concepts', pt: 'Conceitos' } },
  { href: '/ui/docs/design-patterns/', label: { en: 'Design patterns', pt: 'Padrões de design' } },
  { href: '/ui/docs/ai-agents/', label: { en: 'For AI agents', pt: 'Para agentes de IA' } },
];

export const AGENT_LINKS: readonly FooterLink[] = [
  { href: '/ui/llms.txt', label: { en: 'llms.txt', pt: 'llms.txt' } },
  { href: '/ui/llms-full.txt', label: { en: 'llms-full.txt', pt: 'llms-full.txt' } },
  { href: '/ui/AGENTS.md', label: { en: 'AGENTS.md', pt: 'AGENTS.md' } },
  { href: '/ui/assets/classes.txt', label: { en: 'All valid classes', pt: 'Todas as classes válidas' } },
];

/** Site sections outside the guides: the pages a visitor looks for after the product pages. */
export const PROJECT_LINKS: readonly FooterLink[] = [
  { href: '/examples/', label: { en: 'Examples and templates', pt: 'Exemplos e templates' } },
  { href: '/docs/migration/', label: { en: 'Migration guide', pt: 'Guia de migração' } },
  { href: '/benchmarks/', label: { en: 'Benchmarks', pt: 'Benchmarks' } },
  { href: '/metrics/', label: { en: 'Metrics', pt: 'Métricas' } },
  { href: '/llms.txt', label: { en: 'llms.txt', pt: 'llms.txt' } },
];

/** A list of internal links with bilingual labels. */
export function LinkList({ links }: { readonly links: readonly FooterLink[] }) {
  return (
    <ul>
      {links.map((link) => (
        <li key={link.href}>
          <a href={link.href}>
            <T en={link.label.en} pt={link.label.pt} />
          </a>
        </li>
      ))}
    </ul>
  );
}
