import { l, type Localized } from './i18n';
import type { Product } from './landing';
import { isUnreleased, versionOf } from './packages';
import { UI_VERSION } from './ui';
import { VERSION } from './site';

/** Os três produtos da família Tupik, como aparecem na home (o resto da home fica em data/home.ts). Textos curtos, sem travessão. */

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
      l('Access required on every route, owner checks answer 404', 'Acesso obrigatório em toda rota, e a checagem de dono responde 404'),
      l('Fields marked `pii`, `health` or `secret`. Undeclared and `secret` fields are removed from returned data', 'Campos marcados como `pii`, `health` ou `secret`. Os não declarados e os `secret` são removidos dos dados devolvidos'),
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
      l('Loader data trimmed to the declared props', 'Dados do loader reduzidos às props declaradas'),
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
