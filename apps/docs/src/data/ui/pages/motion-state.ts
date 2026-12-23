import { l, type Localized } from '../../i18n';
import { icon } from '../snippets';
import type { UiDocPage } from '../types';

/** Ícones animados: cada classe com o traço que ela anima (o SVG fica inline, como o script precisa). */
const animatedIcons: readonly { cls: string; paths: string; label: Localized }[] = [
  {
    cls: 'motion-icon-ring',
    paths: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    label: l('Notifications', 'Notificações'),
  },
  {
    cls: 'motion-icon-spin',
    paths: '<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/>',
    label: l('Refresh', 'Atualizar'),
  },
  {
    cls: 'motion-icon-bounce',
    paths: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    label: l('Download', 'Baixar'),
  },
  {
    cls: 'motion-icon-nudge',
    paths: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    label: l('Next', 'Próximo'),
  },
  {
    cls: 'motion-icon-draw',
    paths: '<path d="M20 6 9 17l-5-5"/>',
    label: l('Saved', 'Salvo'),
  },
];

const iconButtons = (lang: 'en' | 'pt'): string =>
  animatedIcons
    .map((item) => `  <button class="btn" type="button">${icon(item.paths, `icon ${item.cls}`)}${item.label[lang]}</button>`)
    .join('\n');

