import { l, type Localized } from './i18n';

/**
 * Cena do herói da home: uma rota é escrita, um visitante sem dono recebe 404 e o dono recebe a página.
 * Cada linha entra no `at` (segundos desde o carregamento), uma vez. Textos curtos, sem travessão.
 */
export interface SceneLine {
  readonly id: 'route' | 'request';
  /** Segundo em que a linha aparece. */
  readonly at: number;
  /** Código da linha: a rota escrita ou a requisição. */
  readonly code: string;
  /** Quem faz a requisição (só nas linhas de requisição). */
  readonly who?: Localized;
  readonly status?: {
    readonly code: 200 | 404;
    readonly tone: 'granted' | 'denied';
    readonly label: Localized;
  };
}

export const SCENE_LINES: readonly SceneLine[] = [
  { id: 'route', at: 0.4, code: "get('/notes/:id', { access: { owner } })" },
  {
    id: 'request',
    at: 2.2,
    code: 'GET /notes/42',
    who: l('anonymous', 'anônimo'),
    status: { code: 404, tone: 'denied', label: l('not the owner', 'não é o dono') },
  },
  {
    id: 'request',
    at: 4.4,
    code: 'GET /notes/42',
    who: l('owner', 'dono'),
    status: { code: 200, tone: 'granted', label: l('page ready', 'página pronta') },
  },
];

/** Quando o cartão da página monta, depois da última linha. */
export const SCENE_CARD = {
  at: 5.4,
  title: l('Note 42', 'Nota 42'),
  body: l('Only the owner reads this page.', 'Só o dono lê esta página.'),
  meta: l('rendered on the server', 'renderizado no servidor'),
} as const;

/** Legenda da cena para leitores de tela (visualmente oculta). */
export const SCENE_CAPTION = l(
  'Example: a route is written with an owner rule. A visitor who is not the owner gets 404, and the owner gets the page.',
  'Exemplo: uma rota é escrita com uma regra de dono. Quem não é o dono recebe 404, e o dono recebe a página.',
);
