import { l } from '../../i18n';
import { commandPalette } from '../app-components';
import type { Lang } from '../snippets';
import type { UiDocPage } from '../types';

/** Paleta de comandos: um dialog com busca, aberto por botão ou atalho. */

const both = (render: (lang: Lang) => string) => l(render('en'), render('pt'));

const page: UiDocPage = {
  slug: 'command-palette',
  group: 'components',
  order: 12,
  title: l('Command palette', 'Paleta de comandos'),
  description: l(
    'A dialog that searches pages and actions, opened by a button or a keyboard shortcut.',
    'Um diálogo que busca páginas e ações, aberto por um botão ou por um atalho de teclado.',
  ),
  sections: [
    {
      id: 'overview',
      title: l('Command palette', 'Paleta de comandos'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            A command palette is a \`<dialog class="modal command" data-command>\` with a \`.command-search\`, a \`.command-list\` and a \`.command-empty\`. Destinations are links and actions are buttons, all with \`role="option"\`; group them with \`role="group"\` and a \`.command-group\` title.

            \`ui.js\` filters as people type, ignoring accents, case and the order of the words. \`data-keywords\` adds words that are not on the screen.
            `,
            `
            Uma paleta de comandos é um \`<dialog class="modal command" data-command>\` com um \`.command-search\`, uma \`.command-list\` e um \`.command-empty\`. Destinos são links e ações são botões, todos com \`role="option"\`; agrupe com \`role="group"\` e um título \`.command-group\`.

            O \`ui.js\` filtra enquanto se digita, sem ligar para acentos, maiúsculas nem a ordem das palavras. \`data-keywords\` acrescenta palavras que não estão na tela.
            `,
          ),
        },
        { kind: 'example', frame: 'iframe', height: 460, html: both((lang) => commandPalette(lang, 'cmd', '#overview')) },
      ],
    },
    {
      id: 'hotkey',
      title: l('Keyboard shortcut', 'Atalho de teclado'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            \`data-hotkey="mod+k"\` on the button that opens the palette gives it a shortcut: Cmd on a Mac, Ctrl elsewhere. The same shortcut closes it. The attribute works on any button, link or field; a field gets the focus instead of a click.

            - Combine \`mod\`, \`alt\` and \`shift\` with one key: \`mod+k\`, \`alt+shift+n\`.
            - A shortcut without \`mod\` or \`alt\` is ignored. A single letter would fire while people dictate or type.
            - Put a \`<kbd>\` inside the element and \`ui.js\` writes the keys for the platform; \`aria-keyshortcuts\` is added for screen readers.
            - An element that is not on the screen is skipped, so a phone and a desktop button can share a shortcut.
            `,
            `
            \`data-hotkey="mod+k"\` no botão que abre a paleta define um atalho para ele: Cmd no Mac, Ctrl nos demais. O mesmo atalho a fecha. O atributo serve em qualquer botão, link ou campo; um campo recebe o foco no lugar do clique.

            - Combine \`mod\`, \`alt\` e \`shift\` com uma tecla: \`mod+k\`, \`alt+shift+n\`.
            - Um atalho sem \`mod\` nem \`alt\` é ignorado. Uma letra sozinha dispararia enquanto a pessoa dita ou digita.
            - Ponha um \`<kbd>\` dentro do elemento e o \`ui.js\` escreve as teclas da plataforma; \`aria-keyshortcuts\` é acrescentado para leitores de tela.
            - Um elemento que não está na tela é pulado, então um botão de celular e outro de computador podem usar o mesmo atalho.
            `,
          ),
        },
      ],
    },
    {
      id: 'events',
      title: l('Actions and server search', 'Ações e busca no servidor'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            A link navigates by itself. For a button, listen for its click or for \`tk:command\`, which bubbles from the dialog with \`{ value, item }\`; \`value\` is the \`data-value\` of the item. The palette closes and goes back to the start after a choice.

            To search on the server, write \`data-command="remote"\`: the filter is off, and you replace the items when the \`input\` event of the field fires. The arrow keys and Enter read the list again at each key.
            `,
            `
            Um link navega sozinho. Para um botão, ouça o clique dele ou o \`tk:command\`, que sobe do diálogo com \`{ value, item }\`; \`value\` é o \`data-value\` do item. A paleta fecha e volta ao começo depois de uma escolha.

            Para buscar no servidor, escreva \`data-command="remote"\`: o filtro fica desligado e você troca os itens quando o evento \`input\` do campo dispara. As setas e o Enter releem a lista a cada tecla.
            `,
          ),
        },
        {
          kind: 'code',
          lang: 'js',
          code: `document.addEventListener('tk:command', (event) => {
  if (event.detail.value === 'new-invoice') location.assign('/invoices/new');
});`,
        },
      ],
    },
    {
      id: 'no-js',
      title: l('Without JavaScript', 'Sem JavaScript'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            A dialog needs a script to open. Make the opener a link to your search page and it still leads somewhere: with \`ui.js\` loaded, \`data-open\` opens the palette and the \`href\` is not followed.
            `,
            `
            Um diálogo precisa de script para abrir. Faça do botão um link para a sua página de busca: ele continua levando a algum lugar. Com o \`ui.js\` carregado, \`data-open\` abre a paleta e o \`href\` não é seguido.
            `,
          ),
        },
        {
          kind: 'code',
          lang: 'html',
          code: `<a class="btn" href="/search" data-open="palette" data-hotkey="mod+k">Search <kbd>Ctrl K</kbd></a>`,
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
            - Name the dialog, the field and the list with \`aria-label\`.
            - Everything in the palette is also reachable in the interface. It is a shortcut, not the only way.
            - Start each action with a verb ("New invoice", "Invite a person") and keep it to one line.
            - Keep a visible button that opens it; nobody guesses a shortcut.
            `,
            `
            - Dê nome ao diálogo, ao campo e à lista com \`aria-label\`.
            - Tudo que está na paleta também se alcança pela interface. Ela é um atalho, não o único caminho.
            - Comece cada ação com um verbo ("Emitir cobrança", "Convidar pessoa") e fique em uma linha.
            - Mantenha um botão visível que a abre; ninguém adivinha um atalho.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
