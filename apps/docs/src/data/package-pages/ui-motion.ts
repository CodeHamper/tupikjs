import { l } from '../i18n';
import type { PackageLanding } from './types';
import { uiCdn } from '../ui/shared';

const usage = `<link rel="stylesheet" href="${uiCdn('ui.min.css')}" />
<link rel="stylesheet" href="${uiCdn('motion.min.css')}" />
<script src="${uiCdn('motion.js')}" defer></script>

<!-- entrances and stagger are attributes -->
<h1 data-motion-text="blur">Ship the page today</h1>
<ul class="grid" data-stagger="fade-up" data-stagger-step="120">
  <li class="card motion-spotlight motion-glow">Fast</li>
  <li class="card motion-spotlight motion-glow">Typed</li>
</ul>

<!-- the final value is in the HTML, the script only animates it -->
<strong data-count-to="1200" data-count-suffix="+">1200+</strong>

<!-- content added later -->
<script>
  const handle = TupikMotion.init(document.querySelector('#new-section'));
  handle.destroy();
</script>`;

export const uiMotion: PackageLanding = {
  slug: 'ui-motion',
  name: '@tupik/ui-motion',
  icon: 'sparkle',
  tagline: l('Motion as attributes and classes: CSS first, one small script.', 'Movimento em atributos e classes: CSS primeiro, um script pequeno.'),
  title: l('Motion you write ', 'Movimento que você escreve '),
  accent: l('as markup.', 'na marcação.'),
  lead: l(
    'Entrances, stagger, scroll effects, counters, pointer effects, animated icons and page transitions. You add an attribute or a class; nobody writes animation code.',
    'Entradas, escalonamento, efeitos de rolagem, contadores, efeitos de ponteiro, ícones animados e transição de página. Você coloca um atributo ou uma classe; ninguém escreve código de animação.',
  ),
  description: l(
    'Motion for Tupik UI: entrances, stagger, scroll-driven reveals, marquee, counters, text reveal, pointer effects and view transitions in CSS with a small optional script. Respects reduced motion.',
    'Movimento do Tupik UI: entradas, escalonamento, revelação por rolagem, marquee, contadores, texto revelado, efeitos de ponteiro e transição de página em CSS com um script pequeno e opcional. Respeita movimento reduzido.',
  ),
  install: 'npm i @tupik/ui-motion',
  docs: { label: l('Read the motion docs', 'Ler a documentação'), href: '/ui/docs/motion/' },
  facts: [
    { value: l('13 KB', '13 KB'), label: l('of minified CSS', 'de CSS minificado') },
    { value: l('0', '0'), label: l('runtime dependencies', 'dependências em produção') },
    { value: l('7', '7'), label: l('entrances, from fade to blur', 'entradas, de fade a blur') },
    { value: l('1', '1'), label: l('optional script for counters and pointer', 'script opcional para contadores e ponteiro') },
  ],
  demo: {
    kind: 'motion-effects',
    heading: {
      eyebrow: l('Try it', 'Experimente'),
      title: l('Hover it, replay it', 'Passe o ponteiro, repita'),
      lead: l(
        'These effects are plain CSS from `motion.css`. This page loads no script: hover, focus and the replay button trigger them, and reduced motion turns them off.',
        'Estes efeitos são CSS puro do `motion.css`. Esta página não carrega script: o ponteiro, o foco e o botão de repetir disparam os efeitos, e o movimento reduzido os desliga.',
      ),
    },
  },
  benefits: {
    heading: {
      eyebrow: l('Why this package', 'Por que este pacote'),
      title: l('Motion that never hides your content', 'Movimento que não esconde o conteúdo'),
      lead: l('The page reads fine without the script. Motion is a layer on top, not a requirement.', 'A página funciona sem o script. O movimento é uma camada opcional por cima da página.'),
    },
    items: [
      {
        id: 'markup',
        icon: 'code',
        wide: true,
        title: l('Attributes, not animation code', 'Atributos, não código de animação'),
        text: l(
          '`data-motion="fade-up"`, `data-stagger` and `data-motion-text` describe the effect in the HTML, so people and AI agents get it right on the first try.',
          '`data-motion="fade-up"`, `data-stagger` e `data-motion-text` descrevem o efeito no HTML, então pessoas e agentes de IA acertam de primeira.',
        ),
      },
      {
        id: 'visible',
        icon: 'eye',
        title: l('Visible without JavaScript', 'Visível sem JavaScript'),
        text: l('Elements only hide before they reveal after `motion.js` sets `tk-motion` on `<html>`.', 'Os elementos só ficam ocultos depois que o `motion.js` coloca `tk-motion` no `<html>`, e depois revelam com a animação.'),
      },
      {
        id: 'scroll',
        icon: 'layers',
        title: l('Scroll effects in pure CSS', 'Efeitos de rolagem em CSS puro'),
        text: l('Progress bar, reveal, scale, parallax and parallax columns use `animation-timeline: view()`, with no script.', 'Barra de progresso, revelação, escala, parallax e colunas em parallax usam `animation-timeline: view()`, sem script.'),
      },
      {
        id: 'pointer',
        icon: 'target',
        title: l('Pointer effects, one listener', 'Efeitos de ponteiro, um listener'),
        text: l('Spotlight, glow, focus cards and magnetic buttons share one delegated `pointermove`, written at most once per frame.', 'Spotlight, glow, cartões em foco e botão magnético dividem um `pointermove` delegado, escrito no máximo uma vez por quadro.'),
      },
      {
        id: 'state',
        icon: 'activity',
        title: l('Numbers that move', 'Números que se mexem'),
        text: l('`data-count-to` and `data-odometer` format with `Intl.NumberFormat` for the element language, and screen readers get the real value.', '`data-count-to` e `data-odometer` formatam com `Intl.NumberFormat` no idioma do elemento, e o leitor de tela recebe o valor real.'),
      },
      {
        id: 'icons',
        icon: 'bell',
        title: l('Icons that react', 'Ícones que reagem'),
        text: l('Ring, spin, bounce, nudge and draw for `@tupik/ui-icons`, played on hover or keyboard focus of the parent.', 'Ring, spin, bounce, nudge e draw para o `@tupik/ui-icons`, tocados no hover ou no foco de teclado do pai.'),
      },
      {
        id: 'reduced',
        icon: 'shield-check',
        wide: true,
        title: l('Reduced motion is respected', 'Movimento reduzido é respeitado'),
        text: l(
          'With `prefers-reduced-motion`, movement turns off, entrances become a plain fade and pointer effects do nothing. The reading progress bar stays, because it shows position.',
          'Com `prefers-reduced-motion`, o movimento desliga, as entradas viram um fade simples e os efeitos de ponteiro não fazem nada. A barra de progresso de leitura fica, porque mostra posição.',
        ),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('Two files and a few attributes', 'Dois arquivos e alguns atributos'),
      lead: l('Load the CSS and the script after `ui.css`, then mark what should move.', 'Carregue o CSS e o script depois do `ui.css` e marque o que deve se mexer.'),
    },
    points: [
      l('The CSS sits in `@layer tk.motion`, so utilities still win when they set the same property.', 'O CSS fica em `@layer tk.motion`, então as utilidades continuam vencendo quando definem a mesma propriedade.'),
      l('`TupikMotion.init(root)` sets up content added later; `destroy()` leaves it readable.', '`TupikMotion.init(root)` prepara o conteúdo que chega depois; `destroy()` deixa tudo legível.'),
      l('Page transitions are opt-in in `view-transitions.css`; browsers without support navigate as before.', 'A transição de página é opcional, no `view-transitions.css`; navegadores sem suporte navegam como antes.'),
    ],
    code: usage,
    label: 'index.html',
  },
  cta: {
    title: l('Add motion without a library', 'Coloque movimento sem biblioteca'),
    lead: l('Install it, add `data-motion` to a section and reload.', 'Instale, coloque `data-motion` numa seção e recarregue.'),
  },
};
