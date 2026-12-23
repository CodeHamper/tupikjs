import { l } from '../../i18n';
import type { UiDocPage } from '../types';

const page: UiDocPage = {
  slug: 'design-patterns',
  group: 'guides',
  order: 1,
  title: l('Design patterns', 'Padrões de design'),
  description: l(
    'The rules that separate a screen that looks like a product from a generic template. They apply to people and to AI agents.',
    'As regras que separam uma tela com cara de produto de um template genérico. Valem para pessoas e para agentes de IA.',
  ),
  sections: [
    {
      id: 'principles',
      title: l('Five principles', 'Cinco princípios'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            1. **One important thing at a time.** Each section has one idea, each area has one primary action. The rest stays in the background.
            2. **Hierarchy through contrast.** Size, weight, color and space work together. If everything is bold, nothing is.
            3. **Steady rhythm.** A few spacing values, always the same (see Spacing). Align everything to a grid.
            4. **Real content.** Real numbers, names and text make the product credible. Lorem ipsum hides problems.
            5. **Every state designed.** Empty, loading, error, success, disabled and focus are part of the screen, not exceptions.
            `,
            `
            1. **Uma coisa importante por vez.** Cada seção tem uma ideia, cada área uma ação primária. O resto fica em segundo plano.
            2. **Hierarquia por contraste.** Tamanho, peso, cor e espaço trabalham juntos. Se tudo é negrito, nada é.
            3. **Ritmo constante.** Use poucos valores de espaço, sempre os mesmos (veja Espaço), e alinhe tudo a uma grade.
            4. **Conteúdo real.** Números, nomes e textos reais tornam o produto crível. Lorem ipsum esconde problemas.
            5. **Todo estado desenhado.** Vazio, carregando, erro, sucesso, desabilitado e foco fazem parte da tela, não são casos à parte.
            `,
          ),
        },
      ],
    },
    {
      id: 'landing-anatomy',
      title: l('Anatomy of a landing page', 'Anatomia de uma landing page'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            This order works for almost every product. If a landing block in [Blocks](/ui/docs/blocks/) fits, start from it.

            | # | Section | Components | What it must say |
            | --- | --- | --- | --- |
            | 1 | Navigation | \`navbar\` | Brand, 3 to 5 links, one action |
            | 2 | Hero | \`hero\`, \`pill\`, \`display\`, \`lead\`, \`hero-actions\`, \`screenshot\` | The benefit in one sentence, the audience, one main action |
            | 3 | Social proof | \`logo-cloud\` or \`metric\` | Who already uses it, in numbers |
            | 4 | Features | \`section-header\`, \`bento\` or \`grid-auto\` + \`feature\` | 3 to 6 benefits, each with a concrete result |
            | 5 | How it works | \`steps\` or \`split\` | 3 steps or a before and after |
            | 6 | Testimonials | \`testimonial\` | People with name, company and result |
            | 7 | Pricing | \`price-card\`, \`tabs-pills\` | 2 to 3 plans, one highlighted |
            | 8 | FAQ | \`accordion\` | The 4 to 6 real objections |
            | 9 | Closing call to action | \`cta-band\` | Repeat the hero's action |
            | 10 | Footer | \`footer\` | Links, legal notices, contact |
            `,
            `
            Esta ordem funciona para quase todo produto. Se algum bloco de landing em [Blocos](/ui/docs/blocks/) servir, comece por ele.

            | # | Seção | Componentes | O que precisa dizer |
            | --- | --- | --- | --- |
            | 1 | Navegação | \`navbar\` | Marca, 3 a 5 links, uma ação |
            | 2 | Herói | \`hero\`, \`pill\`, \`display\`, \`lead\`, \`hero-actions\`, \`screenshot\` | O benefício em uma frase, o público e uma ação principal |
            | 3 | Prova social | \`logo-cloud\` ou \`metric\` | Quem já usa, com números |
            | 4 | Recursos | \`section-header\`, \`bento\` ou \`grid-auto\` + \`feature\` | 3 a 6 benefícios, cada um com resultado concreto |
            | 5 | Como funciona | \`steps\` ou \`split\` | 3 passos ou um antes e depois |
            | 6 | Depoimentos | \`testimonial\` | Pessoas com nome, empresa e resultado |
            | 7 | Preços | \`price-card\`, \`tabs-pills\` | 2 a 3 planos, um destacado |
            | 8 | Dúvidas | \`accordion\` | As 4 a 6 objeções reais |
            | 9 | Chamada final | \`cta-band\` | Repetir a ação do herói |
            | 10 | Rodapé | \`footer\` | Links, avisos legais, contato |
            `,
          ),
        },
      ],
    },
    {
      id: 'app-anatomy',
      title: l('Anatomy of an app screen', 'Anatomia de uma tela de app'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Start from a dashboard or settings block in [Blocks](/ui/docs/blocks/).

            - **Shell**: \`app-shell\` with a \`sidebar\` (5 to 8 items, grouped) and a \`topbar\` (search, notifications, account).
            - **Page header**: \`page-header\` with the title, one line of context and the actions on the right (primary last).
            - **Notice, if any**: \`alert\` right below the header, never in the middle of a table.
            - **Summary**: \`stat-group\` with 3 or 4 numbers that answer "how am I doing?".
            - **Detail**: cards with a chart, list or table. A table gets a \`toolbar\` on top and pagination in the \`card-footer\`.
            - **States**: \`empty\` when there is no data, \`skeleton\` while loading, \`alert-danger\` on failure.
            `,
            `
            Comece de um bloco de painel ou de configurações em [Blocos](/ui/docs/blocks/).

            - **Casca**: \`app-shell\` com \`sidebar\` (5 a 8 itens, agrupados) e \`topbar\` (busca, notificações, conta).
            - **Cabeçalho da página**: \`page-header\` com título, uma linha de contexto e as ações à direita (primária por último).
            - **Aviso, se houver**: \`alert\` logo abaixo do cabeçalho, nunca no meio da tabela.
            - **Resumo**: \`stat-group\` com 3 ou 4 números que respondem "como estou?".
            - **Detalhe**: cartões com gráfico, lista ou tabela. Uma tabela recebe um \`toolbar\` no topo e a paginação no \`card-footer\`.
            - **Estados**: \`empty\` quando não há dados, \`skeleton\` durante o carregamento, \`alert-danger\` em caso de falha.
            `,
          ),
        },
      ],
    },
    {
      id: 'generic-look',
      title: l('What makes a screen look like a generic template', 'O que deixa a tela com cara de template genérico'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            | Symptom | Fix |
            | --- | --- |
            | Everything centered, including long text | Align left; center only short heroes and section headers |
            | Three identical cards with an icon, a title and vague text | Use \`bento\` with different sizes, or show a piece of the product (table, number, chart) inside the card |
            | Purple gradient on everything | One brand color, gradient only in one spot (hero or closing call to action) |
            | Generic titles ("Our features", "Welcome") | The title states the benefit: "Close the month in one afternoon" |
            | Emoji in place of icons | Stroke icons from the set (\`.icon\`) |
            | Heavy shadows and thick borders | \`shadow-xs\`/\`sm\` on resting surfaces, a 1px border |
            | Equal spacing everywhere | More space between sections than inside them (proximity) |
            | Too many competing buttons | One \`btn-primary\` per area |
            | Light gray text that is hard to read | \`text-muted\` for support, \`text-subtle\` only for short metadata |
            | Round, made-up numbers ("100+ customers") | Specific numbers: "3,214 companies", "96% reconciled" |
            | Generic stock image | A capture of the product (\`screenshot\`) or nothing |
            `,
            `
            | Sintoma | Correção |
            | --- | --- |
            | Tudo centralizado, inclusive texto longo | Alinhe à esquerda; centralize só herói curto e cabeçalhos de seção |
            | Três cartões idênticos com ícone, título e texto vago | Use \`bento\` com tamanhos diferentes, ou mostre um pedaço do produto (tabela, número, gráfico) dentro do cartão |
            | Gradiente roxo em tudo | Uma cor de marca, gradiente só num ponto (herói ou chamada final) |
            | Títulos genéricos ("Nossos recursos", "Bem-vindo") | O título diz o benefício: "Feche o mês em uma tarde" |
            | Emoji no lugar de ícone | Ícones de traço do conjunto (\`.icon\`) |
            | Sombras pesadas e bordas grossas | \`shadow-xs\`/\`sm\` em superfícies paradas, borda de 1px |
            | Espaçamento igual em todo lugar | Mais espaço entre seções do que dentro delas (proximidade) |
            | Botões demais disputando atenção | Uma \`btn-primary\` por área |
            | Texto cinza claro, difícil de ler | \`text-muted\` para apoio, \`text-subtle\` só para metadado curto |
            | Números redondos e falsos ("100+ clientes") | Números específicos: "3.214 empresas", "96% conciliado" |
            | Imagem de banco de imagens genérica | Captura do produto (\`screenshot\`) ou nada |
            `,
          ),
        },
      ],
    },
    {
      id: 'interface-text',
      title: l('Interface text', 'Texto de interface'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            - Button: verb + object ("Create invoice"). Link: says where it goes ("See all invoices").
            - Section title: the benefit or the user's question, not the name of the section.
            - Error: what happened and how to fix it ("The tax ID needs 11 digits"). Never "Invalid error".
            - Empty state: why it is empty + the action that fixes it ("No invoices yet. Create the first one and it shows up here.").
            - Short sentences. Direct language, no jargon. Numbers in the local format (\`$1,200.00\`, \`03/12/2026\`).
            `,
            `
            - Botão: verbo + objeto ("Criar cobrança"). Link: diz para onde vai ("Ver todas as cobranças").
            - Título de seção: o benefício ou a pergunta do usuário, não o nome da seção.
            - Erro: o que aconteceu e como resolver ("O CPF precisa de 11 números"). Nunca "Erro inválido".
            - Estado vazio: o motivo e a ação que resolve ("Nenhuma cobrança ainda. Crie a primeira e ela aparece aqui.").
            - Frases curtas. Português direto, sem jargão. Números com formato brasileiro (R$ 1.200,00, 12/03/2026).
            `,
          ),
        },
      ],
    },
    {
      id: 'responsive',
      title: l('Responsive', 'Responsivo'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            - Write for 375px first and add columns with \`sm:\`, \`md:\` and \`lg:\`.
            - Tables always go inside \`table-wrap\` (it scrolls horizontally). On phone screens with lists, consider \`list\` instead of a table.
            - Navigation: \`navbar-links\` disappears below 768px and \`navbar-mobile\` appears; the app sidebar disappears below 1024px.
            - Touch targets at least 40px (the default button already has that).
            - Check: nothing overflows horizontally at 375px.
            `,
            `
            - Escreva para 375px primeiro e adicione colunas com \`sm:\`, \`md:\` e \`lg:\`.
            - Tabelas sempre dentro de \`table-wrap\` (rola na horizontal). Em telas de lista para celular, considere \`list\` em vez de tabela.
            - Navegação: \`navbar-links\` some abaixo de 768px e o \`navbar-mobile\` aparece; a barra lateral do app some abaixo de 1024px.
            - Alvos de toque com pelo menos 40px (o botão padrão já tem).
            - Confira: nada estoura na horizontal em 375px.
            `,
          ),
        },
      ],
    },
    {
      id: 'accessibility',
      title: l('Minimum accessibility', 'Acessibilidade mínima'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            - \`lang\` on the page, one \`h1\`, heading levels in order, \`main\` with an \`id\` and a \`skip-link\`.
            - Every field has a \`label\` linked by \`for\`/\`id\`. A placeholder is not a label.
            - Icon-only button with \`aria-label\`; decorative icon with \`aria-hidden="true"\`.
            - State by attribute: \`aria-current\`, \`aria-selected\`, \`aria-invalid\`, \`aria-busy\`, \`aria-pressed\`.
            - Contrast: the semantic tokens already pass AA. Do not put text over an image without a background.
            - The visible focus ring comes ready: never remove \`outline\` without another focus indicator.
            `,
            `
            - \`lang="pt-BR"\`, um \`h1\`, níveis de título em ordem, \`main\` com \`id\` e \`skip-link\`.
            - Todo campo com \`label\` ligado por \`for\`/\`id\`. Placeholder não é rótulo.
            - Botão só de ícone com \`aria-label\`; ícone decorativo com \`aria-hidden="true"\`.
            - Estado por atributo: \`aria-current\`, \`aria-selected\`, \`aria-invalid\`, \`aria-busy\`, \`aria-pressed\`.
            - Contraste: os tokens semânticos já atendem AA. Não coloque texto sobre imagem sem fundo.
            - O foco visível já vem pronto: nunca remova \`outline\` sem pôr outro indicador.
            `,
          ),
        },
      ],
    },
    {
      id: 'checklist',
      title: l('Checklist before you ship', 'Checklist antes de entregar'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            1. Is there one clear primary action per area?
            2. Does the hierarchy show if you blur your eyes (title, support, action)?
            3. Do the spaces follow the scale and the rhythm (more between sections, less inside them)?
            4. Only semantic tokens and classes that exist in \`/ui/assets/classes.txt\`? No hex?
            5. Does it work at 375px and at 1280px, with no horizontal scrolling?
            6. Does it work with \`data-theme="dark"\`?
            7. Are the empty, loading and error states designed wherever there is data?
            8. Real text, no lorem ipsum and no decorative dashes?
            9. Keyboard: can you reach everything with Tab and see where the focus is?
            `,
            `
            1. Existe uma ação primária clara por área?
            2. A hierarquia aparece se você desfocar os olhos (título, apoio, ação)?
            3. Os espaços seguem a escala e o ritmo (mais entre seções, menos dentro)?
            4. Só tokens semânticos e classes que existem em \`/ui/assets/classes.txt\`? Nenhum hex?
            5. Funciona em 375px e em 1280px, sem rolagem horizontal?
            6. Funciona com \`data-theme="dark"\`?
            7. Estados vazio, carregando e erro desenhados onde há dados?
            8. Texto real em português, sem lorem ipsum e sem travessão de enfeite?
            9. Teclado: dá para chegar em tudo com Tab e ver onde está o foco?
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
