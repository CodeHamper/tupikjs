import { l, type Localized } from './i18n';
import type { Benefit, Fact, Product } from './landing';
import { isUnreleased, versionOf } from './packages';
import { UI_VERSION } from './ui';
import { VERSION } from './site';

/** Home da família Tupik (/): os três produtos e o que eles têm em comum. Textos curtos, sem travessão. */

export const familyHero = {
  /** Aviso acima do título: a novidade mais recente da família. */
  pill: { badge: l('New', 'Novo'), label: l(`Tupik UI ${UI_VERSION} is on npm`, `Tupik UI ${UI_VERSION} está no npm`), href: '/ui/' },
  title: l('From the route to the pixel.', 'Da rota ao pixel.'),
  accent: l('Secure by default.', 'Seguro por padrão.'),
  lead: l(
    'Tupik is a TypeScript family for web apps: a framework where access and personal data rules live in the route, server pages that never leak a secret, and a CSS system that looks designed. Use one, or all three.',
    'Tupik é uma família TypeScript para apps web: um framework em que as regras de acesso e de dado pessoal moram na rota, páginas no servidor que nunca vazam um segredo e um sistema CSS que parece desenhado. Use um, ou os três.',
  ),
} as const;

/** Camada do diagrama do herói: de cima (o que a pessoa vê) para baixo (a rota). */
export interface Layer {
  id: Product['id'];
  name: string;
  code: string;
  guarantee: Localized;
}

export const layers: readonly Layer[] = [
  { id: 'ui', name: 'Tupik UI', code: '<button class="btn btn-primary">', guarantee: l('designed states, light and dark', 'estados desenhados, claro e escuro') },
  { id: 'pages', name: 'Tupik Pages', code: "definePage({ access, props, load })", guarantee: l('secret fields cut before the HTML', 'campos secret cortados antes do HTML') },
  { id: 'framework', name: 'Tupik framework', code: "get('/notes/:id', { access: { owner } })", guarantee: l('no route without an access rule', 'nenhuma rota sem regra de acesso') },
];

/** Selo de versão: `v1.2.3 no npm`, ou "prévia" antes da primeira publicação. */
const onNpm = (name: string): Localized =>
  isUnreleased(name) ? l('preview', 'prévia') : l(`v${versionOf(name)} on npm`, `v${versionOf(name)} no npm`);

export const products: readonly Product[] = [
  {
    id: 'framework',
    name: 'Tupik framework',
    icon: 'shield-check',
    status: l(`v${VERSION} on npm`, `v${VERSION} no npm`),
    tagline: l('APIs where the security rules are part of the route.', 'APIs em que as regras de segurança fazem parte da rota.'),
    points: [
      l('Access required on every route, owner checks answer 404', 'Acesso obrigatório em toda rota, checagem de dono responde 404'),
      l('`pii`, `health` and `secret` fields, cut from responses', 'Campos `pii`, `health` e `secret`, cortados das respostas'),
      l('Audit, fuzz and lint in CI; Node.js, Bun and Workers', 'Auditoria, fuzz e lint no CI; Node.js, Bun e Workers'),
    ],
    href: '/framework/',
    install: 'pnpm add @tupik/core @tupik/node',
  },
  {
    id: 'pages',
    name: 'Tupik Pages',
    icon: 'layout',
    status: onNpm('@tupik/pages'),
    tagline: l('Server-rendered pages and islands on Tupik routes.', 'Páginas no servidor e ilhas sobre rotas Tupik.'),
    points: [
      l('Every page declares who may see it', 'Toda página declara quem pode vê-la'),
      l('Loader data cut to the declared props', 'Dados do loader cortados às props declaradas'),
      l('Safe forms, layouts, static pages and islands', 'Formulários seguros, layouts, páginas estáticas e ilhas'),
    ],
    href: '/pages/',
    install: 'npm install @tupik/pages preact',
  },
  {
    id: 'ui',
    name: 'Tupik UI',
    icon: 'layers',
    status: l(`${UI_VERSION} on npm`, `${UI_VERSION} no npm`),
    tagline: l('Interfaces that look designed, from plain HTML.', 'Interfaces que parecem desenhadas, com HTML puro.'),
    points: [
      l('Tokens, components, motion and charts in one CSS file', 'Tokens, componentes, animação e gráficos num arquivo CSS'),
      l('Six brands, light and dark, no build step', 'Seis marcas, claro e escuro, sem build'),
      l('Rules written for people and AI agents', 'Regras escritas para pessoas e agentes de IA'),
    ],
    href: '/ui/',
    install: 'npm install @tupik/ui',
  },
];

/** O que os três têm em comum. */
export const familyBenefits: readonly Benefit[] = [
  {
    id: 'secure',
    icon: 'lock',
    wide: true,
    title: l('Secure by default, not by review', 'Seguro por padrão, não por revisão'),
    text: l(
      'Access rules and data classes are part of the route and the page. A forgotten rule fails the type check or the startup, not a pentest six months later.',
      'Regras de acesso e classes de dado fazem parte da rota e da página. Uma regra esquecida falha no type check ou na subida, não num pentest seis meses depois.',
    ),
    href: '/docs/security/',
  },
  {
    id: 'agents',
    icon: 'sparkle',
    title: l('Made for AI agents', 'Feito para agentes de IA'),
    text: l(
      'Every guide ships as Markdown and llms.txt, and the projects come with AGENTS.md. Your agent writes code that follows the rules.',
      'Todo guia sai em Markdown e llms.txt, e os projetos vêm com AGENTS.md. Seu agente escreve código que segue as regras.',
    ),
    href: '/ui/docs/ai-agents/',
  },
  {
    id: 'fast',
    icon: 'zap',
    title: l('Measured, not promised', 'Medido, não prometido'),
    text: l(
      'Every number on this site comes with the command, the machine and the date. Run it and compare.',
      'Todo número deste site vem com o comando, a máquina e a data. Rode e compare.',
    ),
    href: '/metrics/',
  },
  {
    id: 'anywhere',
    icon: 'globe',
    title: l('Runs where you deploy', 'Roda onde você publica'),
    text: l(
      'One `fetch` handler on Node.js, Bun, Deno, Fastly and Cloudflare Workers.',
      'Um handler `fetch` no Node.js, Bun, Deno, Fastly e Cloudflare Workers.',
    ),
    href: '/framework/#runtimes',
  },
  {
    id: 'small',
    icon: 'package',
    title: l('Small, open and yours', 'Pequeno, aberto e seu'),
    text: l(
      'A core with zero runtime dependencies, native ESM, MIT license and one version line. Install only the packages you use.',
      'Um core sem dependências de runtime, ESM nativo, licença MIT e uma linha de versão. Instale só os pacotes que usar.',
    ),
    href: '/docs/api/',
  },
];

/** Números da família: só fatos já medidos ou contados no repositório. */
export const familyFacts: readonly Fact[] = [
  { value: l('0', '0'), label: l('runtime dependencies in @tupik/core', 'dependências de runtime no @tupik/core') },
  { value: l('18.3 kB', '18,3 kB'), label: l('@tupik/core, gzip', '@tupik/core, gzip') },
  { value: l('6', '6'), label: l('runtimes verified', 'runtimes verificados') },
  { value: l('1', '1'), label: l('CSS file for the whole UI', 'arquivo CSS para toda a UI') },
];
