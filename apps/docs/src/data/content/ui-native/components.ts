import { l } from '../../i18n';
import { list, p, section, table, type Cell, type ContentGuide } from '../../guide-blocks';
import { REFERENCE_PATH, component, snippet } from './shared';

const HEAD = [l('Component', 'Componente'), l('Use it for', 'Use para'), l('Main props', 'Props principais')] as const;

const components = (en: string, pt: string, ...rows: readonly (readonly Cell[])[]) => table(l(en, pt), HEAD, rows);

/** /docs/ui-native/components/: os 25 componentes por tarefa, os hooks e dois exemplos inteiros. */
export const componentsGuide: ContentGuide = {
  slug: 'ui-native/components',
  lead: l(
    'The 25 components by task, the hooks, and two complete examples: a list with its states and a confirmation.',
    'Os 25 componentes por tarefa, os hooks e dois exemplos completos: uma lista com seus estados e uma confirmação.',
  ),
  sections: [
    section(
      l('How to read the tables', 'Como ler as tabelas'),
      p(
        `Each name links to its entry in the <a href="${REFERENCE_PATH}">component reference</a>, with the type and the default of every prop. The tables list the props you will reach for first.`,
        `Cada nome leva à entrada dele na <a href="${REFERENCE_PATH}">referência dos componentes</a>, com o tipo e o padrão de toda prop. As tabelas mostram as props que você vai usar primeiro.`,
      ),
    ),
    section(
      l('Structure and text', 'Estrutura e texto'),
      components(
        'Components for structure and text',
        'Componentes de estrutura e texto',
        component('Screen', 'The outside of every screen: background, safe area, keyboard, scroll and pull to refresh.', 'O lado de fora de toda tela: fundo, área segura, teclado, rolagem e puxar para atualizar.', ['footer', 'safeTop', 'scroll', 'onRefresh', 'refreshing']),
        component('Text', 'Any text, with the type scale and the colours of the theme.', 'Qualquer texto, com a escala tipográfica e as cores do tema.', ['variant', 'tone', 'weight']),
        component('Icon', 'One of the 277 icons, next to a text it reinforces.', 'Um dos 277 ícones, ao lado de um texto que ele reforça.', ['name', 'size', 'tone', 'label']),
        component('Card', 'A block about one subject, or an item that opens something.', 'Um bloco sobre um assunto, ou um item que abre algo.', ['title', 'description', 'footer', 'onPress']),
        component('ListItem', 'A row of a list: settings, people, files.', 'Uma linha de lista: ajustes, pessoas, arquivos.', ['title', 'description', 'value', 'icon', 'trailing', 'onPress']),
        component('Divider', 'A line between two groups, with an optional short text.', 'Uma linha entre dois grupos, com um texto curto opcional.', ['label']),
        component('Avatar', 'The picture of a person or a company, or the initials.', 'A foto de uma pessoa ou empresa, ou as iniciais.', ['name', 'source', 'size', 'decorative']),
      ),
    ),
    section(
      l('Actions and navigation', 'Ações e navegação'),
      components(
        'Components for actions and navigation',
        'Componentes de ação e navegação',
        component('Button', 'Any action. Use one <code>primary</code> per area, and <code>danger</code> for what cannot be undone.', 'Qualquer ação. Use um <code>primary</code> por área e <code>danger</code> para o que não pode ser desfeito.', ['label', 'onPress', 'variant', 'icon', 'loading', 'disabled']),
        component('Tabs', 'Views in the same place. <code>segmented</code> also works for two to four short options.', 'Vistas no mesmo lugar. O <code>segmented</code> também serve para duas a quatro opções curtas.', ['label', 'items', 'value', 'onChange', 'variant']),
        component('Sheet', 'Detail, filters or a short choice over the screen. With <code>dialog</code>, a decision.', 'Detalhes, filtros ou uma escolha curta sobre a tela. Com <code>dialog</code>, serve para uma decisão.', ['open', 'onClose', 'title', 'footer', 'presentation', 'returnFocusRef']),
        component('CommandPalette', 'Search over the pages and actions of an app with many destinations.', 'Busca nas páginas e ações de um app com muitos destinos.', ['open', 'onClose', 'title', 'searchLabel', 'items', 'onSelect']),
      ),
    ),
    section(
      l('Fields', 'Campos'),
      components(
        'Components for fields',
        'Componentes de campo',
        component('Input', 'Text, number, e-mail, password or search.', 'Texto, número, e-mail, senha ou busca.', ['label', 'hint', 'error', 'icon', 'prefix', 'suffix', 'clearable', 'secureTextEntry']),
        component('Select', 'One choice among several. Pass <code>searchLabel</code> from about ten options up.', 'Uma escolha entre várias. Passe <code>searchLabel</code> a partir de umas dez opções.', ['label', 'options', 'value', 'onChange', 'searchLabel']),
        component('DateField', 'A day near today, with limits.', 'Um dia próximo de hoje, com limites.', ['label', 'value', 'onChange', 'min', 'max', 'disabledDays']),
        component('Stepper', 'A small number: quantity, people, nights.', 'Um número pequeno: quantidade, pessoas, noites.', ['label', 'value', 'onChange', 'min', 'max', 'step']),
        component('Checkbox', 'Something to accept or include, sent with the form.', 'Algo para aceitar ou incluir, enviado com o formulário.', ['label', 'checked', 'onChange', 'error']),
        component('Switch', 'A setting that takes effect at once.', 'Um ajuste que tem efeito imediato.', ['label', 'value', 'onChange', 'description']),
        component('Field', 'Label, hint and error around a control of your own.', 'Rótulo, dica e erro em volta de um controle seu.', ['label', 'hint', 'error', 'children']),
      ),
      p(
        'The <a href="/docs/ui-native/forms/">forms guide</a> puts them together.',
        'O <a href="/docs/ui-native/forms/">guia de formulários</a> junta todos eles.',
      ),
    ),
    section(
      l('Status and waiting', 'Estado e espera'),
      components(
        'Components for status and waiting',
        'Componentes de estado e espera',
        component('Badge', 'The state of an item, in one or two words.', 'O estado de um item, em uma ou duas palavras.', ['label', 'tone', 'dot', 'icon']),
        component('Alert', 'A message that stays on the screen, with an optional action.', 'Uma mensagem que fica na tela, com ação opcional.', ['title', 'children', 'tone', 'action', 'onDismiss', 'live']),
        component('ToastProvider', 'The region of the short messages. Show one with <code>useToast()</code>.', 'A região das mensagens curtas. Mostre uma com <code>useToast()</code>.', ['children']),
        component('EmptyState', 'An empty list, a search with no result or a load that failed.', 'Uma lista vazia, uma busca sem resultados ou um carregamento que falhou.', ['title', 'description', 'icon', 'tone', 'action']),
        component('Skeleton', 'A wait for content whose shape you know.', 'A espera por um conteúdo de forma conhecida.', ['lines', 'height', 'width', 'radius']),
        component('Loading', 'A wait with no known shape.', 'Uma espera sem forma conhecida.', ['label', 'inline']),
        component('ProgressBar', 'Progress with a known length, such as an upload.', 'Progresso com tamanho conhecido, como o envio de um arquivo.', ['label', 'value', 'max', 'valueText']),
      ),
      p(
        'A toast is for the result of an action. It stays five seconds, or until the person closes it when it has an <code>action</code>, such as “Undo”. An error the person has to fix goes in an <code>Alert</code> or in the <code>error</code> of the field.',
        'O aviso é para o resultado de uma ação. Ele some em cinco segundos, ou só quando a pessoa fecha, se tiver uma <code>action</code>, como “Desfazer”. Um erro que a pessoa precisa corrigir vai num <code>Alert</code> ou no <code>error</code> do campo.',
      ),
    ),
    section(
      l('Hooks', 'Hooks'),
      table(
        l('Hooks of @tupik/ui-native', 'Hooks do @tupik/ui-native'),
        [l('Hook', 'Hook'), l('What it gives you', 'O que devolve')],
        [
          ['<code>useTheme()</code>', l('The theme on screen: colours, spacing, motion, insets and locale.', 'O tema em uso: cores, espaçamentos, movimento, áreas seguras e idioma.')],
          ['<code>useToast()</code>', l('<code>show(options)</code>, which returns an id, and <code>dismiss(id)</code>.', '<code>show(options)</code>, que devolve um id, e <code>dismiss(id)</code>.')],
          ['<code>usePresence(visible)</code>', l('Entrance and exit of something that comes and goes.', 'Entrada e saída de algo que vai e vem.')],
          ['<code>usePressScale()</code>', l('The press feedback of <code>Button</code>, for a control of your own.', 'O feedback de toque do <code>Button</code>, para um controle seu.')],
          ['<code>useReduceMotion()</code>', l('Whether the system asks for less motion.', 'Se o sistema pede menos movimento.')],
        ],
      ),
      p(
        '<code>makeStyles</code> creates one more hook, with the styles of your component. See <a href="/docs/ui-native/theme/">theme and brands</a> and <a href="/docs/ui-native/motion/">motion</a>.',
        'O <code>makeStyles</code> cria mais um hook, com os estilos do seu componente. Veja <a href="/docs/ui-native/theme/">tema e marcas</a> e <a href="/docs/ui-native/motion/">movimento</a>.',
      ),
    ),
    section(
      l('Example: a list with its states', 'Exemplo: uma lista com seus estados'),
      p(
        'Waiting, failed, empty and ready each have their own component. The row is one button, so what the <code>Badge</code> says also goes in its <code>accessibilityLabel</code>.',
        'Cada estado tem o seu componente: espera, falha, vazia e pronta. A linha é um botão só, então o que o <code>Badge</code> diz também vai no <code>accessibilityLabel</code> dela.',
      ),
      snippet('OrdersScreen.tsx'),
    ),
    section(
      l('Example: confirm a decision', 'Exemplo: confirmar uma decisão'),
      p(
        'The dialog says what will be lost, and only its button is <code>danger</code>. With <code>returnFocusRef</code>, the screen reader goes back to the button that opened it.',
        'O diálogo diz o que será perdido, e só o botão de confirmação é <code>danger</code>. Com o <code>returnFocusRef</code>, o leitor de tela volta ao botão que abriu o diálogo.',
      ),
      snippet('CancelOrder.tsx'),
      list(
        l(
          'iOS shows one <code>Sheet</code> at a time. Open the next one in <code>onClosed</code>, not in <code>onClose</code>.',
          'O iOS mostra um <code>Sheet</code> por vez. Abra o próximo no <code>onClosed</code>, não no <code>onClose</code>.',
        ),
        l(
          'Set <code>dismissOnBackdrop={false}</code> when a press outside would lose what the person typed.',
          'Use <code>dismissOnBackdrop={false}</code> quando um toque fora perderia o que a pessoa digitou.',
        ),
      ),
    ),
  ],
};
