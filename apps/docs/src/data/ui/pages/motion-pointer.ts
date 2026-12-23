import { l, type Localized } from '../../i18n';
import type { UiDocPage, UiSection } from '../types';

/**
 * Efeitos de ponteiro (@tupik/ui-motion): cada um vira uma seção com texto e exemplo.
 * Só com mouse ou caneta; com movimento reduzido não fazem nada.
 */
interface PointerEffect {
  id: string;
  title: Localized;
  text: Localized;
  html: Localized;
}

const effects: readonly PointerEffect[] = [
  {
    id: 'spotlight',
    title: l('Spotlight', 'Holofote'),
    text: l(
      'Add `.motion-spotlight` to a card or panel. A soft light follows the pointer, under the content. `--motion-spotlight-color` sets the color, `--motion-spotlight-size` the radius (default `22rem`) and `--motion-spotlight-strength` the intensity (default `14%`). The second card below is stronger.',
      'Adicione `.motion-spotlight` a um cartão ou painel. Uma luz suave segue o ponteiro, por baixo do conteúdo. `--motion-spotlight-color` define a cor, `--motion-spotlight-size` o raio (padrão `22rem`) e `--motion-spotlight-strength` a intensidade (padrão `14%`). O segundo cartão abaixo é mais forte.',
    ),
    html: l(
      `
<div class="grid gap-4 md:grid-cols-2">
  <div class="card card-body motion-spotlight">
    <p class="card-title">Soft light</p>
    <p class="card-description">Move the pointer over this card.</p>
  </div>
  <div class="card card-body motion-spotlight" style="--motion-spotlight-strength: 22%">
    <p class="card-title">Stronger light</p>
    <p class="card-description">Same effect, with a higher strength.</p>
  </div>
</div>`,
      `
<div class="grid gap-4 md:grid-cols-2">
  <div class="card card-body motion-spotlight">
    <p class="card-title">Luz suave</p>
    <p class="card-description">Passe o ponteiro sobre este card.</p>
  </div>
  <div class="card card-body motion-spotlight" style="--motion-spotlight-strength: 22%">
    <p class="card-title">Luz mais forte</p>
    <p class="card-description">O mesmo efeito, com mais intensidade.</p>
  </div>
</div>`,
    ),
  },
  {
    id: 'glow',
    title: l('Glowing border', 'Borda que acende'),
    text: l(
      'Add `.motion-glow` to get a border that lights up on the side nearest the pointer. Combine it with `.motion-spotlight` on the same card for a light inside and a border outside. `--motion-glow-color`, `--motion-glow-width` (default `1.5px`) and `--motion-glow-size` (default `12rem`) tune it.',
      'Adicione `.motion-glow` para ter uma borda que acende no lado mais próximo do ponteiro. Combine com `.motion-spotlight` no mesmo cartão para ter luz por dentro e borda por fora. `--motion-glow-color`, `--motion-glow-width` (padrão `1.5px`) e `--motion-glow-size` (padrão `12rem`) ajustam o efeito.',
    ),
    html: l(
      `
<div class="grid gap-4 md:grid-cols-2">
  <div class="card card-body motion-glow">
    <p class="card-title">Border only</p>
    <p class="card-description">The edge lights up near the pointer.</p>
  </div>
  <div class="card card-body motion-glow motion-spotlight">
    <p class="card-title">Border and light</p>
    <p class="card-description">Both effects on one card.</p>
  </div>
</div>`,
      `
<div class="grid gap-4 md:grid-cols-2">
  <div class="card card-body motion-glow">
    <p class="card-title">Só a borda</p>
    <p class="card-description">A borda acende perto do ponteiro.</p>
  </div>
  <div class="card card-body motion-glow motion-spotlight">
    <p class="card-title">Borda e luz</p>
    <p class="card-description">Os dois efeitos no mesmo card.</p>
  </div>
</div>`,
    ),
  },
  {
    id: 'focus',
    title: l('Focus cards', 'Cards em foco'),
    text: l(
      'Put `.motion-focus` on a grid with one card per direct child. Hovering a card dims and blurs its siblings. With the keyboard, focusing something inside a card does the same, so the effect is not only for the mouse. `--motion-focus-opacity` (default `0.5`) and `--motion-focus-blur` (default `2px`) set the strength. It uses `:has()`; browsers without it show the grid as usual.',
      'Coloque `.motion-focus` numa grade com um cartão por filho direto. Ao passar o ponteiro sobre um cartão, os outros cartões escurecem e desfocam. Com o teclado, focar algo dentro de um cartão faz o mesmo, então o efeito não é só para o mouse. `--motion-focus-opacity` (padrão `0.5`) e `--motion-focus-blur` (padrão `2px`) definem a intensidade. Usa `:has()`; navegadores sem esse suporte mostram a grade normalmente.',
    ),
    html: l(
      `
<div class="grid gap-4 md:grid-cols-3 motion-focus">
  <div class="card card-body">
    <p class="card-title">Plan A</p>
    <p class="card-description">Hover me, or tab into a card.</p>
  </div>
  <div class="card card-body">
    <p class="card-title">Plan B</p>
    <p class="card-description">The others step back.</p>
  </div>
  <div class="card card-body">
    <p class="card-title">Plan C</p>
    <p class="card-description">One card stays in focus.</p>
  </div>
</div>`,
      `
<div class="grid gap-4 md:grid-cols-3 motion-focus">
  <div class="card card-body">
    <p class="card-title">Plano A</p>
    <p class="card-description">Passe o ponteiro, ou use Tab para entrar num card.</p>
  </div>
  <div class="card card-body">
    <p class="card-title">Plano B</p>
    <p class="card-description">Os outros recuam.</p>
  </div>
  <div class="card card-body">
    <p class="card-title">Plano C</p>
    <p class="card-description">Um card fica em foco.</p>
  </div>
</div>`,
    ),
  },
  {
    id: 'magnetic',
    title: l('Magnetic button', 'Botão magnético'),
    text: l(
      'Put `.motion-magnetic` on a wrapper around the button, not on the button: the wrapper drifts toward the pointer and springs back on leave, and the button keeps its own hover styles. `data-magnetic-strength` goes from `0` to `1` (default `0.3`, values outside that range are clamped). The drift stops at 16px.',
      'Coloque `.motion-magnetic` num wrapper em volta do botão, não no botão: o wrapper se desloca em direção ao ponteiro e volta ao sair, e o botão mantém os próprios estilos de hover. `data-magnetic-strength` vai de `0` a `1` (padrão `0.3`; valores fora da faixa são limitados). O deslocamento é limitado a 16px.',
    ),
    html: l(
      `
<div class="cluster">
  <span class="motion-magnetic" data-magnetic-strength="0.4"><a class="btn btn-primary btn-lg" href="#magnetic">Start free</a></span>
  <span class="motion-magnetic"><a class="btn btn-lg" href="#magnetic">Read the docs</a></span>
</div>`,
      `
<div class="cluster">
  <span class="motion-magnetic" data-magnetic-strength="0.4"><a class="btn btn-primary btn-lg" href="#magnetic">Começar grátis</a></span>
  <span class="motion-magnetic"><a class="btn btn-lg" href="#magnetic">Ler a documentação</a></span>
</div>`,
    ),
  },
];

