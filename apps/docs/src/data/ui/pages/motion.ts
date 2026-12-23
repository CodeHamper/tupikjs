import { l } from '../../i18n';
import type { UiDocPage } from '../types';
import { uiCdn } from '../shared';

const page: UiDocPage = {
  slug: 'motion',
  group: 'motion',
  order: 1,
  title: l('Motion', 'Animação'),
  description: l(
    'Entrances, scroll effects and micro-interactions as attributes and classes, with reduced motion built in.',
    'Entradas, efeitos de scroll e microinterações em forma de atributos e classes, com movimento reduzido já tratado.',
  ),
  sections: [
    {
      id: 'overview',
      title: l('Overview', 'Visão geral'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Motion is optional. Install \`@tupik/ui-motion\` and add one attribute to say what should move. Nothing needs a script to show: the content is there before any animation runs.

            Below, the three cards fade up one after another as they reach the screen.
            `,
            `
            Movimento é opcional. Instale o \`@tupik/ui-motion\` e adicione um atributo para dizer o que deve se mover. Nada precisa de script para aparecer: o conteúdo já está na tela antes de qualquer animação.

            Abaixo, os três cartões sobem um após o outro, conforme entram na tela.
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="grid-auto" style="--min: 12rem" data-stagger="fade-up">
  <div class="card card-body">
    <p class="card-title">Faster to ship</p>
    <p class="card-description">One attribute per effect. No animation code to maintain.</p>
  </div>
  <div class="card card-body">
    <p class="card-title">Calm by default</p>
    <p class="card-description">Short distances and soft easing. Nothing bounces unless you ask.</p>
  </div>
  <div class="card card-body">
    <p class="card-title">Safe for everyone</p>
    <p class="card-description">Movement turns off for people who asked their system to reduce it.</p>
  </div>
</div>`,
            `
<div class="grid-auto" data-stagger="fade-up">
  <div class="card card-body">
    <p class="card-title">Mais rápido de entregar</p>
    <p class="card-description">Um atributo por efeito. Sem código de animação para manter.</p>
  </div>
  <div class="card card-body">
    <p class="card-title">Calmo por padrão</p>
    <p class="card-description">Distâncias curtas e curvas suaves. Nada quica, a não ser que você peça.</p>
  </div>
  <div class="card card-body">
    <p class="card-title">Seguro para todos</p>
    <p class="card-description">O movimento desliga para quem pediu ao sistema para reduzi-lo.</p>
  </div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'install',
      title: l('Install', 'Instalação'),
      blocks: [
        {
          kind: 'code',
          lang: 'bash',
          title: l('npm', 'npm'),
          code: 'npm install @tupik/ui @tupik/ui-motion',
        },
        {
          kind: 'code',
          lang: 'html',
          title: l('Without a build step', 'Sem build'),
          code: `<link rel="stylesheet" href="${uiCdn('ui.min.css')}" />
<link rel="stylesheet" href="${uiCdn('motion.min.css')}" />
<script src="${uiCdn('motion.js')}" defer></script>`,
        },
        {
          kind: 'md',
          text: l(
            'Load `motion.css` after `ui.css`, or let it declare the layers itself: the order is the same either way. Without the script, entrances and scroll effects still show their final state, and the CSS-only effects keep working. Counters, text reveal, the marquee, the tilt, and stagger on children that have no `data-motion` need the script.',
            'Carregue o `motion.css` depois do `ui.css`, ou deixe que ele declare as camadas sozinho: a ordem é a mesma. Sem o script, as entradas e os efeitos de scroll mostram o estado final, e os efeitos só de CSS continuam funcionando. Contadores, texto por palavra, marquee, inclinação e stagger em filhos sem `data-motion` precisam do script.',
          ),
        },
      ],
    },
    {
      id: 'principles',
      title: l('Principles', 'Princípios'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            - **One effect per area.** A page can have a headline reveal, a stagger of cards and a counter. Not all of them at once on the same block.
            - **Movement explains, it does not decorate.** Use it when something enters, changes or responds to the person.
            - **Short and soft.** Entrances take 600 to 800 milliseconds with an ease-out curve. Loops are slow (6 seconds or more).
            - **Content first.** Text and numbers are in the HTML. Scripts only change how they arrive.
            `,
            `
            - **Um efeito por área.** Uma página pode ter a entrada do título, um stagger de cards e um contador. Não todos juntos no mesmo bloco.
            - **Movimento explica, não enfeita.** Use quando algo entra, muda ou responde à pessoa.
            - **Curto e suave.** Entradas levam de 600 a 800 milissegundos com curva de desaceleração. Loops são lentos (6 segundos ou mais).
            - **Conteúdo primeiro.** Texto e números já estão no HTML. O script só muda como eles chegam.
            `,
          ),
        },
      ],
    },
    {
      id: 'reduced-motion',
      title: l('Reduced motion', 'Movimento reduzido'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            When a person turns on "reduce motion" in their system, the library changes what it does:

            | Effect | Under reduced motion |
            | --- | --- |
            | Entrances (\`data-motion\`) | Plain fade, no movement, scale or blur. |
            | Stagger | Same fade, no delay between items. |
            | Scroll reveal and scale | Plain fade. |
            | Parallax, marquee, typewriter, float, pulse | Off. The marquee becomes a row you can scroll. |
            | Counters | Show the final number at once. |
            | Page transitions | Cross-fade without moving elements. |

            The reading progress bar stays, because it shows where you are on the page.

            > Reduced motion is respected by default. You do not need to write a media query to keep these effects safe.
            `,
            `
            Quando a pessoa liga "reduzir movimento" no sistema, a biblioteca muda o que faz:

            | Efeito | Com movimento reduzido |
            | --- | --- |
            | Entradas (\`data-motion\`) | Fade simples, sem movimento, escala ou desfoque. |
            | Stagger | O mesmo fade, sem atraso entre os itens. |
            | Revelar e escala ao rolar | Fade simples. |
            | Parallax, marquee, máquina de escrever, flutuar, pulso | Desligados. O marquee vira uma linha que dá para rolar. |
            | Contadores | Mostram o número final de uma vez. |
            | Transições entre páginas | Cross-fade sem mover elementos. |

            A barra de progresso da leitura continua, porque mostra onde você está na página.

            > O movimento reduzido já é respeitado por padrão. Você não precisa escrever media query para manter estes efeitos seguros.
            `,
          ),
        },
      ],
    },
    {
      id: 'how-it-works',
      title: l('How it works', 'Como funciona'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            The script marks \`<html class="tk-motion">\`. Only then do entrances hide their elements before they reveal. Without it, everything is visible from the first paint.

            Entrances reveal when they reach the screen and add the class \`is-visible\`. \`@tupik/ui-motion\` is the only owner of entrances; \`@tupik/ui\` observes nothing for this.
            `,
            `
            O script marca \`<html class="tk-motion">\`. Só então as entradas escondem os elementos antes de revelá-los. Sem ele, tudo fica visível desde a primeira pintura.

            As entradas aparecem quando chegam à tela e recebem a classe \`is-visible\`. O \`@tupik/ui-motion\` é o único dono das entradas; o \`@tupik/ui\` não observa nada para isso.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
