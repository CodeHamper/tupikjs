import { l } from '../../i18n';
import { icon } from '../snippets';
import { accordionExclusiveSection, copySection, diffSection } from '../state-sections';
import type { UiDocPage } from '../types';

/** Ícones mais usados: nome igual nos dois idiomas, grade gerada com .map. */
const commonIcons: readonly { name: string; paths: string }[] = [
  { name: 'check', paths: '<path d="M20 6 9 17l-5-5"/>' },
  { name: 'plus', paths: '<path d="M12 5v14M5 12h14"/>' },
  { name: 'x', paths: '<path d="M6 6l12 12M18 6 6 18"/>' },
  { name: 'search', paths: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>' },
  { name: 'arrow-right', paths: '<path d="M5 12h14M13 6l6 6-6 6"/>' },
  { name: 'bell', paths: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>' },
  { name: 'home', paths: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5Z"/>' },
  { name: 'users', paths: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c1.9.7 3.1 2.6 3.5 5.5"/>' },
  { name: 'mail', paths: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>' },
  { name: 'lock', paths: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>' },
  { name: 'card', paths: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/>' },
  { name: 'trash', paths: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>' },
];

const iconGrid = commonIcons
  .map((i) => `<div class="stack stack-xs items-center text-center">${icon(i.paths, 'icon icon-lg')}<code>${i.name}</code></div>`)
  .join('\n  ');

const page: UiDocPage = {
  slug: 'content',
  group: 'components',
  order: 8,
  title: l('Content and text', 'Conteúdo e texto'),
  description: l(
    'Long text, accordions, dividers, code blocks, quotes and icons: everything for reading pages.',
    'Texto longo, acordeões, divisores, blocos de código, citações e ícones: tudo para páginas de leitura.',
  ),
  sections: [
    {
      id: 'prose',
      title: l('Long text (.prose)', 'Texto longo (.prose)'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'For articles, terms of use and documentation, wrap the content in `<article class="prose">`. Headings, paragraphs, lists, quotes, tables and images get comfortable spacing, size and reading color, and the width is capped at `68ch`. Inside it, a paragraph with `.lead` becomes the opening of the text.\n\nSizes: `prose-sm` (15px) for help and panels, the default (18px, line-height 1.7) for blogs, and `prose-lg` (19px) for long, editorial reading.',
            'Para artigos, termos de uso e documentação, basta envolver o conteúdo em `<article class="prose">`. Títulos, parágrafos, listas, citações, tabelas e imagens ganham espaçamento, tamanho e cor de leitura confortável, e a largura é limitada a `68ch`. Dentro dele, um parágrafo com `.lead` vira a abertura do texto.\n\nTamanhos: `prose-sm` (15px) para ajuda e painéis, padrão (18px, entrelinha 1.7) para blog, `prose-lg` (19px) para leitura longa e editorial.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<article class="prose prose-sm">
  <p class="lead">Collecting well means agreeing on the due date up front and reminding the customer at the right moment.</p>
  <h2>Before the due date</h2>
  <p>Send a reminder <strong>three days before</strong> with the amount and the payment link. People who forget often pay right away when the path is short.</p>
  <ul>
    <li>Use the channel the customer already answers.</li>
    <li>Write the full amount, in dollars.</li>
  </ul>
  <blockquote>A polite reminder recovers more than a harsh collection notice.</blockquote>
  <h3>After the due date</h3>
  <p>On the second day, offer <a href="#">a new copy of the invoice</a> and ask whether anything went wrong.</p>
</article>`,
            `
<article class="prose prose-sm">
  <p class="lead">Cobrar bem é combinar o prazo antes e lembrar o cliente na hora certa.</p>
  <h2>Antes do vencimento</h2>
  <p>Mande um lembrete <strong>três dias antes</strong> com o valor e o link de pagamento. Quem esquece costuma pagar na hora quando o caminho é curto.</p>
  <ul>
    <li>Use o canal que o cliente já responde.</li>
    <li>Escreva o valor completo, em reais.</li>
  </ul>
  <blockquote>Lembrete educado recupera mais do que cobrança dura.</blockquote>
  <h3>Depois do vencimento</h3>
  <p>No segundo dia, ofereça <a href="#">uma segunda via do boleto</a> e pergunte se houve algum problema.</p>
</article>`,
          ),
        },
      ],
    },
    {
      id: 'plain-html',
      title: l('Plain HTML already looks good', 'HTML puro já fica bonito'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Even without a class, Tupik styles the basic elements (the base has zero specificity, so any class overrides it):

            | Element | What happens |
            | --- | --- |
            | \`h1\` to \`h6\` | Heading font, scaled sizes, balanced line breaks. |
            | \`a\` without a class | Brand color, thin underline. With a class (\`btn\`, \`nav-link\`), it inherits the color and the class wins. |
            | \`ul\` and \`ol\` without a class | Keep their bullets. With a class they become a clean list. |
            | \`code\`, \`kbd\`, \`pre\` | Monospace font; inline \`code\` gets a background, \`kbd\` looks like a key, \`pre\` becomes a dark block with scrolling. |
            | \`hr\` | Thin line in the border color. |
            | \`:focus-visible\` | A visible focus ring on everything that takes keyboard input. |
            `,
            `
            Mesmo sem classe, o Tupik estiliza os elementos básicos (a base tem especificidade zero, então qualquer classe sobrescreve):

            | Elemento | O que acontece |
            | --- | --- |
            | \`h1\` a \`h6\` | Fonte de títulos, tamanhos em escala, balanceamento de linhas. |
            | \`a\` sem classe | Cor da marca, sublinhado fino. Com classe (\`btn\`, \`nav-link\`), herda a cor e a classe manda. |
            | \`ul\` e \`ol\` sem classe | Mantêm marcadores. Com classe viram lista limpa. |
            | \`code\`, \`kbd\`, \`pre\` | Fonte mono; \`code\` em linha ganha fundo, \`kbd\` parece tecla, \`pre\` vira bloco escuro com rolagem. |
            | \`hr\` | Linha fina na cor da borda. |
            | \`:focus-visible\` | Anel de foco visível em tudo que recebe teclado. |
            `,
          ),
        },
        {
          kind: 'example',
          html: l(
            `
<h3>Dashboard shortcuts</h3>
<p>Press <kbd>/</kbd> to search and <kbd>Esc</kbd> to close. See also the <a href="#">help center</a>.</p>
<ul><li>Invoices</li><li>Customers</li></ul>
<p>To export, run <code>fluxo export --month 03</code>.</p>
<hr>
<p class="text-sm text-muted">Updated on March 12, 2026.</p>`,
            `
<h3>Atalhos do painel</h3>
<p>Aperte <kbd>/</kbd> para buscar e <kbd>Esc</kbd> para fechar. Veja também a <a href="#">central de ajuda</a>.</p>
<ul><li>Cobranças</li><li>Clientes</li></ul>
<p>Para exportar, use o comando <code>fluxo exportar --mes 03</code>.</p>
<hr>
<p class="text-sm text-muted">Atualizado em 12/03/2026.</p>`,
          ),
        },
      ],
    },
    {
      id: 'accordion',
      title: l('Accordion and FAQ', 'Acordeão e FAQ'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`.accordion` turns a list of `<details>` into frequently asked questions, with no JavaScript. Each `<summary>` is the question and `.accordion-body` the answer. Add `open` to the first item to show one expanded. `accordion-card` swaps the rows for separate cards, good on colored backgrounds.',
            '`.accordion` transforma uma lista de `<details>` em perguntas frequentes, sem JavaScript. Cada `<summary>` é a pergunta e `.accordion-body` a resposta. Use `open` no primeiro item se quiser mostrar um exemplo aberto. `accordion-card` troca as linhas por cartões separados, bom para fundos coloridos.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="accordion">
  <details open>
    <summary>Do I need to change banks to use Fluxo?</summary>
    <div class="accordion-body">No. You connect the account you already use and Fluxo reads the statement to match the incoming payments.</div>
  </details>
  <details>
    <summary>How much does each bank slip or Pix cost?</summary>
    <div class="accordion-body">Pix has no extra fee on any plan. A paid bank slip costs $0.40.</div>
  </details>
  <details>
    <summary>What happens if I cancel?</summary>
    <div class="accordion-body">You keep access until the end of the paid period and can export everything as CSV.</div>
  </details>
</div>`,
            `
<div class="accordion">
  <details open>
    <summary>Preciso trocar de banco para usar o Fluxo?</summary>
    <div class="accordion-body">Não. Você conecta a conta que já usa e o Fluxo lê o extrato para conciliar as entradas.</div>
  </details>
  <details>
    <summary>Quanto custa cada boleto ou Pix?</summary>
    <div class="accordion-body">Pix não tem tarifa extra em nenhum plano. Boleto pago custa R$ 1,99.</div>
  </details>
  <details>
    <summary>O que acontece se eu cancelar?</summary>
    <div class="accordion-body">Você mantém o acesso até o fim do período pago e pode exportar tudo em CSV.</div>
  </details>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'accordion-card',
      title: l('Accordion in cards', 'Acordeão em cartões'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Same markup, with `accordion accordion-card`. Use it when each question needs its own emphasis or the section has a different background.',
            'Mesma marcação, com `accordion accordion-card`. Use quando cada pergunta precisa de destaque próprio ou a seção tem fundo diferente.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="accordion accordion-card">
  <details>
    <summary>Can I import my customers from a spreadsheet?</summary>
    <div class="accordion-body">Yes. Upload the CSV file, match the columns and review everything before you save.</div>
  </details>
  <details>
    <summary>Is there a user limit?</summary>
    <div class="accordion-body">The Business plan includes 5 users; the Network plan has no limit.</div>
  </details>
</div>`,
            `
<div class="accordion accordion-card">
  <details>
    <summary>Posso importar meus clientes de uma planilha?</summary>
    <div class="accordion-body">Sim. Suba o arquivo em CSV, ligue as colunas e revise antes de salvar.</div>
  </details>
  <details>
    <summary>Existe limite de usuários?</summary>
    <div class="accordion-body">O plano Negócio inclui 5 usuários; o plano Rede não tem limite.</div>
  </details>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'divider',
      title: l('Divider', 'Divisor'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`.divider` separates blocks. With text in the middle ("or") it is the standard for sign-in screens; empty (`<div class="divider"></div>`) it becomes a plain line with margin. For a simple line with no extra margin, use `<hr>`.',
            '`.divider` separa blocos. Com texto no meio ("ou") é o padrão de telas de entrada; vazio (`<div class="divider"></div>`) vira só uma linha com margem. Para uma linha simples sem margem extra, use `<hr>`.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="stack max-w-sm w-full">
  <button class="btn btn-block" type="button">Continue with Google</button>
  <div class="divider">or</div>
  <button class="btn btn-primary btn-block" type="button">Sign in with email</button>
  <div class="divider"></div>
  <p class="text-sm text-muted text-center">No account yet? <a href="#">Create one</a></p>
</div>`,
            `
<div class="stack max-w-sm w-full">
  <button class="btn btn-block" type="button">Continuar com Google</button>
  <div class="divider">ou</div>
  <button class="btn btn-primary btn-block" type="button">Entrar com e-mail</button>
  <div class="divider"></div>
  <p class="text-sm text-muted text-center">Ainda não tem conta? <a href="#">Criar conta</a></p>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'code-block',
      title: l('Code block', 'Bloco de código'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Inside `.code-block`, the `.code-block-header` holds the file name or language (and, if you like, a copy button), and the `<pre><code>` holds the code. The background is always dark. Escape `<`, `>` and `&` inside the code (`&lt;`, `&gt;`, `&amp;`). For code inside a sentence, use `<code>` alone. Syntax colors come from the `tok-*` classes that `@tupik/pages/highlight` writes (`tok-keyword`, `tok-string`, `tok-comment`...), with contrast in both themes.',
            'Dentro de `.code-block`, o `.code-block-header` leva o nome do arquivo ou da linguagem (e, se quiser, um botão de copiar) e o `<pre><code>` leva o código. O fundo é sempre escuro. Escape `<`, `>` e `&` no código (`&lt;`, `&gt;`, `&amp;`). Para código no meio da frase, use só `<code>`. As cores de sintaxe vêm das classes `tok-*` que o `@tupik/pages/highlight` gera (`tok-keyword`, `tok-string`, `tok-comment`...), com contraste nos dois temas.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="code-block">
  <div class="code-block-header"><span>reminder.js</span><span>JavaScript</span></div>
  <pre><code>const days = 3;
sendReminder({ channel: 'whatsapp', daysBefore: days });</code></pre>
</div>`,
            `
<div class="code-block">
  <div class="code-block-header"><span>lembrete.js</span><span>JavaScript</span></div>
  <pre><code>const dias = 3;
enviarLembrete({ canal: 'whatsapp', antecedencia: dias });</code></pre>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'quote',
      title: l('Highlighted quote', 'Citação de destaque'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'The `.quote` is for a testimonial or a featured line, larger than the `blockquote` in `.prose`. Put the text in a `<blockquote>` and the author in a `<figcaption>` or a `.person` after it. Inside running text, prefer the plain `blockquote` of `.prose`.',
            '`.quote` é para depoimento ou frase em destaque, maior que o `blockquote` do `.prose`. Ponha o texto em `<blockquote>` e a autoria numa `<figcaption>` ou `.person` depois dele. Dentro de texto corrido, prefira o `blockquote` simples do `.prose`.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<figure class="quote max-w-2xl">
  <blockquote>"Late payments dropped by half in the second month. The WhatsApp reminder did the work I used to do calling each customer."</blockquote>
  <figcaption class="person"><span class="avatar" aria-hidden="true">MA</span><span><span class="person-name block">Marina Alves</span><span class="person-meta block">Studio Lume, Curitiba</span></span></figcaption>
</figure>`,
            `
<figure class="quote max-w-2xl">
  <blockquote>"A inadimplência caiu pela metade no segundo mês. O lembrete por WhatsApp fez o trabalho que eu fazia ligando um por um."</blockquote>
  <figcaption class="person"><span class="avatar" aria-hidden="true">MA</span><span><span class="person-name block">Marina Alves</span><span class="person-meta block">Studio Lume, Curitiba</span></span></figcaption>
</figure>`,
          ),
        },
      ],
    },
    {
      id: 'icons',
      title: l('Icons', 'Ícones'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Icons are 24x24 stroke SVGs with the `icon` class. They inherit the text color and the font size (`1.25em`). Fix the size with `icon-sm` (16px) or `icon-lg` (24px), and fill solid shapes (a star, a dot) with `icon-fill`. Inside `btn`, `alert`, `sidebar-link` and `menu-item`, the component already sets the size.\n\nThe full set, with the SVG content of each icon ready to copy, is on the [Icons](/ui/docs/icons/) page. Here are 12 of the most used:',
            'Ícones são SVG de traço na grade 24x24, com a classe `icon`. Eles herdam a cor do texto e o tamanho da fonte (`1.25em`). Fixe o tamanho com `icon-sm` (16px) ou `icon-lg` (24px) e preencha formas cheias com `icon-fill` (estrela, ponto). Dentro de `btn`, `alert`, `sidebar-link` e `menu-item` o componente já ajusta o tamanho.\n\nA lista completa, com o conteúdo de cada SVG para copiar, fica na página [Ícones](/ui/docs/icons/). Aqui estão 12 dos mais usados:',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: `
<div class="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-6 w-full">
  ${iconGrid}
</div>`,
        },
        {
          kind: 'md',
          text: l(
            'Accessibility: an icon next to text takes `aria-hidden="true"`. An icon alone inside a button or link needs an `aria-label` on the button (`<button aria-label="Delete invoice">`). An icon that carries meaning without nearby text (an alert) needs an alternative text close by.',
            'Acessibilidade: ícone ao lado de texto leva `aria-hidden="true"`. Ícone sozinho dentro de botão ou link exige `aria-label` no botão (`<button aria-label="Excluir cobrança">`). Ícone que carrega sentido sem texto por perto (um alerta) precisa de um texto alternativo próximo.',
          ),
        },
      ],
    },
    accordionExclusiveSection,
    diffSection,
    copySection,
    {
      id: 'rules',
      title: l('Rules', 'Regras'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            - Running text always sits inside \`.prose\` (or in a column up to \`68ch\`). Lines of 100+ characters tire the reader.
            - One \`<h1>\` per page. Do not skip levels: after \`h2\` comes \`h3\`, never \`h4\`. Choose the level by the structure and the size by the class (\`title\`, \`headline\`), not the other way around.
            - Link text names the destination: "see the March report", not "click here" or a bare "learn more".
            - Links inside text keep their underline. Do not turn a link gray.
            - An FAQ is an \`.accordion\` with \`<details>\`, not JavaScript buttons. Put the most common questions first and answer in up to 3 sentences.
            - Inline code uses \`<code>\`; shortcuts use \`<kbd>\`; more than one line uses \`.code-block\`.
            - Every decorative icon takes \`aria-hidden="true"\`; an icon alone in a button takes an \`aria-label\` on the button.
            - Do not build spacing with \`<br>\`. \`.prose\` and \`.stack\` already handle the vertical rhythm.
            - Use \`.divider\` to separate options ("or"), and \`<hr>\` to change topic inside a text.
            `,
            `
            - Texto corrido sempre dentro de \`.prose\` (ou em coluna de até \`68ch\`). Linhas de 100+ caracteres cansam a leitura.
            - Uma só \`<h1>\` por página. Não pule níveis: depois de \`h2\` vem \`h3\`, nunca \`h4\`. Escolha o nível pela estrutura e o tamanho pela classe (\`title\`, \`headline\`), não o contrário.
            - Texto do link diz o destino: "ver o relatório de março", não "clique aqui" nem "saiba mais" solto.
            - Links dentro de texto mantêm o sublinhado. Não troque a cor de um link por cinza.
            - FAQ é \`.accordion\` com \`<details>\`, não botões com JavaScript. Coloque as perguntas mais comuns primeiro e responda em até 3 frases.
            - Código em linha usa \`<code>\`; atalhos usam \`<kbd>\`; mais de uma linha usa \`.code-block\`.
            - Todo ícone decorativo leva \`aria-hidden="true"\`; ícone sozinho num botão leva \`aria-label\` no botão.
            - Não monte o texto com \`<br>\` para criar espaço. O \`.prose\` e o \`.stack\` já cuidam do ritmo vertical.
            - Use \`.divider\` para separar opções ("ou"), e \`<hr>\` para trocar de assunto dentro de um texto.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
