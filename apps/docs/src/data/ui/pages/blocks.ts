import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { l, type Localized } from '../../i18n';
import type { UiBlock, UiDocPage, UiSection } from '../types';

/**
 * Galeria de blocos: cada seção de HTML publicada em @tupik/ui-blocks aparece ao vivo (iframe)
 * com o código copiável. O HTML e o índice são lidos do pacote no build.
 */
interface BlockMeta {
  id: string;
  category: string;
  title: Localized;
  description: Localized;
  file: string;
  height: number;
}

const blocksDir = join(dirname(createRequire(import.meta.url).resolve('@tupik/ui-blocks/package.json')), 'blocks');
const index: BlockMeta[] = JSON.parse(readFileSync(join(blocksDir, 'index.json'), 'utf8'));

/** Categorias na ordem da página. Chave = pasta em blocks/. */
const categories: Record<string, Localized> = {
  heroes: l('Heroes', 'Heróis'),
  features: l('Feature grids', 'Grades de recursos'),
  bento: l('Bento grids', 'Grades bento'),
  logos: l('Logo clouds', 'Nuvens de logos'),
  stats: l('Stats bands', 'Faixas de números'),
  pricing: l('Pricing', 'Preços'),
  testimonials: l('Testimonials', 'Depoimentos'),
  faq: l('FAQ', 'Perguntas frequentes'),
  cta: l('Calls to action', 'Chamadas finais'),
  footers: l('Footers', 'Rodapés'),
  navbars: l('Navbars', 'Barras de navegação'),
  auth: l('Sign in and sign up', 'Entrar e cadastrar'),
  dashboard: l('Dashboard widgets', 'Widgets do painel'),
  account: l('Account menus and sessions', 'Menus e sessões da conta'),
  activity: l('Activity, chat and notifications', 'Atividade, conversa e notificações'),
  data: l('Boards and filtered tables', 'Quadros e tabelas com filtros'),
  settings: l('Settings sections', 'Seções de configurações'),
  interactions: l('Confirmations and uploads', 'Confirmações e envios'),
  states: l('Empty and error states', 'Estados vazios e de erro'),
};

const blockSection = (category: string, title: Localized): UiSection => ({
  id: category,
  title,
  blocks: index
    .filter((item) => item.category === category)
    .flatMap<UiBlock>((item) => [
      {
        kind: 'md',
        text: l(`### ${item.title.en}\n\n${item.description.en}`, `### ${item.title.pt}\n\n${item.description.pt}`),
      },
      {
        kind: 'example',
        frame: 'iframe',
        height: item.height,
        html: readFileSync(join(blocksDir, item.file), 'utf8'),
      },
    ]),
});

const page: UiDocPage = {
  slug: 'blocks',
  group: 'patterns',
  order: 3,
  title: l('Blocks', 'Blocos'),
  description: l(
    'Ready sections in plain HTML (heroes, pricing, footers, dashboard widgets) to copy and adapt.',
    'Seções prontas em HTML puro (heróis, preços, rodapés, widgets do painel) para copiar e adaptar.',
  ),
  sections: [
    {
      id: 'how-to-use',
      title: l('How to use a block', 'Como usar um bloco'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            A block is a section of HTML with no page shell. Copy it into the \`<main>\` of your page, after the stylesheet from Tupik UI.

            - Every block uses only classes from the core plus the marketing patterns of this package: load \`blocks.css\` from \`@tupik/ui-blocks\` after \`ui.css\`, and check any class with the [components](/ui/docs/buttons/) pages or \`classes.txt\`.
            - Colors come from tokens, so each block follows light and dark themes with no changes.
            - Text is in English. Replace it with your own copy before publishing.
            - Blocks are grouped by purpose. The live preview is the real block, with the code below it.

            The full list, with titles and heights in both languages, is published as \`/ui/blocks/index.json\`. Need a whole page instead? See [templates](/ui/docs/templates/).
            `,
            `
            Um bloco é uma seção de HTML sem a moldura da página. Copie para o \`<main>\` da sua página, depois da folha de estilo do Tupik UI.

            - Todo bloco usa só classes do núcleo mais os padrões de marketing deste pacote: carregue \`blocks.css\` do \`@tupik/ui-blocks\` depois do \`ui.css\` e confira qualquer classe nas páginas de [componentes](/ui/docs/buttons/) ou no \`classes.txt\`.
            - As cores vêm de tokens, então cada bloco segue os temas claro e escuro sem mudanças.
            - O texto está em inglês. Troque pelo seu conteúdo antes de publicar.
            - Os blocos são agrupados pela finalidade. A prévia é o bloco real, com o código logo abaixo.

            A lista completa, com títulos e alturas nos dois idiomas, fica publicada em \`/ui/blocks/index.json\`. Precisa de uma página inteira? Veja [templates](/ui/docs/templates/).
            `,
          ),
        },
      ],
    },
    ...Object.entries(categories).map(([category, title]) => blockSection(category, title)),
  ],
};

export default page;