const effectSections: readonly UiSection[] = effects.map((effect) => ({
  id: effect.id,
  title: effect.title,
  blocks: [
    { kind: 'md', text: effect.text },
    { kind: 'example', layout: 'block', html: effect.html },
  ],
}));

const page: UiDocPage = {
  slug: 'motion-pointer',
  group: 'motion',
  order: 5,
  title: l('Pointer effects', 'Efeitos de ponteiro'),
  description: l(
    'A light that follows the mouse, a border that glows, focus cards and magnetic buttons. Mouse and pen only.',
    'Uma luz que segue o mouse, uma borda que acende, cartões em foco e botões magnéticos. Funciona só com mouse e caneta.',
  ),
  sections: [
    {
      id: 'how-it-works',
      title: l('How they work', 'Como funcionam'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Pointer effects run only on devices with a mouse or pen (\`(hover: hover) and (pointer: fine)\`). On touch screens the element looks as if the effect was not there, and nothing is lost. The script adds one delegated \`pointermove\` listener for the whole page, and only when one of these classes exists. It writes \`--motion-x\` and \`--motion-y\` in pixels, at most once per frame, and sets \`data-pointer\` while the pointer is over the element. The drawing is CSS.

            Spotlight and glow draw with \`::before\` and \`::after\`, so do not put them on an element that already uses those pseudo-elements (for example \`glow\` or \`border-beam\` from \`@tupik/ui\`).
            `,
            `
            Os efeitos de ponteiro rodam só em dispositivos com mouse ou caneta (\`(hover: hover) and (pointer: fine)\`). Em telas de toque o elemento aparece como se o efeito não existisse, sem perda de conteúdo. O script adiciona um único listener \`pointermove\` delegado para a página inteira, e só quando uma dessas classes existe. Ele grava \`--motion-x\` e \`--motion-y\` em pixels, no máximo uma vez por quadro, e marca \`data-pointer\` enquanto o ponteiro está sobre o elemento. O desenho é feito pelo CSS.

            Holofote e borda desenham com \`::before\` e \`::after\`, então não os coloque num elemento que já usa esses pseudo-elementos (por exemplo \`glow\` ou \`border-beam\` do \`@tupik/ui\`).
            `,
          ),
        },
      ],
    },
    ...effectSections,
    {
      id: 'accessibility',
      title: l('Accessibility and reduced motion', 'Acessibilidade e movimento reduzido'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            - With \`prefers-reduced-motion: reduce\` the four effects do nothing: the light, the border, the focus dimming and the magnetic drift are all off. The content stays readable and in place.
            - The effects never hide or move the text, the links or the buttons out of reach. Keyboard focus gets the same dimming on focus cards, so the layout is the same for people who tab.
            - Do not use the effect to carry meaning. A glowing border on a selected plan must come with a label, a color or a "Selected" text too.
            - Keep the effects on decorative cards and hero buttons. A form or a long list does not need them.
            `,
            `
            - Com \`prefers-reduced-motion: reduce\` os quatro efeitos não fazem nada: a luz, a borda, o escurecimento do foco e o deslocamento magnético ficam desligados. O conteúdo continua legível e no lugar.
            - Os efeitos nunca escondem nem tiram do alcance o texto, os links ou os botões. Nos cartões em foco, o foco pelo teclado recebe o mesmo escurecimento, então a tela é igual para quem navega com Tab.
            - Não use o efeito para carregar significado. Uma borda que acende num plano escolhido precisa vir acompanhada de um rótulo, de uma cor ou do texto "Selecionado".
            - Use os efeitos em cartões decorativos e botões de destaque. Formulários e listas longas não precisam deles.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
