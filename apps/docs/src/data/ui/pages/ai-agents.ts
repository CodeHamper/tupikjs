import { l } from '../../i18n';
import type { UiDocPage } from '../types';

const PROMPT_EN = `Build this interface with Tupik UI (https://tupik.org/ui/).

Before you write code:
1. Read https://tupik.org/ui/llms.txt and the pages it points to for the kind of screen requested.
2. Read https://tupik.org/ui/AGENTS.md (design rules) and check https://tupik.org/ui/assets/classes.txt.
3. Pick the closest block in https://tupik.org/ui/docs/blocks/ and start from it.

While writing:
- Use components (btn, card, table, stat, hero, price-card...) and layout primitives (container, section, stack, cluster, grid-auto, split). Utilities only for fine tuning.
- Use only classes that exist in classes.txt. Do not invent classes or write CSS when a component already solves it.
- Colors only through semantic tokens (text-muted, bg-surface, border-subtle, bg-primary). Never hex, rgb or color styles.
- One btn-primary per area. Specific, real English text, no lorem ipsum.
- States: empty, loading, error and focus wherever there is data or a form.
- Accessible: a label on every field, aria-label on icon buttons, aria-current in the menu, one h1.

Before you deliver, run the checklist at https://tupik.org/ui/docs/design-patterns/ and check at 375px and 1280px.`;

const PROMPT_PT = `Monte esta interface com o Tupik UI (https://tupik.org/ui/).

Antes de escrever código:
1. Leia https://tupik.org/ui/llms.txt e as páginas que ele aponta para o tipo de tela pedido.
2. Leia https://tupik.org/ui/AGENTS.md (regras de design) e consulte https://tupik.org/ui/assets/classes.txt.
3. Escolha o bloco mais próximo em https://tupik.org/ui/docs/blocks/ e parta dele.

Ao escrever:
- Use componentes (btn, card, table, stat, hero, price-card...) e primitivas de layout (container, section, stack, cluster, grid-auto, split). Utilitários só para ajuste fino.
- Use só classes que existem em classes.txt. Não invente classes, nem escreva CSS quando um componente já resolve.
- Cores só por tokens semânticos (text-muted, bg-surface, border-subtle, bg-primary). Nunca hex, rgb ou style de cor.
- Uma btn-primary por área. Texto real em português, específico, sem lorem ipsum.
- Estados: vazio, carregando, erro e foco onde houver dados ou formulário.
- Acessível: label em todo campo, aria-label em botão de ícone, aria-current no menu, um h1.

Antes de entregar, siga o checklist de https://tupik.org/ui/docs/design-patterns/ e teste em 375px e 1280px.`;

/** Bloco de código do prompt, sem indentação (o md precisa da cerca na coluna zero). */
const fence = (body: string): string => `\`\`\`text\n${body}\n\`\`\``;

