import { l } from '../../i18n';
import type { UiDocPage } from '../types';

const page: UiDocPage = {
  slug: 'motion-entrances',
  group: 'motion',
  order: 2,
  title: l('Entrances and stagger', 'Entradas e stagger'),
  description: l(
    'Reveal elements as they reach the screen: seven entrances, delays, durations and a stagger for lists.',
    'Revele elementos ao chegarem à tela: sete entradas, atrasos, durações e stagger para listas.',
  ),
  sections: [
    {
      id: 'entrances',
      title: l('Entrances', 'Entradas'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Add \`data-motion\` with the effect. The element reveals once, as soon as it enters the screen (the bottom 8% of the screen does not count), and stays visible.

            | Value | Effect |
            | --- | --- |
            | \`fade\` | Opacity only. The safest choice for text. |
            | \`fade-up\` | Rises from below. The default for cards and sections. |
            | \`fade-down\` | Drops from above. Good for notices and headers. |
            | \`slide-left\` | Enters from the left. |
            | \`slide-right\` | Enters from the right. |
            | \`scale\` | Grows from 92%. For images and feature cards. |
            | \`blur\` | Fades in from a soft blur. For large visuals. |
            `,
            `
            Adicione \`data-motion\` com o efeito. O elemento aparece uma vez, assim que entra na tela (os 8% inferiores da tela não contam), e fica visível.

            | Valor | Efeito |
            | --- | --- |
            | \`fade\` | Só opacidade. A escolha mais segura para textos. |
            | \`fade-up\` | Sobe a partir de baixo. O padrão para cartões e seções. |
            | \`fade-down\` | Desce de cima. Bom para avisos e cabeçalhos. |
            | \`slide-left\` | Entra pela esquerda. |
            | \`slide-right\` | Entra pela direita. |
            | \`scale\` | Cresce a partir de 92%. Para imagens e cartões de destaque. |
            | \`blur\` | Aparece de um desfoque suave. Para visuais grandes. |
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="grid-auto">
  <div class="card card-body" data-motion="fade"><p class="card-title">fade</p><p class="card-description">Opacity only.</p></div>
  <div class="card card-body" data-motion="fade-up"><p class="card-title">fade-up</p><p class="card-description">Rises from below.</p></div>
  <div class="card card-body" data-motion="fade-down"><p class="card-title">fade-down</p><p class="card-description">Drops from above.</p></div>
  <div class="card card-body" data-motion="slide-left"><p class="card-title">slide-left</p><p class="card-description">Enters from the left.</p></div>
  <div class="card card-body" data-motion="slide-right"><p class="card-title">slide-right</p><p class="card-description">Enters from the right.</p></div>
  <div class="card card-body" data-motion="scale"><p class="card-title">scale</p><p class="card-description">Grows from 92%.</p></div>
  <div class="card card-body" data-motion="blur"><p class="card-title">blur</p><p class="card-description">Soft focus in.</p></div>
</div>`,
            `
<div class="grid-auto">
  <div class="card card-body" data-motion="fade"><p class="card-title">fade</p><p class="card-description">Só opacidade.</p></div>
  <div class="card card-body" data-motion="fade-up"><p class="card-title">fade-up</p><p class="card-description">Sobe de baixo.</p></div>
  <div class="card card-body" data-motion="fade-down"><p class="card-title">fade-down</p><p class="card-description">Desce de cima.</p></div>
  <div class="card card-body" data-motion="slide-left"><p class="card-title">slide-left</p><p class="card-description">Entra pela esquerda.</p></div>
  <div class="card card-body" data-motion="slide-right"><p class="card-title">slide-right</p><p class="card-description">Entra pela direita.</p></div>
  <div class="card card-body" data-motion="scale"><p class="card-title">scale</p><p class="card-description">Cresce a partir de 92%.</p></div>
  <div class="card card-body" data-motion="blur"><p class="card-title">blur</p><p class="card-description">Foco suave.</p></div>
</div>`,
          ),
        },
        {
          kind: 'md',
          text: l(
            'Change the distance with `--motion-distance` on the element or a parent (default `1.5rem`). Change the start scale or blur with `--motion-from-scale` and `--motion-from-filter` for a custom entrance.',
            'Mude a distância com `--motion-distance` no elemento ou num pai (padrão `1.5rem`). Para uma entrada própria, mude a escala ou o desfoque inicial com `--motion-from-scale` e `--motion-from-filter`.',
          ),
        },
      ],
    },
    {
      id: 'delay-duration',
      title: l('Delay and duration', 'Atraso e duração'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Use `data-motion-delay` and `data-motion-duration` in milliseconds to sequence elements that are not in a list. Keep delays under 400 ms: past that, the page feels slow.',
            'Use `data-motion-delay` e `data-motion-duration` em milissegundos para sequenciar elementos que não estão numa lista. Mantenha atrasos abaixo de 400 ms: depois disso a página parece lenta.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="grid-auto">
  <div class="card card-body" data-motion="fade-up" data-motion-delay="0"><p class="card-title">First</p><p class="card-description">No delay.</p></div>
  <div class="card card-body" data-motion="fade-up" data-motion-delay="150"><p class="card-title">Second</p><p class="card-description">150 ms later.</p></div>
  <div class="card card-body" data-motion="fade-up" data-motion-delay="300" data-motion-duration="1000"><p class="card-title">Third</p><p class="card-description">300 ms later, slower.</p></div>
</div>`,
            `
<div class="grid-auto">
  <div class="card card-body" data-motion="fade-up" data-motion-delay="0"><p class="card-title">Primeiro</p><p class="card-description">Sem atraso.</p></div>
  <div class="card card-body" data-motion="fade-up" data-motion-delay="150"><p class="card-title">Segundo</p><p class="card-description">150 ms depois.</p></div>
  <div class="card card-body" data-motion="fade-up" data-motion-delay="300" data-motion-duration="1000"><p class="card-title">Terceiro</p><p class="card-description">300 ms depois, mais lento.</p></div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'stagger',
      title: l('Stagger', 'Stagger'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Put \`data-stagger\` on the parent. Each direct child receives the next index and enters one after another. The value is the entrance for children that do not set their own \`data-motion\`.

            Use \`data-stagger-step\` for the gap in milliseconds (default \`80\`). Lists of four to six items feel best. Longer lists should reveal in groups, not one by one.
            `,
            `
            Coloque \`data-stagger\` no pai. Cada filho direto recebe o próximo índice e entra um depois do outro. O valor define a entrada dos filhos que não têm um \`data-motion\` próprio.

            Use \`data-stagger-step\` para o intervalo em milissegundos (padrão \`80\`). Listas de quatro a seis itens funcionam melhor. Listas maiores devem aparecer em grupos, não um a um.
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="stat-group" data-stagger="fade-up" data-stagger-step="120">
  <div class="stat"><p class="stat-label">Shops live</p><p class="stat-value">1,284</p><p class="stat-delta">+12% this month</p></div>
  <div class="stat"><p class="stat-label">Bookings</p><p class="stat-value">48,930</p><p class="stat-delta">+8% this month</p></div>
  <div class="stat"><p class="stat-label">Average rating</p><p class="stat-value">4.9</p><p class="stat-delta">Stable</p></div>
  <div class="stat"><p class="stat-label">No-show rate</p><p class="stat-value">2.1%</p><p class="stat-delta">-0.4 pts</p></div>
</div>`,
            `
<div class="stat-group" data-stagger="fade-up" data-stagger-step="120">
  <div class="stat"><p class="stat-label">Lojas ativas</p><p class="stat-value">1.284</p><p class="stat-delta">+12% no mês</p></div>
  <div class="stat"><p class="stat-label">Agendamentos</p><p class="stat-value">48.930</p><p class="stat-delta">+8% no mês</p></div>
  <div class="stat"><p class="stat-label">Avaliação média</p><p class="stat-value">4,9</p><p class="stat-delta">Estável</p></div>
  <div class="stat"><p class="stat-label">Faltas</p><p class="stat-value">2,1%</p><p class="stat-delta">-0,4 pts</p></div>
</div>`,
          ),
        },
        {
          kind: 'code',
          lang: 'html',
          title: l('Markup', 'Marcação'),
          code: `<ul data-stagger="fade-up" data-stagger-step="120">
  <li class="card card-body">First</li>
  <li class="card card-body">Second</li>
  <li class="card card-body">Third</li>
</ul>`,
        },
      ],
    },
    {
      id: 'script',
      title: l('Script', 'Script'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Content added later (a list loaded from an API, a modal opened by script) is not observed on its own. Call `init` on the new root. Calling it twice is safe: each element is prepared once.',
            'Conteúdo adicionado depois (uma lista carregada de uma API, um modal aberto por script) não é observado sozinho. Chame `init` na nova raiz. Chamar duas vezes é seguro: cada elemento é preparado uma só vez.',
          ),
        },
        {
          kind: 'code',
          lang: 'js',
          title: l('Content added later', 'Conteúdo adicionado depois'),
          code: `const handle = window.TupikMotion.init(document.querySelector('#results'));

// When the content changes or the screen closes:
handle.destroy();`,
        },
      ],
    },
  ],
};

export default page;
