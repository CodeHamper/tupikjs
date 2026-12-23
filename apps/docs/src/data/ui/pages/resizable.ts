import { l } from '../../i18n';
import { resizable, resizableVertical } from '../app-components';
import type { Lang } from '../snippets';
import type { UiDocPage } from '../types';

/** Painéis redimensionáveis: dois painéis e um divisor que se arrasta ou se move pelo teclado. */

const both = (render: (lang: Lang) => string) => l(render('en'), render('pt'));

const page: UiDocPage = {
  slug: 'resizable',
  group: 'components',
  order: 14,
  title: l('Resizable panels', 'Painéis redimensionáveis'),
  description: l(
    'Two panels with a divider to drag or move with the keyboard, side by side or one above the other.',
    'Dois painéis com um divisor para arrastar ou mover pelo teclado, lado a lado ou um sobre o outro.',
  ),
  sections: [
    {
      id: 'overview',
      title: l('Side by side', 'Lado a lado'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            A \`.resizable\` holds a \`.resizable-pane\`, a \`.resizable-handle\` and another \`.resizable-pane\`. \`--pane\` is the size of the first panel, in percent. \`data-min\` and \`data-max\` limit it (15 and 85 by default).

            The panels are side by side from 48rem up. On a phone they stack, each at its own height, and the divider goes away. Without JavaScript the size is fixed and the divider is a plain line.
            `,
            `
            Um \`.resizable\` contém um \`.resizable-pane\`, um \`.resizable-handle\` e outro \`.resizable-pane\`. \`--pane\` é o tamanho do primeiro painel, em porcentagem. \`data-min\` e \`data-max\` o limitam (15 e 85 por padrão).

            Os painéis ficam lado a lado a partir de 48rem. No celular eles empilham, cada um com a sua altura, e o divisor some. Sem JavaScript o tamanho é fixo e o divisor é só uma linha.
            `,
          ),
        },
        { kind: 'example', layout: 'block', html: both((lang) => resizable(lang, 'rz-list')) },
      ],
    },
    {
      id: 'vertical',
      title: l('One above the other', 'Um sobre o outro'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            \`data-orientation="vertical"\` puts one panel above the other, at any width. The whole set has the height of \`--resizable-h\` (24rem by default) and each panel scrolls inside.
            `,
            `
            \`data-orientation="vertical"\` põe um painel sobre o outro, em qualquer largura. O conjunto tem a altura de \`--resizable-h\` (24rem por padrão) e cada painel rola por dentro.
            `,
          ),
        },
        { kind: 'example', layout: 'block', html: both((lang) => resizableVertical(lang, 'rz-message')) },
      ],
    },
    {
      id: 'events',
      title: l('Keyboard and saving the size', 'Teclado e guardar o tamanho'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            The divider is one focus stop: the arrows move it by 2%, with Shift by 10%; Home and End go to the limits. A double click returns to the first size.

            \`tk:resize\` (\`{ value }\`, the percentage) fires when a drag ends or a key moves the divider. The package does not store it; keep it where it fits your product.
            `,
            `
            O divisor é uma parada de foco: as setas movem 2%, com Shift, 10%; Home e End vão aos limites. Clique duplo volta ao tamanho inicial.

            \`tk:resize\` (\`{ value }\`, a porcentagem) dispara quando um arraste termina ou uma tecla move o divisor. O pacote não o guarda; salve onde fizer sentido no seu produto.
            `,
          ),
        },
        {
          kind: 'code',
          lang: 'js',
          code: `document.addEventListener('tk:resize', ({ target, detail }) => {
  localStorage.setItem(\`panel:\${target.id}\`, detail.value);
});`,
        },
      ],
    },
    {
      id: 'rules',
      title: l('Rules', 'Regras'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            - Give the divider an \`aria-label\` that names the panel ("Resize the invoice list") and an \`aria-controls\` with its \`id\`.
            - Set limits that keep both panels usable.
            - Do not nest more than one level of resizable panels.
            `,
            `
            - Dê ao divisor um \`aria-label\` que diz o painel ("Redimensionar a lista de cobranças") e um \`aria-controls\` com o \`id\` dele.
            - Defina limites que mantenham os dois painéis utilizáveis.
            - Não aninhe mais de um nível de painéis redimensionáveis.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
