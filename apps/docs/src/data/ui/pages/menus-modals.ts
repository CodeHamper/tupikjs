import { l } from '../../i18n';
import { drawerStart, sheet } from '../app-components';
import type { Lang } from '../snippets';
import type { UiDocPage } from '../types';

const both = (render: (lang: Lang) => string) => l(render('en'), render('pt'));

/** Menus, modais, painéis laterais e popovers nativos. */
const page: UiDocPage = {
  slug: 'menus-modals',
  group: 'components',
  order: 6,
  title: l('Menus, modals and tips', 'Menus, modais e dicas'),
  description: l(
    'Dropdown menus, side navigation lists, modal dialogs, side drawers, bottom sheets and native popovers.',
    'Menus suspensos, listas de navegação lateral, janelas modais, painéis laterais, folhas inferiores e popovers nativos.',
  ),
  sections: [
    {
      id: 'dropdown',
      title: l('Dropdown menu', 'Menu suspenso'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            \`details.dropdown\` opens an action menu from a \`summary\` styled like a button. It is native HTML: it works without JavaScript. \`ui.js\` adds closing on an outside click, after choosing an option, and with the Esc key.

            Inside the \`.dropdown-menu\`, each action is a \`.menu-item\` (a link or a button). \`.menu-label\` names a group, \`.menu-divider\` separates, \`.menu-item-danger\` marks destructive actions, and a \`<kbd>\` shows the shortcut on the right.
            `,
            `
            \`details.dropdown\` abre um menu de ações a partir de um \`summary\` com aparência de botão. É HTML nativo: funciona sem JavaScript. O \`ui.js\` acrescenta o fechamento ao clicar fora, ao escolher uma opção e com a tecla Esc.

            Dentro do \`.dropdown-menu\`, cada ação é um \`.menu-item\` (link ou botão). \`.menu-label\` dá nome a um grupo, \`.menu-divider\` separa, \`.menu-item-danger\` marca ações destrutivas, e um \`<kbd>\` mostra o atalho à direita.
            `,
          ),
        },
        {
          kind: 'example',
          frame: 'iframe',
          height: 300,
          html: l(
            `
<details class="dropdown">
  <summary class="btn">
    Actions
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
  </summary>
  <div class="dropdown-menu">
    <p class="menu-label">Invoice</p>
    <button class="menu-item" type="button">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/></svg>
      Edit
      <kbd>E</kbd>
    </button>
    <button class="menu-item" type="button">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>
      Duplicate
      <kbd>D</kbd>
    </button>
    <div class="menu-divider"></div>
    <button class="menu-item menu-item-danger" type="button">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>
      Delete
    </button>
  </div>
</details>`,
            `
<details class="dropdown">
  <summary class="btn">
    Ações
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
  </summary>
  <div class="dropdown-menu">
    <p class="menu-label">Cobrança</p>
    <button class="menu-item" type="button">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/></svg>
      Editar
      <kbd>E</kbd>
    </button>
    <button class="menu-item" type="button">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>
      Duplicar
      <kbd>D</kbd>
    </button>
    <div class="menu-divider"></div>
    <button class="menu-item menu-item-danger" type="button">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>
      Excluir
    </button>
  </div>
</details>`,
          ),
        },
      ],
    },
    {
      id: 'position',
      title: l('Menu position', 'Posição do menu'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`dropdown-end` aligns the menu with the right edge of the button (use it when the button sits in the right corner of the screen, like an account menu). `dropdown-up` opens upward (buttons in the footer). Combine both if needed. An icon-only button takes an `aria-label` on the `summary`.',
            '`dropdown-end` alinha o menu à borda direita do botão (use quando o botão está no canto direito da tela, como o menu da conta). `dropdown-up` abre para cima (botões no rodapé). Combine as duas se precisar. Botão só de ícone leva `aria-label` no `summary`.',
          ),
        },
        {
          kind: 'example',
          frame: 'iframe',
          height: 320,
          html: l(
            `
<details class="dropdown dropdown-end">
  <summary class="btn btn-ghost btn-icon" aria-label="More actions">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg>
  </summary>
  <div class="dropdown-menu">
    <a class="menu-item" href="#">View profile</a>
    <a class="menu-item" href="#">Settings</a>
    <div class="menu-divider"></div>
    <a class="menu-item" href="#">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/></svg>
      Sign out
    </a>
  </div>
</details>
<details class="dropdown dropdown-up">
  <summary class="btn">Filter by status</summary>
  <div class="dropdown-menu">
    <button class="menu-item" type="button">All</button>
    <button class="menu-item" type="button">Paid</button>
    <button class="menu-item" type="button">Open</button>
    <button class="menu-item" type="button">Overdue</button>
  </div>
</details>`,
            `
<details class="dropdown dropdown-end">
  <summary class="btn btn-ghost btn-icon" aria-label="Mais ações">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg>
  </summary>
  <div class="dropdown-menu">
    <a class="menu-item" href="#">Ver perfil</a>
    <a class="menu-item" href="#">Configurações</a>
    <div class="menu-divider"></div>
    <a class="menu-item" href="#">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/></svg>
      Sair
    </a>
  </div>
</details>
<details class="dropdown dropdown-up">
  <summary class="btn">Filtrar por status</summary>
  <div class="dropdown-menu">
    <button class="menu-item" type="button">Todas</button>
    <button class="menu-item" type="button">Pagas</button>
    <button class="menu-item" type="button">Em aberto</button>
    <button class="menu-item" type="button">Atrasadas</button>
  </div>
</details>`,
          ),
        },
      ],
    },
    {
      id: 'vertical-menu',
      title: l('Vertical menu', 'Menu vertical'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'A `.menu` stacks `.menu-item` entries into a side navigation list: settings screens, filters, categories. The current page takes `aria-current="page"` and gets a background and an icon in the brand color. Wrap it in a `nav` with an `aria-label`.',
            '`.menu` empilha `.menu-item` numa lista de navegação lateral: telas de configurações, filtros, categorias. A página atual leva `aria-current="page"` e ganha fundo e ícone na cor da marca. Fica dentro de um `nav` com `aria-label`.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<nav class="max-w-xs" aria-label="Settings">
  <div class="menu">
    <a class="menu-item" href="#" aria-current="page">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.2-6 8-6s7 2 8 6"/></svg>
      Company profile
    </a>
    <a class="menu-item" href="#">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/></svg>
      Team
    </a>
    <a class="menu-item" href="#">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/></svg>
      Billing and plan
    </a>
    <a class="menu-item" href="#">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>
      Notifications
    </a>
  </div>
</nav>`,
            `
<nav class="max-w-xs" aria-label="Configurações">
  <div class="menu">
    <a class="menu-item" href="#" aria-current="page">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.2-6 8-6s7 2 8 6"/></svg>
      Perfil da empresa
    </a>
    <a class="menu-item" href="#">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/></svg>
      Equipe
    </a>
    <a class="menu-item" href="#">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/></svg>
      Cobrança e plano
    </a>
    <a class="menu-item" href="#">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>
      Notificações
    </a>
  </div>
</nav>`,
          ),
        },
      ],
    },
    {
      id: 'modal',
      title: l('Modal', 'Modal'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            The modal uses the native \`<dialog class="modal">\`: the browser keeps focus inside it, blocks the rest of the page and closes with Esc. Any element with \`data-open="dialog-id"\` opens it; any element with \`data-close\` inside the dialog closes it. A click on the dark backdrop also closes it (\`ui.js\` handles this).

            The structure is \`.modal-header\` (with \`.modal-title\` and \`.modal-description\`), \`.modal-body\` and \`.modal-footer\`. Link the title to the dialog with \`aria-labelledby\`; when it is missing, \`ui.js\` links the \`.modal-title\` and the \`.modal-description\` as the dialog opens. Footer buttons go in the order Cancel, then the main action.

            This one deletes something, so the dialog has \`data-confirm\`: it opens with the focus on Cancel. See [Focus in the modal](#modal-focus).
            `,
            `
            O modal usa o \`<dialog class="modal">\` nativo: o navegador prende o foco dentro dele, bloqueia o resto da página e fecha com Esc. Quem abre é qualquer elemento com \`data-open="id-do-dialog"\`; quem fecha é qualquer elemento com \`data-close\` dentro do diálogo. Clicar no fundo escuro também fecha (o \`ui.js\` cuida disso).

            A estrutura é \`.modal-header\` (com \`.modal-title\` e \`.modal-description\`), \`.modal-body\` e \`.modal-footer\`. Ligue o título ao diálogo com \`aria-labelledby\`; quando falta, o \`ui.js\` liga o \`.modal-title\` e a \`.modal-description\` ao abrir. Os botões do rodapé ficam na ordem Cancelar e depois a ação principal.

            Este apaga dados, então o diálogo tem \`data-confirm\`: ele abre com o foco em Cancelar. Veja [Foco no modal](#modal-focus).
            `,
          ),
        },
        {
          kind: 'example',
          frame: 'iframe',
          height: 300,
          html: l(
            `
<button class="btn btn-danger" type="button" data-open="modal-delete">Delete customer</button>

<dialog class="modal modal-sm" id="modal-delete" data-confirm aria-labelledby="modal-delete-title">
  <div class="modal-header">
    <div>
      <h2 class="modal-title" id="modal-delete-title">Delete Boa Massa Bakery?</h2>
      <p class="modal-description">The 12 open invoices will be canceled and the history erased. This cannot be undone.</p>
    </div>
    <button class="close" type="button" data-close aria-label="Close">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
    </button>
  </div>
  <div class="modal-body">
    <p>If you only want to pause invoices, archive the customer instead. They stay in the history.</p>
  </div>
  <div class="modal-footer">
    <button class="btn" type="button" data-close="cancel">Cancel</button>
    <button class="btn btn-danger" type="button" data-close="confirm">Delete customer</button>
  </div>
</dialog>`,
            `
<button class="btn btn-danger" type="button" data-open="modal-excluir-pt">Excluir cliente</button>

<dialog class="modal modal-sm" id="modal-excluir-pt" data-confirm aria-labelledby="modal-excluir-titulo-pt">
  <div class="modal-header">
    <div>
      <h2 class="modal-title" id="modal-excluir-titulo-pt">Excluir Padaria Boa Massa?</h2>
      <p class="modal-description">As 12 cobranças em aberto serão canceladas e o histórico será apagado. Esta ação não pode ser desfeita.</p>
    </div>
    <button class="close" type="button" data-close aria-label="Fechar">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
    </button>
  </div>
  <div class="modal-body">
    <p>Se você só quer pausar as cobranças, arquive o cliente. Ele continua no histórico.</p>
  </div>
  <div class="modal-footer">
    <button class="btn" type="button" data-close="cancelar">Cancelar</button>
    <button class="btn btn-danger" type="button" data-close="confirmar">Excluir cliente</button>
  </div>
</dialog>`,
          ),
        },
      ],
    },
    {
      id: 'modal-focus',
      title: l('Focus in the modal', 'Foco no modal'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            The browser keeps Tab inside an open modal. \`ui.js\` decides where the focus starts and where it goes back to, for \`data-open\` and for a \`showModal()\` of your own.

            | When | Where the focus goes |
            | --- | --- |
            | It opens | The element with \`data-autofocus\`. Without one, the first control that does not close the modal; in a group of radios, the checked one. With no such control, the dialog itself. |
            | It opens and has \`data-confirm\` | The first \`data-close\` button that is not \`btn-primary\`, \`btn-danger\` or marked with \`data-confirm\` or \`data-danger\`: Cancel. Without one, the close button, or the dialog itself. \`data-confirm\` goes on the dialog or on the destructive button; \`data-danger\` on the form does the same. |
            | It was already open when \`ui.js\` loaded | Nowhere: the focus stays where it is, since the person may already be typing. |
            | It closes, in any way | The element that opened it. If that was an item of a menu, the button of the menu. If your code already moved the focus, it stays where you put it. |

            The script knows the destructive button only by those marks. If yours is a plain \`btn\` with \`data-close\` placed before Cancel, put \`data-confirm\` on it, or \`data-autofocus\` on Cancel.

            Escape closes one layer at a time: a menu open inside the modal first, then the modal.

            Close the dialog before you take it out of the page: a dialog removed while open fires no \`close\` event, so the focus has no way back.
            `,
            `
            O navegador mantém o Tab dentro do modal aberto. O \`ui.js\` decide onde o foco começa e para onde ele volta, com \`data-open\` e também com um \`showModal()\` seu.

            | Quando | Para onde vai o foco |
            | --- | --- |
            | Ao abrir | O elemento com \`data-autofocus\`. Sem ele, o primeiro controle que não fecha o modal; num grupo de rádios, o marcado. Sem nenhum, o próprio diálogo. |
            | Ao abrir, com \`data-confirm\` | O primeiro botão com \`data-close\` que não seja \`btn-primary\`, \`btn-danger\` nem marcado com \`data-confirm\` ou \`data-danger\`: o Cancelar. Sem ele, o botão de fechar, ou o próprio diálogo. O \`data-confirm\` vai no diálogo ou no botão destrutivo; \`data-danger\` no formulário tem o mesmo efeito. |
            | Já estava aberto quando o \`ui.js\` carregou | Nenhum lugar: o foco fica onde está, porque a pessoa já pode estar digitando. |
            | Ao fechar, de qualquer jeito | O elemento que abriu. Se era o item de um menu, o botão do menu. Se o seu código já moveu o foco, ele fica onde você o colocou. |

            O script só reconhece o botão destrutivo por essas marcas. Se o seu é um \`btn\` comum com \`data-close\` antes do Cancelar, ponha \`data-confirm\` nele, ou \`data-autofocus\` no Cancelar.

            O Esc fecha uma camada por vez: primeiro um menu aberto dentro do modal, depois o modal.

            Feche o diálogo antes de tirá-lo da página: um diálogo removido enquanto está aberto não dispara o evento \`close\`, e o foco não tem como voltar.
            `,
          ),
        },
        {
          kind: 'example',
          frame: 'iframe',
          height: 320,
          html: l(
            `
<button class="btn" type="button" data-open="modal-rename">Rename project</button>

<dialog class="modal modal-sm" id="modal-rename" aria-labelledby="modal-rename-title">
  <div class="modal-header">
    <h2 class="modal-title" id="modal-rename-title">Rename project</h2>
    <button class="close" type="button" data-close aria-label="Close">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
    </button>
  </div>
  <form method="dialog">
    <div class="modal-body field">
      <label class="label" for="rename-name">Project name</label>
      <input class="input" id="rename-name" name="name" type="text" value="Winter campaign" data-autofocus />
    </div>
    <div class="modal-footer">
      <button class="btn" type="button" data-close="cancel">Cancel</button>
      <button class="btn btn-primary" value="save">Save name</button>
    </div>
  </form>
</dialog>`,
            `
<button class="btn" type="button" data-open="modal-renomear-pt">Renomear projeto</button>

<dialog class="modal modal-sm" id="modal-renomear-pt" aria-labelledby="modal-renomear-titulo-pt">
  <div class="modal-header">
    <h2 class="modal-title" id="modal-renomear-titulo-pt">Renomear projeto</h2>
    <button class="close" type="button" data-close aria-label="Fechar">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
    </button>
  </div>
  <form method="dialog">
    <div class="modal-body field">
      <label class="label" for="renomear-nome-pt">Nome do projeto</label>
      <input class="input" id="renomear-nome-pt" name="nome" type="text" value="Campanha de inverno" data-autofocus />
    </div>
    <div class="modal-footer">
      <button class="btn" type="button" data-close="cancelar">Cancelar</button>
      <button class="btn btn-primary" value="salvar">Salvar nome</button>
    </div>
  </form>
</dialog>`,
          ),
        },
      ],
    },
    {
      id: 'modal-sizes',
      title: l('Modal sizes', 'Tamanhos do modal'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            | Class | Width | Use |
            | --- | --- | --- |
            | \`modal-sm\` | 24rem | Short confirmations |
            | (default) | 32rem | Forms with a few fields |
            | \`modal-lg\` | 44rem | Larger forms, previews |
            | \`modal-xl\` | 60rem | Rich content, tables |

            For a custom width, set \`--modal-w\` on the dialog: \`style="--modal-w: 36rem"\`. The modal never exceeds the width of the screen. \`data-close\` accepts a value, which becomes the dialog's \`returnValue\`, so you know which button closed it.
            `,
            `
            | Classe | Largura | Uso |
            | --- | --- | --- |
            | \`modal-sm\` | 24rem | Confirmações curtas |
            | (padrão) | 32rem | Formulários de poucos campos |
            | \`modal-lg\` | 44rem | Formulários maiores, pré-visualizações |
            | \`modal-xl\` | 60rem | Conteúdo rico, tabelas |

            Para uma largura própria, defina \`--modal-w\` no diálogo: \`style="--modal-w: 36rem"\`. O modal nunca passa da largura da tela. O \`data-close\` aceita um valor, que vira o \`returnValue\` do diálogo, para você saber qual botão fechou.
            `,
          ),
        },
        {
          kind: 'example',
          frame: 'iframe',
          height: 320,
          html: l(
            `
<button class="btn" type="button" data-open="modal-invite">Invite a person</button>

<dialog class="modal modal-lg" id="modal-invite" aria-labelledby="modal-invite-title">
  <div class="modal-header">
    <div>
      <h2 class="modal-title" id="modal-invite-title">Invite to the team</h2>
      <p class="modal-description">The person gets an email with the access link.</p>
    </div>
    <button class="close" type="button" data-close aria-label="Close">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
    </button>
  </div>
  <form method="dialog">
    <div class="modal-body stack">
      <div class="field">
        <label class="label" for="invite-email">Email</label>
        <input class="input" id="invite-email" type="email" autocomplete="off" placeholder="name@company.com" />
      </div>
      <div class="field">
        <label class="label" for="invite-role">Role</label>
        <select class="select" id="invite-role">
          <option>Support</option>
          <option>Finance</option>
          <option>Administrator</option>
        </select>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn" type="button" data-close>Cancel</button>
      <button class="btn btn-primary" type="submit">Send invite</button>
    </div>
  </form>
</dialog>`,
            `
<button class="btn" type="button" data-open="modal-convite-pt">Convidar pessoa</button>

<dialog class="modal modal-lg" id="modal-convite-pt" aria-labelledby="modal-convite-titulo-pt">
  <div class="modal-header">
    <div>
      <h2 class="modal-title" id="modal-convite-titulo-pt">Convidar para a equipe</h2>
      <p class="modal-description">A pessoa recebe um e-mail com o link de acesso.</p>
    </div>
    <button class="close" type="button" data-close aria-label="Fechar">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
    </button>
  </div>
  <form method="dialog">
    <div class="modal-body stack">
      <div class="field">
        <label class="label" for="convite-email-pt">E-mail</label>
        <input class="input" id="convite-email-pt" type="email" autocomplete="off" placeholder="nome@empresa.com.br" />
      </div>
      <div class="field">
        <label class="label" for="convite-papel-pt">Papel</label>
        <select class="select" id="convite-papel-pt">
          <option>Atendimento</option>
          <option>Financeiro</option>
          <option>Administrador</option>
        </select>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn" type="button" data-close>Cancelar</button>
      <button class="btn btn-primary" type="submit">Enviar convite</button>
    </div>
  </form>
</dialog>`,
          ),
        },
      ],
    },
    {
      id: 'drawer',
      title: l('Side drawer', 'Painel lateral (drawer)'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Add `drawer` to the modal and it becomes a panel that slides in from the right, full height. The inner structure is the same (header, body, footer), and it opens and closes with `data-open` and `data-close`. Default width 26rem; adjust with `--modal-w`. Good for item details from a list without losing context.',
            'Acrescente `drawer` ao modal e ele vira um painel que desliza da direita, com altura total. A estrutura interna é a mesma (header, body, footer) e abre e fecha com `data-open` e `data-close`. Largura padrão 26rem; ajuste com `--modal-w`. Bom para detalhes de um item da lista sem perder o contexto.',
          ),
        },
        {
          kind: 'example',
          frame: 'iframe',
          height: 340,
          html: l(
            `
<button class="btn" type="button" data-open="drawer-invoice">View invoice details</button>

<dialog class="modal drawer" id="drawer-invoice" aria-labelledby="drawer-invoice-title">
  <div class="modal-header">
    <div>
      <h2 class="modal-title" id="drawer-invoice-title">Invoice 1042</h2>
      <p class="modal-description">Boa Massa Bakery</p>
    </div>
    <button class="close" type="button" data-close aria-label="Close panel">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
    </button>
  </div>
  <div class="modal-body stack">
    <div class="cluster">
      <span class="badge badge-warning badge-dot">Due in 5 days</span>
      <span class="text-sm text-muted">$149.90 via Pix</span>
    </div>
    <p>Issued on November 3 by Ana Lima. The customer opened the link twice and has not paid yet.</p>
  </div>
  <div class="modal-footer">
    <button class="btn" type="button" data-close>Close</button>
    <button class="btn btn-primary" type="button">Resend link</button>
  </div>
</dialog>`,
            `
<button class="btn" type="button" data-open="drawer-cobranca-pt">Ver detalhes da cobrança</button>

<dialog class="modal drawer" id="drawer-cobranca-pt" aria-labelledby="drawer-cobranca-titulo-pt">
  <div class="modal-header">
    <div>
      <h2 class="modal-title" id="drawer-cobranca-titulo-pt">Cobrança 1042</h2>
      <p class="modal-description">Padaria Boa Massa</p>
    </div>
    <button class="close" type="button" data-close aria-label="Fechar painel">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
    </button>
  </div>
  <div class="modal-body stack">
    <div class="cluster">
      <span class="badge badge-warning badge-dot">Vence em 5 dias</span>
      <span class="text-sm text-muted">R$ 149,90 via Pix</span>
    </div>
    <p>Gerada em 3 de novembro por Ana Lima. O cliente abriu o link duas vezes e ainda não pagou.</p>
  </div>
  <div class="modal-footer">
    <button class="btn" type="button" data-close>Fechar</button>
    <button class="btn btn-primary" type="button">Reenviar link</button>
  </div>
</dialog>`,
          ),
        },
      ],
    },
    {
      id: 'drawer-start',
      title: l('Drawer from the start side', 'Painel do lado do começo'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Add \`drawer-start\` and the panel comes from the left, the place people look for navigation. It is the phone version of the sidebar of an \`.app-shell\`: open it from a menu button in the \`.topbar\`.
            `,
            `
            Acrescente \`drawer-start\` e o painel vem da esquerda, onde as pessoas procuram a navegação. É a versão de celular da barra lateral de um \`.app-shell\`: abra por um botão de menu na \`.topbar\`.
            `,
          ),
        },
        { kind: 'example', frame: 'iframe', height: 320, html: both((lang) => drawerStart(lang, 'drawer-menu', '#drawer-start')) },
      ],
    },
    {
      id: 'sheet',
      title: l('Bottom sheet', 'Folha inferior'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            \`sheet\` makes the modal rise from the bottom edge, within reach of the thumb. The structure is the same; when the content is long, the \`.modal-body\` scrolls and the title and the actions stay in view. \`--sheet-h\` sets the maximum height (85dvh by default).

            On a wide screen it stays at the bottom, centered, up to 40rem (\`--modal-w\`). There is no drag gesture: people close it with the button, Escape or a click outside.
            `,
            `
            \`sheet\` faz o modal subir da borda de baixo, ao alcance do polegar. A estrutura é a mesma; quando o conteúdo é longo, o \`.modal-body\` rola e o título e as ações ficam visíveis. \`--sheet-h\` define a altura máxima (85dvh por padrão).

            Em tela larga ela fica embaixo, centralizada, até 40rem (\`--modal-w\`). Não há gesto de arrastar: fecha-se com o botão, com Esc ou com um clique fora.
            `,
          ),
        },
        { kind: 'example', frame: 'iframe', height: 420, html: both((lang) => sheet(lang, 'sheet-filter')) },
      ],
    },
    {
      id: 'popover',
      title: l('Popover', 'Popover'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'The `.popover` uses the browser\'s native `popover` attribute: a button with `popovertarget="id"` opens and closes the panel, which also closes on an outside click or Esc, with no JavaScript. It is a small panel with information or a mini form, not an action menu (use the dropdown for that).\n\nThe default width is 20rem; change it with `--popover-w`. Give the button an `aria-label` when it is icon-only.',
            'O `.popover` usa o atributo nativo `popover` do navegador: um botão com `popovertarget="id"` abre e fecha o painel, que também fecha ao clicar fora ou apertar Esc, sem JavaScript. É um painel pequeno com informação ou um mini-formulário, não um menu de ações (para isso, use o dropdown).\n\nA largura padrão é 20rem; mude com `--popover-w`. Dê ao botão `aria-label` quando for só ícone.',
          ),
        },
        {
          kind: 'example',
          html: l(
            `
<button class="btn" type="button" popovertarget="pop-help">
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>
  How due dates work
</button>
<div class="popover" id="pop-help" popover>
  <p class="font-semibold">Automatic due date</p>
  <p class="text-sm text-muted mt-2">An invoice is due 7 days after it is issued. You can change the term in Settings, Billing and plan.</p>
</div>`,
            `
<button class="btn" type="button" popovertarget="pop-ajuda">
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>
  Como funciona o vencimento
</button>
<div class="popover" id="pop-ajuda" popover>
  <p class="font-semibold">Vencimento automático</p>
  <p class="text-sm text-muted mt-2">A cobrança vence 7 dias após a emissão. Você pode mudar o prazo em Configurações, Cobrança e plano.</p>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'choose',
      title: l('Modal, side panel or page?', 'Modal, painel lateral ou página?'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            | Situation | Use |
            | --- | --- |
            | Confirm or cancel an action in one sentence | Modal \`modal-sm\` |
            | A short form (up to 4 fields) that keeps the context | Modal |
            | View or edit an item's details without leaving the list | Side drawer |
            | Filters and short choices on a phone | Bottom sheet |
            | A long flow with several steps, or content that needs its own link | Page |
            | A short explanation tied to a button | Popover |
            | The list of actions for one item | Dropdown menu |
            `,
            `
            | Situação | Use |
            | --- | --- |
            | Confirmar ou cancelar uma ação em uma frase | Modal \`modal-sm\` |
            | Formulário curto (até 4 campos) que mantém o contexto | Modal |
            | Ver ou editar detalhes de um item sem sair da lista | Painel lateral |
            | Filtros e escolhas curtas no celular | Folha inferior |
            | Fluxo longo, com várias etapas ou conteúdo que precisa de link próprio | Página |
            | Explicação curta ligada a um botão | Popover |
            | Lista de ações de um item | Menu suspenso |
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
            - Every \`dialog.modal\` has an \`id\`, an \`aria-labelledby\` pointing to the \`.modal-title\`, and a close button with an \`aria-label\`. The button that opens it uses \`data-open\` with the same \`id\`.
            - A modal has one primary action, in the \`.modal-footer\`. For a destructive confirmation, use \`btn-danger\` and write the verb on the button ("Delete customer", not "Yes") and put \`data-confirm\` on the dialog, so it opens on Cancel.
            - Do not open a modal inside another one. If the flow needs more steps, make it a page.
            - Do not use a modal for a message that asks for no decision: use an alert or a toast.
            - Do not put long scrolling content in a small modal; use \`modal-lg\`, a side drawer or a page.
            - A dropdown is for actions, not for primary navigation. Each action is a \`.menu-item\`; destructive actions go last, after a \`.menu-divider\`, with \`menu-item-danger\`.
            - A menu button with only an icon takes an \`aria-label\` on the \`summary\`. Do not put form fields inside a dropdown; use a popover.
            - Vertical menu: the current page has \`aria-current="page"\`; the \`nav\` has an \`aria-label\`.
            - Do not hide essential information in a popover or tooltip; they are not seen by people who do not hover or press the button.
            `,
            `
            - Todo \`dialog.modal\` tem \`id\`, \`aria-labelledby\` apontando para o \`.modal-title\` e um botão de fechar com \`aria-label\`. O botão que abre usa \`data-open\` com o mesmo \`id\`.
            - Modal tem uma só ação primária, no \`.modal-footer\`. Em confirmação destrutiva, use \`btn-danger\` e escreva o verbo no botão ("Excluir cliente", não "Sim") e ponha \`data-confirm\` no diálogo, para ele abrir em Cancelar.
            - Não abra um modal dentro de outro. Se o fluxo precisa de mais passos, faça uma página.
            - Não use modal para mensagem que não pede decisão: use alerta ou toast.
            - Não coloque conteúdo longo com rolagem dentro de modal pequeno; use \`modal-lg\`, painel lateral ou página.
            - Dropdown é para ações, não para navegação principal. Cada ação é \`.menu-item\`; destrutiva vai por último, depois de \`.menu-divider\`, com \`menu-item-danger\`.
            - Botão que só abre menu e só tem ícone leva \`aria-label\` no \`summary\`. Não coloque campos de formulário dentro de dropdown; use popover.
            - Menu vertical: a página atual com \`aria-current="page"\`; \`nav\` com \`aria-label\`.
            - Não esconda informação essencial em popover ou tooltip; eles não aparecem para quem não passa o mouse nem aciona o botão.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