const page: UiDocPage = {
  slug: 'ai-agents',
  group: 'guides',
  order: 2,
  title: l('For AI agents', 'Para agentes de IA'),
  description: l(
    'How to get an AI agent to produce good screens with Tupik UI: files to read, base prompt, rules and checklist.',
    'Como orientar um agente de IA a gerar boas telas com o Tupik UI: arquivos para ler, prompt base, regras e checklist.',
  ),
  sections: [
    {
      id: 'why',
      title: l('Why this page exists', 'Por que esta página existe'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Agents produce generic interfaces because they start from zero and improvise classes and colors. Tupik UI gives the agent three things: **ready parts** (components and blocks), **a closed vocabulary** (the list of valid classes) and **written rules** (design patterns and a checklist). This page says where each one lives.',
            'Agentes geram interfaces genéricas porque partem do zero e improvisam classes e cores. Para isso, o Tupik UI dá ao agente três coisas: **peças prontas** (componentes e blocos), **um vocabulário fechado** (a lista de classes válidas) e **regras escritas** (padrões de design e checklist). Esta página mostra onde está cada uma.',
          ),
        },
      ],
    },
    {
      id: 'files',
      title: l('Files made for agents', 'Arquivos feitos para agentes'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            | File | What it has | When to read it |
            | --- | --- | --- |
            | [/ui/llms.txt](/ui/llms.txt) | Index of every page, with a link to the Markdown version | Always, first |
            | [/ui/llms-full.txt](/ui/llms-full.txt) | The whole documentation in one file | When the agent can read everything at once |
            | [/ui/AGENTS.md](/ui/AGENTS.md) | Design and code rules, written as instructions | Always; copy it into the project repository |
            | [/ui/assets/classes.txt](/ui/assets/classes.txt) | Every valid class, one per line | To check whether a class exists |
            | [/ui/manifest.json](/ui/manifest.json) | Tokens and components as JSON: classes with their role and states, attributes, accessibility and usage rules | When a tool needs the contract of a component as data; each components page shows the same content under "Component contract" |
            | \`/ui/docs/<page>.md\` | Each page in Markdown (for example [/ui/docs/buttons.md](/ui/docs/buttons.md)) | To read only the component needed |
            | \`/ui/docs/<page>.pt-BR.md\` | The same page in Brazilian Portuguese | When the interface is in Portuguese |
            | README of each optional package | Usage of motion, charts, icons and blocks | When the screen uses one of them |

            Every page of the site also has the **Copy as Markdown** button, to paste into the chat of any assistant.
            `,
            `
            | Arquivo | O que tem | Quando ler |
            | --- | --- | --- |
            | [/ui/llms.txt](/ui/llms.txt) | Índice de todas as páginas, com link para a versão em Markdown | Sempre, primeiro |
            | [/ui/llms-full.txt](/ui/llms-full.txt) | A documentação inteira num arquivo só | Quando o agente pode ler tudo de uma vez |
            | [/ui/AGENTS.md](/ui/AGENTS.md) | Regras de design e de código, em formato de instrução | Sempre; copie para o repositório do projeto |
            | [/ui/assets/classes.txt](/ui/assets/classes.txt) | Todas as classes válidas, uma por linha | Para conferir se uma classe existe |
            | [/ui/manifest.json](/ui/manifest.json) | Tokens e componentes em JSON: classes com papel e estados, atributos, acessibilidade e regras de uso | Quando uma ferramenta precisa do contrato de um componente como dado; cada página de componentes mostra o mesmo conteúdo em "Contrato dos componentes" |
            | \`/ui/docs/<página>.md\` | Cada página da doc em Markdown (ex.: [/ui/docs/buttons.md](/ui/docs/buttons.md)) | Para ler só o componente necessário |
            | \`/ui/docs/<página>.pt-BR.md\` | A mesma página em português | Quando a interface é em português |
            | README de cada pacote opcional | Uso de animação, gráficos, ícones e blocos | Quando a tela usa algum deles |

            Cada página do site também tem o botão **Copiar como Markdown**, para colar no chat de qualquer assistente.
            `,
          ),
        },
      ],
    },
    {
      id: 'prompt',
      title: l('Base prompt', 'Prompt base'),
      blocks: [
        {
          kind: 'md',
          text: l(
            ['Paste it at the start of the request (or in the project\'s instruction file), then describe the screen:', '', fence(PROMPT_EN)].join('\n'),
            ['Cole no início do pedido (ou no arquivo de instruções do projeto) e depois descreva a tela:', '', fence(PROMPT_PT)].join('\n'),
          ),
        },
      ],
    },
    {
      id: 'in-repository',
      title: l('In the project repository', 'No repositório do projeto'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            So the agent follows the rules without you repeating the prompt:

            1. Copy [AGENTS.md](/ui/AGENTS.md) to the project root, or paste its content into the \`AGENTS.md\`, \`CLAUDE.md\` or rules file your editor already uses.
            2. Install the package (\`npm install @tupik/ui\`). The class list is in \`node_modules/@tupik/ui/dist/classes.txt\` and the rules in \`node_modules/@tupik/ui/AGENTS.md\`, available without network access.
            3. Ask for screens by naming the block: "build the bookings page from the dashboard block in /ui/docs/blocks/".
            `,
            `
            Para o agente seguir as regras sem você repetir o prompt:

            1. Copie [AGENTS.md](/ui/AGENTS.md) para a raiz do projeto, ou cole o conteúdo no \`AGENTS.md\`, \`CLAUDE.md\` ou nas regras do editor que você já usa.
            2. Instale o pacote (\`npm install @tupik/ui\`). A lista de classes fica em \`node_modules/@tupik/ui/dist/classes.txt\` e as regras em \`node_modules/@tupik/ui/AGENTS.md\`, disponíveis sem acesso à rede.
            3. Peça telas citando o bloco: "crie a página de agendamentos a partir do bloco de painel em /ui/docs/blocks/".
            `,
          ),
        },
      ],
    },
    {
      id: 'reading-guide',
      title: l('Which page to read for each request', 'Que página ler para cada pedido'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            | Request | Read | Starting point |
            | --- | --- | --- |
            | Landing page, product page | Marketing sections, Design patterns | A landing block from [Blocks](/ui/docs/blocks/) |
            | Dashboard, panel, report | App screens, Tables and data | A dashboard block from [Blocks](/ui/docs/blocks/) |
            | Settings, profile, long form | Forms, Navigation (tabs) | A settings block from [Blocks](/ui/docs/blocks/) |
            | Sign in, sign up, reset password | Forms | A login block from [Blocks](/ui/docs/blocks/) |
            | Blog, article, documentation, terms | Content and text | A reading block from [Blocks](/ui/docs/blocks/) |
            | List, table, CRUD | Tables and data, Menus and modals | A dashboard block from [Blocks](/ui/docs/blocks/) |
            | Pricing screen | Marketing sections (pricing) | A landing block from [Blocks](/ui/docs/blocks/) |
            `,
            `
            | Pedido | Leia | Ponto de partida |
            | --- | --- | --- |
            | Landing page, página de produto | Seções de marketing, Padrões de design | Um bloco de landing em [Blocos](/ui/docs/blocks/) |
            | Painel, dashboard, relatório | Telas de aplicativo, Tabelas e dados | Um bloco de painel em [Blocos](/ui/docs/blocks/) |
            | Configurações, perfil, formulário longo | Formulários, Navegação (abas) | Um bloco de configurações em [Blocos](/ui/docs/blocks/) |
            | Login, cadastro, recuperar senha | Formulários | Um bloco de login em [Blocos](/ui/docs/blocks/) |
            | Blog, artigo, documentação, termos | Conteúdo e texto | Um bloco de leitura em [Blocos](/ui/docs/blocks/) |
            | Lista, tabela, CRUD | Tabelas e dados, Menus e modais | Um bloco de painel em [Blocos](/ui/docs/blocks/) |
            | Tela de preços | Seções de marketing (preços) | Um bloco de landing em [Blocos](/ui/docs/blocks/) |
            `,
          ),
        },
      ],
    },
    {
      id: 'common-mistakes',
      title: l('Common agent mistakes, and the fix', 'Erros comuns de agentes e a correção'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            | The agent does | It should |
            | --- | --- |
            | Invents \`btn-blue\`, \`card-shadow\`, \`text-gray\` | Check classes.txt; use \`btn-primary\`, \`card-elevated\`, \`text-muted\` |
            | Writes a \`<style>\` block with its own colors and spacing | Use a component + a utility; new CSS only for something that does not exist, built with tokens |
            | Builds a button from six utilities | Use \`btn\` + a variant |
            | \`style="color: #666"\` | \`class="text-muted"\` |
            | A grid with \`grid-cols-3\` and no responsive version | \`grid-auto\` or \`grid gap-6 md:grid-cols-3\` |
            | Forgets the empty and loading states | \`empty\`, \`skeleton\` and \`loading\` |
            | Emoji as icons | SVG with \`class="icon"\` (the set in [Icons](/ui/docs/icons/)) |
            | Changes the button color with \`bg-*\` | Change the brand with \`--tk-brand-h\` |
            `,
            `
            | O agente faz | Deveria |
            | --- | --- |
            | Inventa \`btn-blue\`, \`card-shadow\`, \`text-gray\` | Conferir em classes.txt; usar \`btn-primary\`, \`card-elevated\`, \`text-muted\` |
            | Escreve um \`<style>\` com cores e espaçamentos próprios | Usar componente + utilitário; CSS novo só para algo que não existe, com tokens |
            | Monta um botão com seis utilitários | Usar \`btn\` + variante |
            | \`style="color: #666"\` | \`class="text-muted"\` |
            | Grade com \`grid-cols-3\`, sem versão responsiva | \`grid-auto\` ou \`grid gap-6 md:grid-cols-3\` |
            | Esquece os estados de vazio e de carregamento | \`empty\`, \`skeleton\` e \`loading\` |
            | Emoji como ícone | SVG com \`class="icon"\` (o conjunto em [Ícones](/ui/docs/icons/)) |
            | Muda a cor do botão com \`bg-*\` | Mudar a marca com \`--tk-brand-h\` |
            `,
          ),
        },
      ],
    },
    {
      id: 'delivery-checklist',
      title: l('Delivery checklist for the agent', 'Checklist de entrega para o agente'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Ask the agent to answer these items before it says it is done:

            1. Every class exists in classes.txt (list the ones that do not: the answer must be zero).
            2. No hex, rgb, hsl or color \`style\`.
            3. One \`btn-primary\` per area.
            4. Which block it started from, and which components it used.
            5. Works at 375px and 1280px, and with \`data-theme="dark"\`.
            6. Empty, loading and error states where there is data.
            7. Real English text (or Portuguese, if that is the interface language).
            `,
            `
            Peça para o agente responder a estes itens antes de dizer que terminou:

            1. Todas as classes existem em classes.txt (liste as que não existirem; o número deve ser zero).
            2. Nenhum hex, rgb, hsl ou \`style\` de cor.
            3. Uma \`btn-primary\` por área.
            4. De qual bloco partiu e quais componentes usou.
            5. Funciona em 375px e 1280px e com \`data-theme="dark"\`.
            6. Estados de vazio, de carregamento e de erro onde há dados.
            7. Textos reais em português.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