const page: UiDocPage = {
  slug: 'motion-state',
  group: 'motion',
  order: 6,
  title: l('State and icon effects', 'Efeitos de estado e ícones'),
  description: l(
    'Odometer counters, a sliding mark for tabs and segmented controls, and icons that move when you point at them.',
    'Contadores em odômetro, uma marca que desliza entre abas e controles segmentados, e ícones que se mexem quando o ponteiro passa por eles.',
  ),
  sections: [
    {
      id: 'odometer',
      title: l('Odometer', 'Odômetro'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Add `data-odometer` with the final value, and write that value as the text too, so the page shows it without the script. When the element enters the view, each digit becomes a wheel that rolls to its place, from right to left. Change the attribute later and the wheels roll to the new value. `data-count-prefix`, `data-count-suffix` and `data-count-decimals` work as they do for counters. The wheels always use the digits 0 to 9.',
            'Adicione `data-odometer` com o valor final e escreva esse valor também como texto, para a página mostrar o número sem o script. Quando o elemento entra na tela, cada dígito vira um rolo que gira até o seu lugar, da direita para a esquerda. Troque o atributo depois e os rolos vão até o novo valor. `data-count-prefix`, `data-count-suffix` e `data-count-decimals` funcionam como nos contadores. Os rolos usam sempre os dígitos de 0 a 9.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="stat-group">
  <div class="stat"><p class="stat-label">Orders</p><p class="stat-value" data-odometer="12480">12480</p><p class="stat-delta">This month</p></div>
  <div class="stat"><p class="stat-label">Visits</p><p class="stat-value" data-odometer="905317">905317</p><p class="stat-delta">This year</p></div>
</div>`,
            `
<div class="stat-group">
  <div class="stat"><p class="stat-label">Pedidos</p><p class="stat-value" data-odometer="12480">12480</p><p class="stat-delta">Neste mês</p></div>
  <div class="stat"><p class="stat-label">Visitas</p><p class="stat-value" data-odometer="905317">905317</p><p class="stat-delta">Neste ano</p></div>
</div>`,
          ),
        },
        {
          kind: 'md',
          text: l(
            'The real number stays in the text for screen readers; the wheels are hidden from them. `--motion-odometer-duration` (default `1200ms`) and `--motion-odometer-step` (default `60ms`, the delay between digits) set the timing.',
            'O número real fica no texto para os leitores de tela; os rolos ficam escondidos deles. `--motion-odometer-duration` (padrão `1200ms`) e `--motion-odometer-step` (padrão `60ms`, o atraso entre os dígitos) definem o ritmo.',
          ),
        },
      ],
    },
    {
      id: 'indicator',
      title: l('Sliding indicator', 'Indicador deslizante'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Add `.motion-indicator` to `.tabs`, to `.tabs.tabs-pills` or to `.segmented`. One mark slides under the selected option when you click, press a key or resize the window. It follows `aria-selected="true"`, `aria-pressed="true"` or the checked radio, and options added later are picked up too. A radio checked from code fires no event: dispatch `change` on it so the mark follows.',
            'Adicione `.motion-indicator` a `.tabs`, a `.tabs.tabs-pills` ou a `.segmented`. Uma marca desliza sob a opção escolhida quando você clica, pressiona uma tecla ou redimensiona a janela. Ela segue `aria-selected="true"`, `aria-pressed="true"` ou o rádio marcado, e as opções adicionadas depois também são reconhecidas. Um rádio marcado pelo código não dispara evento: dispare um `change` nele para a marca acompanhar.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div data-tabs>
  <div class="tabs tabs-pills motion-indicator" role="tablist" aria-label="Report period">
    <button class="tab" role="tab" id="ind-day" aria-selected="true" aria-controls="ind-panel-day" type="button">Day</button>
    <button class="tab" role="tab" id="ind-week" aria-selected="false" aria-controls="ind-panel-week" type="button">Week</button>
    <button class="tab" role="tab" id="ind-month" aria-selected="false" aria-controls="ind-panel-month" type="button">Month</button>
  </div>
  <div id="ind-panel-day" role="tabpanel" aria-labelledby="ind-day" tabindex="0"><p>Today: 42 orders.</p></div>
  <div id="ind-panel-week" role="tabpanel" aria-labelledby="ind-week" tabindex="0" hidden><p>This week: 310 orders.</p></div>
  <div id="ind-panel-month" role="tabpanel" aria-labelledby="ind-month" tabindex="0" hidden><p>This month: 1204 orders.</p></div>
</div>
<div class="segmented motion-indicator" role="radiogroup" aria-label="View" style="margin-top: 1.5rem">
  <label><input type="radio" name="ind-view" checked /><span>List</span></label>
  <label><input type="radio" name="ind-view" /><span>Calendar</span></label>
  <label><input type="radio" name="ind-view" /><span>Board</span></label>
</div>`,
            `
<div data-tabs>
  <div class="tabs tabs-pills motion-indicator" role="tablist" aria-label="Período do relatório">
    <button class="tab" role="tab" id="ind-day" aria-selected="true" aria-controls="ind-panel-day" type="button">Dia</button>
    <button class="tab" role="tab" id="ind-week" aria-selected="false" aria-controls="ind-panel-week" type="button">Semana</button>
    <button class="tab" role="tab" id="ind-month" aria-selected="false" aria-controls="ind-panel-month" type="button">Mês</button>
  </div>
  <div id="ind-panel-day" role="tabpanel" aria-labelledby="ind-day" tabindex="0"><p>Hoje: 42 pedidos.</p></div>
  <div id="ind-panel-week" role="tabpanel" aria-labelledby="ind-week" tabindex="0" hidden><p>Esta semana: 310 pedidos.</p></div>
  <div id="ind-panel-month" role="tabpanel" aria-labelledby="ind-month" tabindex="0" hidden><p>Este mês: 1204 pedidos.</p></div>
</div>
<div class="segmented motion-indicator" role="radiogroup" aria-label="Visão" style="margin-top: 1.5rem">
  <label><input type="radio" name="ind-view" checked /><span>Lista</span></label>
  <label><input type="radio" name="ind-view" /><span>Calendário</span></label>
  <label><input type="radio" name="ind-view" /><span>Quadro</span></label>
</div>`,
          ),
        },
        {
          kind: 'md',
          text: l(
            'The mark is set up only when motion is allowed. `--motion-indicator-duration` (default `380ms`) sets the slide. The script writes `--motion-indicator-x`, `-y`, `-w` and `-h`, so you can style the mark through those variables if you need to.',
            'A marca só é montada quando o movimento é permitido. `--motion-indicator-duration` (padrão `380ms`) define o deslize. O script grava `--motion-indicator-x`, `-y`, `-w` e `-h`, então você pode estilizar a marca por essas variáveis, se precisar.',
          ),
        },
      ],
    },
    {
      id: 'icons',
      title: l('Animated icons', 'Ícones animados'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Put one class on the \`svg.icon\`. The animation plays once when the icon, or an interactive parent (\`a\`, \`button\`, \`label\`, \`summary\`, \`[role="button"]\` or any element with \`.motion-icon-host\`), is hovered or focused with the keyboard. Use \`.motion-icon-host\` on a card or a list row that works as a trigger.

            | Class | Effect |
            | --- | --- |
            | \`.motion-icon-ring\` | Swings like a bell. |
            | \`.motion-icon-spin\` | One full turn, for refresh or settings. |
            | \`.motion-icon-bounce\` | Hops up twice. |
            | \`.motion-icon-nudge\` | Moves forward, for arrows. |
            | \`.motion-icon-draw\` | Draws the stroke from start to end. |
            `,
            `
            Coloque uma classe no \`svg.icon\`. A animação toca uma vez quando o ícone, ou um pai interativo (\`a\`, \`button\`, \`label\`, \`summary\`, \`[role="button"]\` ou qualquer elemento com \`.motion-icon-host\`), recebe o ponteiro ou o foco pelo teclado. Use \`.motion-icon-host\` num cartão ou numa linha de lista que funciona como gatilho.

            | Classe | Efeito |
            | --- | --- |
            | \`.motion-icon-ring\` | Balança como um sino. |
            | \`.motion-icon-spin\` | Uma volta completa, para atualizar ou configurar. |
            | \`.motion-icon-bounce\` | Pula para cima duas vezes. |
            | \`.motion-icon-nudge\` | Avança, para setas. |
            | \`.motion-icon-draw\` | Desenha o traço do início ao fim. |
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `<div class="cluster">\n${iconButtons('en')}\n</div>`,
            `<div class="cluster">\n${iconButtons('pt')}\n</div>`,
          ),
        },
        {
          kind: 'md',
          text: l(
            'Icons from `@tupik/ui-icons` are inline shapes here. `.motion-icon-draw` needs the shapes in the page itself: with the sprite (`<use>`) the shapes live in another document, so the draw falls back to an approximate length (`--motion-icon-dash`, default `48`). Prefer inline SVG for drawn icons.',
            'Aqui, os ícones de `@tupik/ui-icons` aparecem como traços inline. `.motion-icon-draw` precisa dos traços na própria página: com o sprite (`<use>`) os traços ficam em outro documento, então o desenho usa um comprimento aproximado (`--motion-icon-dash`, padrão `48`). Para ícones que desenham o traço, prefira SVG inline.',
          ),
        },
      ],
    },
    {
      id: 'accessibility',
      title: l('Accessibility and reduced motion', 'Acessibilidade e movimento reduzido'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            - With \`prefers-reduced-motion: reduce\` the odometer shows its final value at once, the sliding mark is not set up (the selected style of the component stays), and the animated icons do nothing.
            - The odometer keeps the real number in the text for screen readers. Do not hide the text with \`display: none\` to make a counter look cleaner.
            - The sliding mark follows the selected option, not the mouse: the selected state must still be set by \`aria-selected\`, \`aria-pressed\` or \`checked\`, so keyboard and screen reader users get the same information.
            - An icon that only decorates a label stays \`aria-hidden="true"\`; an icon that is the whole button needs an \`aria-label\` on the button.
            `,
            `
            - Com \`prefers-reduced-motion: reduce\` o odômetro mostra o valor final de uma vez, a marca deslizante não é montada (continua o estilo de selecionado do próprio componente) e os ícones animados não fazem nada.
            - O odômetro mantém o número real no texto para os leitores de tela. Não esconda o texto com \`display: none\` para deixar o contador mais limpo.
            - A marca deslizante segue a opção selecionada, não o mouse: o estado de selecionado continua vindo de \`aria-selected\`, \`aria-pressed\` ou \`checked\`, então quem usa teclado e leitor de tela recebe a mesma informação.
            - Um ícone que só enfeita um rótulo fica com \`aria-hidden="true"\`; um ícone que é o botão inteiro precisa de \`aria-label\` no botão.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
