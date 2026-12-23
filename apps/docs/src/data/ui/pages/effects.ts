import { l } from '../../i18n';
import type { UiDocPage } from '../types';

const page: UiDocPage = {
  slug: 'effects',
  group: 'foundations',
  order: 6,
  title: l('Effects', 'Efeitos'),
  description: l(
    'Glass, gradient borders, light beams and decorative backgrounds. Use one per area.',
    'Vidro, bordas com gradiente, feixes de luz e fundos decorativos. Um por área.',
  ),
  sections: [
    {
      id: 'surfaces',
      title: l('Surfaces', 'Superfícies'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Surfaces that add depth without adding color. Use glass over an image or a background that has something behind it; without that, it looks like a plain card.

            | Class | What it does |
            | --- | --- |
            | \`surface-glass\` | Translucent background with blur and a light edge. Needs something behind it to show. |
            | \`border-gradient\` | Gradient only on the border; the inside keeps the surface color. |
            | \`border-beam\` | A light trail that runs around the border. For one featured item, never a list. |
            `,
            `
            Superfícies que dão profundidade sem dar cor. Use vidro sobre imagem ou fundo com algo por trás; sem isso, parece um cartão comum.

            | Classe | O que faz |
            | --- | --- |
            | \`surface-glass\` | Fundo translúcido com desfoque e uma borda de luz. Precisa de algo atrás para aparecer. |
            | \`border-gradient\` | Gradiente só na borda; o interior mantém a cor da superfície. |
            | \`border-beam\` | Um feixe de luz que percorre a borda. Para um item em destaque, nunca para uma lista. |
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="bg-mesh" style="padding: 2rem; border-radius: 1rem;">
  <div class="surface-glass" style="padding: 1.5rem; border-radius: 1rem; max-width: 22rem;">
    <p class="card-title">Glass panel</p>
    <p class="card-description">Blur and a light edge over the mesh background.</p>
  </div>
</div>
<div class="grid-auto" style="--min: 16rem; margin-top: 1.5rem;">
  <div class="card border-gradient card-body">
    <p class="card-title">Gradient border</p>
    <p class="card-description">The border carries the color, the inside stays neutral.</p>
  </div>
  <div class="card border-beam card-body">
    <p class="card-title">Border beam</p>
    <p class="card-description">Use it on one featured card per area.</p>
  </div>
</div>`,
            `
<div class="bg-mesh" style="padding: 2rem; border-radius: 1rem;">
  <div class="surface-glass" style="padding: 1.5rem; border-radius: 1rem; max-width: 22rem;">
    <p class="card-title">Painel de vidro</p>
    <p class="card-description">Desfoque e borda de luz sobre o fundo de malha.</p>
  </div>
</div>
<div class="grid-auto" style="--min: 16rem; margin-top: 1.5rem;">
  <div class="card border-gradient card-body">
    <p class="card-title">Borda com gradiente</p>
    <p class="card-description">A borda leva a cor, o interior fica neutro.</p>
  </div>
  <div class="card border-beam card-body">
    <p class="card-title">Feixe na borda</p>
    <p class="card-description">Use em um cartão em destaque por área.</p>
  </div>
</div>`,
          ),
        },
        {
          kind: 'code',
          lang: 'html',
          title: l('Glass panel and gradient border', 'Painel de vidro e borda com gradiente'),
          code: `<div class="surface-glass">…</div>\n<div class="card border-gradient card-body">…</div>`,
        },
      ],
    },
    {
      id: 'backgrounds',
      title: l('Backgrounds', 'Fundos'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Apply a background to a section or a hero, not to a list of cards. Grid and dots fade toward the canvas at the edges, so the content stays in focus.

            | Class | Use for |
            | --- | --- |
            | \`bg-grid\` | Technical or product heroes: grid lines that fade out. |
            | \`bg-dots\` | Quiet texture for a section that needs a little more than plain color. |
            | \`bg-mesh\` | Soft aurora in the brand and accent colors, for hero backgrounds. |
            | \`bg-noise\` | A fine grain over any background, to remove the flat digital look. Use it on the section, not on the page. |
            | \`glow\` | A soft halo of brand color behind a single element, such as a product image or a badge. |
            `,
            `
            Aplique o fundo em uma seção ou herói, não em uma lista de cartões. Grade e pontos somem nas bordas, em direção ao fundo, e o conteúdo continua em foco.

            | Classe | Use para |
            | --- | --- |
            | \`bg-grid\` | Heróis técnicos ou de produto: linhas de grade que somem. |
            | \`bg-dots\` | Textura discreta para uma seção que precisa de um pouco mais que cor chapada. |
            | \`bg-mesh\` | Aurora suave nas cores da marca e de destaque, para fundos de herói. |
            | \`bg-noise\` | Grão fino sobre qualquer fundo, para tirar o aspecto digital chapado. Use na seção, não na página. |
            | \`glow\` | Halo suave da cor da marca atrás de um único elemento, como a imagem do produto ou um selo. |
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="grid-auto" style="--min: 13rem;">
  <div class="card bg-grid h-40 rounded-xl"></div>
  <div class="card bg-dots h-40 rounded-xl"></div>
  <div class="card bg-noise h-40 rounded-xl"></div>
  <div class="card h-40 rounded-xl" style="display: grid; place-items: center; overflow: visible;">
    <span class="glow badge badge-brand badge-lg">Glow</span>
  </div>
</div>`,
            `
<div class="grid-auto" style="--min: 13rem;">
  <div class="card bg-grid h-40 rounded-xl"></div>
  <div class="card bg-dots h-40 rounded-xl"></div>
  <div class="card bg-noise h-40 rounded-xl"></div>
  <div class="card h-40 rounded-xl" style="display: grid; place-items: center; overflow: visible;">
    <span class="glow badge badge-brand badge-lg">Halo</span>
  </div>
</div>`,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="bg-mesh rounded-2xl p-10 text-center">
  <p class="eyebrow justify-center">New release</p>
  <h3 class="headline mt-4">Built to look <span class="text-shimmer">finished</span></h3>
</div>`,
            `
<div class="bg-mesh rounded-2xl p-10 text-center">
  <p class="eyebrow justify-center">Novidade</p>
  <h3 class="headline mt-4">Feito para parecer <span class="text-shimmer">pronto</span></h3>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'controls',
      title: l('Controls and text', 'Controles e textos'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            \`segmented\` is a single-choice control in pill form, without JavaScript: the checked option gets the raised pill. Use it for a view, a period or monthly/yearly. For tabs with panels, use \`tabs-pills\` (it has roles and panels).

            \`btn-shine\` adds one light sweep on hover; it is the only button effect that runs on every hover, so keep it on the main call to action only.
            `,
            `
            \`segmented\` é uma escolha única em forma de pílula, sem JavaScript: a opção marcada recebe a pílula elevada. Use para alternar uma visão, um período ou mensal/anual. Para abas com painéis, use \`tabs-pills\` (tem papéis e painéis).

            \`btn-shine\` acrescenta um brilho que passa quando o mouse entra; é o único efeito de botão que roda em todo hover, então use-o só na chamada principal.
            `,
          ),
        },
        {
          kind: 'example',
          html: l(
            `
<div class="segmented" role="radiogroup" aria-label="Billing">
  <label><input type="radio" name="billing-en" checked><span>Monthly</span></label>
  <label><input type="radio" name="billing-en"><span>Yearly</span></label>
</div>
<button class="btn btn-primary btn-shine">Start free</button>
<div class="divider-label" style="width: 100%;">or</div>`,
            `
<div class="segmented" role="radiogroup" aria-label="Cobrança">
  <label><input type="radio" name="billing-pt" checked><span>Mensal</span></label>
  <label><input type="radio" name="billing-pt"><span>Anual</span></label>
</div>
<button class="btn btn-primary btn-shine">Começar grátis</button>
<div class="divider-label" style="width: 100%;">ou</div>`,
          ),
        },
        {
          kind: 'code',
          lang: 'html',
          title: l('Animated border and gradient text', 'Borda animada e texto com gradiente'),
          code: `<div class="card border-beam">…</div>\n<span class="text-shimmer">Shimmering text</span>`,
        },
      ],
    },
    {
      id: 'motion',
      title: l('Motion and reduced motion', 'Movimento e redução de movimento'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Every effect above stops for people who ask for less motion (\`prefers-reduced-motion: reduce\`): the beam goes still, the shimmer turns into plain text, and the glass and gradient borders stay as they are because they are static. Overlays (dialog, popover, dropdown, toast) enter with a short transition and appear at once in that mode.

            > Do not add motion that carries information only. The state must also be visible without the animation.
            `,
            `
            Todo efeito acima é pausado para quem pede menos movimento (\`prefers-reduced-motion: reduce\`): o feixe fica parado, o texto com brilho vira texto comum, e vidro e bordas com gradiente continuam iguais porque são estáticos. Janelas sobrepostas (diálogo, popover, menu, aviso) entram com uma transição curta e aparecem de uma vez nesse modo.

            > Não coloque movimento que carrega informação sozinho. O estado também precisa aparecer sem a animação.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
