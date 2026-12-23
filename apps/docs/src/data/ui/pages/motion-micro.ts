import { l } from '../../i18n';
import type { UiDocPage } from '../types';
import { uiCdn } from '../shared';

const page: UiDocPage = {
  slug: 'motion-micro',
  group: 'motion',
  order: 4,
  title: l('Micro-interactions', 'Micro-interações'),
  description: l(
    'Logo rails, counters, text reveal, typewriter, floating and pulsing details, hover lifts, tilt and page transitions.',
    'Faixas de logos, contadores, texto que se revela, máquina de escrever, flutuação e pulso, elevação no hover, inclinação e transições entre páginas.',
  ),
  sections: [
    {
      id: 'hero',
      title: l('A hero in motion', 'Um herói em movimento'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'The pieces below are the ones you would use on a landing page: a headline that reveals word by word, a subtitle and buttons that follow, and a logo rail that never stops. Every effect is an attribute on a normal core element.',
            'As peças abaixo são as que você usaria numa landing page: um título que aparece palavra por palavra, um subtítulo e botões que vêm depois, e uma faixa de logos que não para. Cada efeito é um atributo em um elemento HTML comum.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<section class="hero hero-center">
  <div class="hero-content">
    <p class="eyebrow">New in this release</p>
    <h1 data-motion-text>Ship interfaces that feel alive, without writing animation code</h1>
    <p class="lead" data-motion="fade-up" data-motion-delay="250">Entrances, counters and scroll effects as attributes. Reduced motion is respected by default.</p>
    <div class="hero-actions" data-motion="fade-up" data-motion-delay="400">
      <a class="btn btn-primary btn-lg" href="/ui/docs/motion-entrances/">Start with entrances</a>
      <a class="btn btn-lg" href="#marquee">See the logo rail</a>
    </div>
  </div>
</section>`,
            `
<section class="hero hero-center">
  <div class="hero-content">
    <p class="eyebrow">Novidade nesta versão</p>
    <h1 data-motion-text>Interfaces vivas, sem escrever código de animação</h1>
    <p class="lead" data-motion="fade-up" data-motion-delay="250">Entradas, contadores e efeitos de scroll como atributos. O movimento reduzido é respeitado por padrão.</p>
    <div class="hero-actions" data-motion="fade-up" data-motion-delay="400">
      <a class="btn btn-primary btn-lg" href="/ui/docs/motion-entrances/">Começar com as entradas</a>
      <a class="btn btn-lg" href="#marquee">Ver a faixa de logos</a>
    </div>
  </div>
</section>`,
          ),
        },
      ],
    },
    {
      id: 'marquee',
      title: l('Marquee', 'Marquee'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            A row that scrolls forever. Wrap a \`.motion-marquee-track\` in \`.motion-marquee\`, put the items inside the track, and the script copies them once as \`aria-hidden\` duplicates. The row pauses on hover and when it leaves the screen.

            Put enough items to cover twice the width of the container. \`data-reverse\` changes direction; \`--motion-marquee-duration\` changes the speed.
            `,
            `
            Uma faixa que rola sem parar. Envolva um \`.motion-marquee-track\` em \`.motion-marquee\`, coloque os itens dentro da faixa, e o script copia os itens uma vez como duplicatas com \`aria-hidden\`. A faixa pausa no hover e quando sai da tela.

            Coloque itens suficientes para cobrir o dobro da largura do contêiner. \`data-reverse\` inverte o sentido; \`--motion-marquee-duration\` muda a velocidade.
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="motion-marquee">
  <div class="motion-marquee-track">
    <span class="badge badge-outline">Northwind</span>
    <span class="badge badge-outline">Lumen Studio</span>
    <span class="badge badge-outline">Pioneer Labs</span>
    <span class="badge badge-outline">Harbor &amp; Co</span>
    <span class="badge badge-outline">Atlas Care</span>
    <span class="badge badge-outline">Cobalt Health</span>
  </div>
</div>
<div class="motion-marquee" data-reverse style="--motion-marquee-duration: 45s; margin-top: 1rem">
  <div class="motion-marquee-track">
    <span class="badge badge-outline">Design partners</span>
    <span class="badge badge-outline">Open source</span>
    <span class="badge badge-outline">Built on HTML</span>
    <span class="badge badge-outline">Accessible by default</span>
  </div>
</div>`,
            `
<div class="motion-marquee">
  <div class="motion-marquee-track">
    <span class="badge badge-outline">Northwind</span>
    <span class="badge badge-outline">Lumen Studio</span>
    <span class="badge badge-outline">Pioneer Labs</span>
    <span class="badge badge-outline">Harbor &amp; Co</span>
    <span class="badge badge-outline">Atlas Care</span>
    <span class="badge badge-outline">Cobalt Health</span>
  </div>
</div>
<div class="motion-marquee" data-reverse style="--motion-marquee-duration: 45s; margin-top: 1rem">
  <div class="motion-marquee-track">
    <span class="badge badge-outline">Parceiros de design</span>
    <span class="badge badge-outline">Código aberto</span>
    <span class="badge badge-outline">Feito em HTML</span>
    <span class="badge badge-outline">Acessível por padrão</span>
  </div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'word-blur',
      title: l('Word reveal with blur', 'Revelar palavras com desfoque'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Use `data-motion-text="blur"` on a headline to reveal it word by word, and each word also comes into focus from a blur. `--motion-word-blur` sets the amount (default `8px`) and `--motion-word-step` the delay between words (default `60ms`). Inner markup such as `<strong>` or a link is kept. Keep it for short headlines: screen readers that read word by word can announce it one word at a time.',
            'Use `data-motion-text="blur"` num título para revelá-lo palavra por palavra, e cada palavra também entra em foco a partir de um desfoque. `--motion-word-blur` define a intensidade (padrão `8px`) e `--motion-word-step` o atraso entre as palavras (padrão `60ms`). A marcação interna, como `<strong>` ou um link, é mantida. Use em títulos curtos: leitores de tela que leem palavra por palavra podem anunciá-la uma de cada vez.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<h2 class="headline" data-motion-text="blur">Every word comes into <strong>focus</strong>, one after the other</h2>`,
            `
<h2 class="headline" data-motion-text="blur">Cada palavra entra em <strong>foco</strong>, uma depois da outra</h2>`,
          ),
        },
      ],
    },
    {
      id: 'counters',
      title: l('Counters', 'Contadores'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Use `data-count-to` with the final number. The number counts up when it is visible and is formatted for the element\'s language: `1,284` in English, `1.284` in Portuguese. Use `data-count-prefix`, `data-count-suffix`, `data-count-decimals` and `data-count-duration` (default `1600`). The HTML already holds the final value, so the page reads correctly without the script.',
            'Use `data-count-to` com o número final. O número começa a contar quando fica visível e é formatado para o idioma do elemento: `1.284` em português, `1,284` em inglês. Use `data-count-prefix`, `data-count-suffix`, `data-count-decimals` e `data-count-duration` (padrão `1600`). O HTML já traz o valor final, então a página fica correta sem o script.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="stat-group">
  <div class="stat"><p class="stat-label">Teams</p><p class="stat-value" data-count-to="12400" data-count-suffix="+">12,400+</p><p class="stat-delta">Across 40 countries</p></div>
  <div class="stat"><p class="stat-label">Uptime</p><p class="stat-value" data-count-to="99.98" data-count-decimals="2" data-count-suffix="%">99.98%</p><p class="stat-delta">Last 12 months</p></div>
  <div class="stat"><p class="stat-label">Revenue processed</p><p class="stat-value" data-count-to="3800000" data-count-prefix="$">$3,800,000</p><p class="stat-delta">This year</p></div>
</div>`,
            `
<div class="stat-group">
  <div class="stat"><p class="stat-label">Equipes</p><p class="stat-value" data-count-to="12400" data-count-suffix="+">12.400+</p><p class="stat-delta">Em 40 países</p></div>
  <div class="stat"><p class="stat-label">Disponibilidade</p><p class="stat-value" data-count-to="99.98" data-count-decimals="2" data-count-suffix="%">99,98%</p><p class="stat-delta">Últimos 12 meses</p></div>
  <div class="stat"><p class="stat-label">Receita processada</p><p class="stat-value" data-count-to="3800000" data-count-prefix="R$ ">R$ 3.800.000</p><p class="stat-delta">Neste ano</p></div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'text-effects',
      title: l('Text effects', 'Efeitos de texto'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            | Attribute or class | Effect |
            | --- | --- |
            | \`data-motion-text\` | Reveals the text word by word. Needs the script. Inline markup inside it is replaced by plain words. |
            | \`.motion-typewriter\` | Types the line once and leaves a blinking caret. Set \`--motion-chars\` to the number of characters. CSS only. |
            | \`.motion-float\` | Gentle up and down loop for icons and illustrations. |
            | \`.motion-pulse\` | A ring that opens behind the element, for live status and the one call to action that matters. |
            `,
            `
            | Atributo ou classe | Efeito |
            | --- | --- |
            | \`data-motion-text\` | Revela o texto palavra por palavra. Precisa do script. Marcação interna vira texto simples. |
            | \`.motion-typewriter\` | Digita a linha uma vez e deixa um cursor piscando. Defina \`--motion-chars\` com o número de caracteres. Só CSS. |
            | \`.motion-float\` | Subida e descida suave em loop, para ícones e ilustrações. |
            | \`.motion-pulse\` | Um anel que se abre atrás do elemento, para status ao vivo e para a única chamada que importa. |
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="grid-auto">
  <div class="card card-body">
    <p class="card-description">Typing</p>
    <p class="card-title motion-typewriter" style="--motion-chars: 22">Ship it, then iterate.</p>
  </div>
  <div class="card card-body">
    <p class="card-description">Live status</p>
    <p><span class="badge badge-success motion-pulse">Online</span></p>
  </div>
  <div class="card card-body">
    <p class="card-description">Floating</p>
    <span class="avatar avatar-lg motion-float" aria-hidden="true">TU</span>
  </div>
</div>
<h2 data-motion-text style="margin-top: 2rem">Words arrive one at a time, so the sentence reads as it is spoken.</h2>`,
            `
<div class="grid-auto">
  <div class="card card-body">
    <p class="card-description">Digitação</p>
    <p class="card-title motion-typewriter" style="--motion-chars: 21">Lance, depois ajuste.</p>
  </div>
  <div class="card card-body">
    <p class="card-description">Status ao vivo</p>
    <p><span class="badge badge-success motion-pulse">Online</span></p>
  </div>
  <div class="card card-body">
    <p class="card-description">Flutuando</p>
    <span class="avatar avatar-lg motion-float" aria-hidden="true">TU</span>
  </div>
</div>
<h2 data-motion-text style="margin-top: 2rem">As palavras chegam uma de cada vez, então a frase se lê enquanto é dita.</h2>`,
          ),
        },
      ],
    },
    {
      id: 'hover',
      title: l('Hover: lift and tilt', 'Hover: elevar e inclinar'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`.motion-lift` raises the element and deepens its shadow when a pointer hovers over it. `.motion-tilt` tilts toward the pointer; it needs the script and only runs with a fine pointer. Both stay still on touch screens and under reduced motion.',
            '`.motion-lift` eleva o elemento e aprofunda a sombra quando um ponteiro passa por cima. `.motion-tilt` inclina na direção do ponteiro; precisa do script e só roda com ponteiro fino. Os dois ficam parados em telas de toque e com movimento reduzido.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="grid-auto">
  <div class="card card-body motion-lift">
    <p class="card-title">Lift</p>
    <p class="card-description">Hover me. The card rises a quarter rem.</p>
  </div>
  <div class="card card-body motion-tilt">
    <p class="card-title">Tilt</p>
    <p class="card-description">Move the pointer across this card.</p>
  </div>
</div>`,
            `
<div class="grid-auto">
  <div class="card card-body motion-lift">
    <p class="card-title">Elevar</p>
    <p class="card-description">Passe o ponteiro. O card sobe um quarto de rem.</p>
  </div>
  <div class="card card-body motion-tilt">
    <p class="card-title">Inclinar</p>
    <p class="card-description">Passe o ponteiro sobre este card.</p>
  </div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'view-transitions',
      title: l('Page transitions', 'Transições entre páginas'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Page transitions are opt-in. Add the stylesheet to every page of the same site; the browser then cross-fades between pages on navigation. Elements can keep their identity across pages with a shared name.

            \`@view-transition\` applies to the whole document, so it lives in its own file, \`view-transitions.css\`, outside the layers. Browsers without support navigate as usual.
            `,
            `
            As transições entre páginas são opcionais. Adicione a folha de estilo em todas as páginas do mesmo site; o navegador então faz cross-fade entre as páginas ao navegar. Elementos podem manter a identidade entre páginas se tiverem um nome compartilhado.

            \`@view-transition\` vale para o documento inteiro, por isso fica num arquivo próprio, \`view-transitions.css\`, fora das camadas. Navegadores sem suporte navegam normalmente.
            `,
          ),
        },
        {
          kind: 'code',
          lang: 'html',
          title: l('On every page', 'Em todas as páginas'),
          code: `<link rel="stylesheet" href="${uiCdn('view-transitions.min.css')}" />

<!-- Na lista (página A) e no título da página de detalhe (página B): o mesmo nome. -->
<h2 class="motion-vt" style="--motion-vt: product-title">Blue jacket</h2>`,
        },
        {
          kind: 'md',
          text: l(
            'Each shared name appears once per page. `--motion-vt-duration` sets the length (default `360ms`). Under reduced motion the elements no longer slide between positions; the page still cross-fades.',
            'Cada nome compartilhado aparece uma vez por página. `--motion-vt-duration` define a duração (padrão `360ms`). Com movimento reduzido, os elementos não deslizam mais entre posições; a página ainda faz cross-fade.',
          ),
        },
      ],
    },
  ],
};

export default page;
