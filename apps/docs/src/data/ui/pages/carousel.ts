import { l } from '../../i18n';
import { carousel } from '../app-components';
import type { Lang } from '../snippets';
import type { UiDocPage } from '../types';

/** Carrossel: faixa com rolagem nativa, botões e contagem. */

const both = (render: (lang: Lang) => string) => l(render('en'), render('pt'));

const page: UiDocPage = {
  slug: 'carousel',
  group: 'components',
  order: 15,
  title: l('Carousel', 'Carrossel'),
  description: l(
    'A strip that scrolls and snaps, with buttons and a count. It works without JavaScript and never moves by itself.',
    'Uma faixa que rola e encaixa, com botões e contagem. Funciona sem JavaScript e nunca anda sozinha.',
  ),
  sections: [
    {
      id: 'overview',
      title: l('Carousel', 'Carrossel'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            The \`.carousel-track\` is a list with native scrolling: a finger, the wheel, or the arrow keys once it has the focus. \`ui.js\` wires the buttons with \`data-carousel-step\` and writes the count in \`.carousel-status\`.

            \`--slide\` is the width of each item (100% by default) and \`--gap\` the space between them. A value below the full width lets the next item peek in, which says there is more.
            `,
            `
            A \`.carousel-track\` é uma lista com rolagem nativa: o dedo, a roda ou as setas, quando ela tem o foco, fazem a faixa andar. O \`ui.js\` liga os botões com \`data-carousel-step\` e escreve a contagem no \`.carousel-status\`.

            \`--slide\` é a largura de cada item (100% por padrão) e \`--gap\` o espaço entre eles. Um valor menor que a largura inteira deixa uma parte do próximo item visível, o que indica que há mais conteúdo.
            `,
          ),
        },
        { kind: 'example', layout: 'block', html: both((lang) => carousel(lang)) },
      ],
    },
    {
      id: 'behavior',
      title: l('Behavior', 'Comportamento'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            - The buttons go one item at a time. At the ends they get \`aria-disabled="true"\` and keep the focus.
            - Without JavaScript the buttons do not show and the scrollbar does.
            - Under \`prefers-reduced-motion\` the buttons jump, without the smooth scroll.
            - There is no autoplay: content that moves by itself needs a pause control and takes attention from the rest.
            `,
            `
            - Os botões andam um item por vez. Nas pontas ganham \`aria-disabled="true"\` e mantêm o foco.
            - Sem JavaScript os botões não aparecem e a barra de rolagem aparece.
            - Com \`prefers-reduced-motion\` os botões pulam, sem a rolagem suave.
            - Não há avanço automático: conteúdo que anda sozinho precisa de um controle de pausa e tira a atenção do resto.
            `,
          ),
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
            - Name the \`<section>\` and the list with \`aria-label\`, and each button with what it moves ("Next story").
            - Use it for items of the same kind that people may skip: photos, stories, related products.
            - Do not use it for the main message of a page or for steps. For a strip with no buttons, \`.reel\` is enough.
            - Give images an \`alt\` and fixed proportions (\`.frame\`), so the height does not jump.
            `,
            `
            - Dê nome à \`<section>\` e à lista com \`aria-label\`, e a cada botão com o que ele move ("Próxima história").
            - Use para itens do mesmo tipo que a pessoa pode pular: fotos, histórias, produtos relacionados.
            - Não use para a mensagem principal da página nem para etapas. Para uma faixa sem botões, \`.reel\` basta.
            - Dê \`alt\` às imagens e proporção fixa (\`.frame\`), para a altura não oscilar.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
