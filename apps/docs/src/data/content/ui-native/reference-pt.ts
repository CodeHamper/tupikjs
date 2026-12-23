/**
 * Português dos textos de `reference.generated.json`, pela frase em inglês que o pacote escreve. Quando uma frase muda no
 * pacote, a chave antiga deixa de valer e o teste aponta a que falta e a que sobra. Um texto só de código não entra aqui.
 */

/** Descrições das props. */
const propsPt = {
  'Content.':
    'Conteúdo.',
  '`light`, `dark` or `auto` (the system setting).':
    '`light`, `dark` ou `auto` (o ajuste do sistema).',
  'Brand preset, the same names as `data-brand` on the web.':
    'Marca pronta, com os mesmos nomes do `data-brand` na web.',
  'Colours that replace the preset in each scheme, for a brand that is not one of the presets.':
    'Cores que substituem as da marca pronta em cada esquema, para uma marca que não é uma delas.',
  'Families already loaded by the app (expo-font, for example). The system font is used without them.':
    'Famílias que o app já carregou (com o expo-font, por exemplo). Sem elas, vale a fonte do sistema.',
  'Safe area of the screen. Pass the value of your safe-area library; sheets and toasts keep out of it.':
    'Área segura da tela. Passe o valor da sua biblioteca de área segura; folhas e avisos ficam fora dela.',
  'Draws the icons: `svgIcons` of `@tupik/ui-native/icons`, which needs `react-native-svg`. Without it, the components use a text mark for the few icons of their own.':
    'Desenha os ícones: `svgIcons` de `@tupik/ui-native/icons`, que precisa do `react-native-svg`. Sem isso, os componentes usam uma marca de texto nos poucos ícones próprios.',
  'BCP 47 tag used to format dates.':
    'Idioma, como etiqueta BCP 47, usado para formatar datas.',
  'Text the components write by themselves.':
    'Textos que os componentes escrevem sozinhos.',
  'Role of the text: `display` once per screen, `title` for a section, `heading` for a block.':
    'Papel do texto: `display` uma vez por tela, `title` para uma seção, `heading` para um bloco.',
  'Semantic colour.':
    'Cor semântica.',
  'Weight, when the one of the variant does not fit.':
    'Peso, quando o da variante não serve.',
  'Ref of the native component.':
    'Ref do componente nativo.',
  'Name of the icon, the same as in `@tupik/ui-icons`.':
    'Nome do ícone, o mesmo do `@tupik/ui-icons`.',
  'Side of the icon: a step or a number of dp. It grows with the font size of the system, like the text next to it.':
    'Lado do ícone: um tamanho nomeado ou um número de dp. Cresce com o tamanho de fonte do sistema, como o texto ao lado.',
  'Semantic colour, the same names as in `Text`.':
    'Cor semântica, com os mesmos nomes do `Text`.',
  'Colour of the theme that has no tone, as `colors.onPrimary`. Wins over `tone`.':
    'Cor do tema que não tem um tom, como `colors.onPrimary`. Tem prioridade sobre `tone`.',
  'Accessible name, for an icon that says something no text says. Without it, the icon is hidden from assistive technology.':
    'Nome acessível, para um ícone que diz algo que nenhum texto diz. Sem ele, o ícone fica escondido da tecnologia assistiva.',
  'Style of the outer view: margins, `flex`, `alignSelf`.':
    'Estilo da view externa: margens, `flex`, `alignSelf`.',
  'Text of the button and its accessible name.':
    'Texto do botão e o seu nome acessível.',
  'Called on press. Not called while `disabled` or `loading`.':
    'Chamada ao tocar. Não é chamada com `disabled` ou `loading`.',
  'Weight of the action. One `primary` per area; `danger` only for what cannot be undone.':
    'Peso da ação. Um `primary` por área; `danger` só para o que não pode ser desfeito.',
  'Height of the drawing. The touch target is at least 44 dp in every size.':
    'Altura do desenho. A área de toque tem pelo menos 44 dp em todos os tamanhos.',
  'Shows a spinner over the label, blocks the press and tells assistive technology the button is busy.':
    'Mostra um indicador sobre o rótulo, trava o toque e diz à tecnologia assistiva que o botão está ocupado.',
  'Blocks the press and fades the button.':
    'Trava o toque e esmaece o botão.',
  'Icon before the label, hidden from assistive technology: a name of the set, or a function that draws another one with the colour of the label and a size in dp.':
    'Ícone antes do rótulo, escondido da tecnologia assistiva: um nome do conjunto, ou uma função que desenha outro com a cor do rótulo e um tamanho em dp.',
  'Icon after the label: a direction (`arrow-right`) or something that opens (`chevron-down`).':
    'Ícone depois do rótulo: uma direção (`arrow-right`) ou algo que abre (`chevron-down`).',
  'Shows only the icon. `label` stays as the accessible name.':
    'Mostra só o ícone. O `label` continua como nome acessível.',
  'What happens after the press, when the label does not say it.':
    'O que acontece depois do toque, quando o rótulo não diz.',
  'Style of the touch area: margins, `flex`, `alignSelf`.':
    'Estilo da área de toque: margens, `flex`, `alignSelf`.',
  'Identifier for tests.':
    'Identificador para testes.',
  'Name of the field, written above the control. A placeholder is not a label.':
    'Nome do campo, escrito acima do controle. Um placeholder não é um rótulo.',
  'Help that stays on screen while the person types.':
    'Ajuda que fica na tela enquanto a pessoa digita.',
  'What is wrong and how to fix it. Its presence is the invalid state.':
    'O que está errado e como corrigir. A presença dele é o estado inválido.',
  'Marks the field as required.':
    'Marca o campo como obrigatório.',
  'Hides the written label, which stays as the accessible name.':
    'Esconde o rótulo escrito, que continua como nome acessível.',
  'Blocks editing and fades the field.':
    'Trava a edição e esmaece o campo.',
  'Shows a value the person can select and copy, but not change.':
    'Mostra um valor que a pessoa pode selecionar e copiar, mas não mudar.',
  'Icon at the start, for the kind of value: `search`, `mail`, `phone`.':
    'Ícone no início, para o tipo de valor: `search`, `mail`, `phone`.',
  'Short text before the value, as a currency. Said with the label.':
    'Texto curto antes do valor, como uma moeda. É lido com o rótulo.',
  'Short text after the value, as a unit. Said with the label.':
    'Texto curto depois do valor, como uma unidade. É lido com o rótulo.',
  'Shows a button that empties the field while it has a value.':
    'Mostra um botão que esvazia o campo enquanto ele tem valor.',
  'Shows a spinner at the end, for a check that runs while the person types.':
    'Mostra um indicador no fim, para uma verificação que roda enquanto a pessoa digita.',
  'Hides the text, with a button that shows it.':
    'Esconde o texto, com um botão que o mostra.',
  'Style of the whole field, label included.':
    'Estilo do campo inteiro, com o rótulo.',
  'Name of the field, written above the control.':
    'Nome do campo, escrito acima do controle.',
  'Hides the written label, which stays as the accessible name. Only where the screen already says it.':
    'Esconde o rótulo escrito, que continua como nome acessível. Só onde a tela já diz o que é.',
  'Draws the control. Spread `a11y` on the native component that takes the focus.':
    'Desenha o controle. Espalhe `a11y` no componente nativo que recebe o foco.',
  'Style of the whole field.':
    'Estilo do campo inteiro.',
  'Chosen day as `YYYY-MM-DD`, or `null`. The same text an HTML date input uses.':
    'Dia escolhido como `YYYY-MM-DD`, ou `null`. O mesmo texto que um campo de data do HTML usa.',
  'Called with the new day, or `null` when cleared.':
    'Chamada com o novo dia, ou `null` quando a pessoa limpa o campo.',
  'Help that stays on screen.':
    'Ajuda que fica na tela.',
  'Marks the field as required, which also removes the clear button.':
    'Marca o campo como obrigatório, o que também tira o botão de limpar.',
  'Text shown with no value. The default is the "choose a date" message of the theme.':
    'Texto mostrado sem valor. O padrão é a mensagem "escolher uma data" do tema.',
  'First day that can be chosen (`YYYY-MM-DD`).':
    'Primeiro dia que se pode escolher (`YYYY-MM-DD`).',
  'Last day that can be chosen (`YYYY-MM-DD`).':
    'Último dia que se pode escolher (`YYYY-MM-DD`).',
  'Days of the week that cannot be chosen, 0 (Sunday) to 6.':
    'Dias da semana que não se pode escolher, de 0 (domingo) a 6.',
  'First column of the calendar, 0 (Sunday) to 6.':
    'Primeira coluna do calendário, de 0 (domingo) a 6.',
  'Blocks the field.':
    'Trava o campo.',
  'Replaces the built-in calendar, for example with the date picker of the platform.':
    'Substitui o calendário do pacote, por exemplo pelo seletor de data da plataforma.',
  'Title of the card, a heading.':
    'Título do cartão, um cabeçalho.',
  'One or two lines under the title.':
    'Uma ou duas linhas embaixo do título.',
  'Drawing or badge at the end of the title row.':
    'Desenho ou selo no fim da linha do título.',
  'Surface: `muted` for secondary content, `elevated` for the one card that stands out.':
    'Superfície: `muted` para conteúdo secundário, `elevated` para o único cartão que se destaca.',
  'Makes the whole card one button. Do not put another control inside it.':
    'Faz do cartão inteiro um botão. Não ponha outro controle dentro dele.',
  'Accessible name of the pressable card: what it opens.':
    'Nome acessível do cartão que se toca: o que ele abre.',
  'Actions of the card, in a row at the end.':
    'Ações do cartão, numa linha no fim.',
  'One or two words. The text says the status: the colour only reinforces it.':
    'Uma ou duas palavras. O texto diz o estado: a cor só reforça.',
  'Meaning of the badge.':
    'Significado do selo.',
  'Dot before the text, for a live status.':
    'Ponto antes do texto, para um estado ao vivo.',
  'Icon before the text, in place of the dot.':
    'Ícone antes do texto, no lugar do ponto.',
  'What happened, in one sentence.':
    'O que aconteceu, em uma frase.',
  'Detail and what to do next.':
    'Detalhe e o que fazer em seguida.',
  'Meaning of the message.':
    'Significado da mensagem.',
  'One action, written as a link.':
    'Uma ação, escrita como link.',
  'Shows a close button and is called by it.':
    'Mostra um botão de fechar, que chama esta função.',
  'How it is announced. `off` for a message that is part of the screen, `polite` for one that appears after an action, `assertive` for an error that stops the person.':
    'Como é anunciada. `off` para uma mensagem que faz parte da tela, `polite` para uma que aparece depois de uma ação, `assertive` para um erro que impede a pessoa de seguir.',
  'Whether it is on screen.':
    'Se está na tela.',
  'Called by the close button, the area outside, the Android back button and the escape gesture.':
    'Chamada pelo botão de fechar, por um toque fora, pelo botão Voltar do Android e pelo gesto de escape.',
  'Title and accessible name.':
    'Título e nome acessível.',
  'Actions, in a row that stays below the content.':
    'Ações, numa linha que fica embaixo do conteúdo.',
  '`sheet` rises from the bottom; `dialog` is centred, for a short decision.':
    '`sheet` sobe da base; `dialog` fica no centro, para uma decisão curta.',
  'Whether a press outside closes it. Turn it off when closing loses what the person typed.':
    'Se um toque fora fecha. Desligue quando fechar faria a pessoa perder o que digitou.',
  'Whether the content scrolls. Turn it off when the content is a list that scrolls by itself.':
    'Se o conteúdo rola. Desligue quando ele é uma lista que rola sozinha.',
  'Field that takes the focus on opening, with the keyboard. The default is the title, read by the screen reader.':
    'Campo que recebe o foco ao abrir, com o teclado. O padrão é o título, lido pelo leitor de tela.',
  'Called when it has left the screen. Open another `Sheet` here, not in `onClose`: iOS shows one at a time.':
    'Chamada quando já saiu da tela. Abra outro `Sheet` aqui, não no `onClose`: o iOS mostra um por vez.',
  'Component that gets the focus back after closing: usually the button that opened it.':
    'Componente que recebe o foco de volta ao fechar: em geral, o botão que abriu.',
  'Accessible name of the group: what the tabs choose.':
    'Nome acessível do grupo: o que as abas escolhem.',
  'The tabs, in order.':
    'As abas, em ordem.',
  'Value of the selected tab.':
    'Valor da aba selecionada.',
  'Called with the value of the pressed tab. Not called for the selected one.':
    'Chamada com o valor da aba tocada. Não é chamada para a que já está selecionada.',
  '`underline` for the sections of a screen; `segmented` for two to four short options.':
    '`underline` para as seções de uma tela; `segmented` para duas a quatro opções curtas.',
  'Content of the selected tab.':
    'Conteúdo da aba selecionada.',
  'What is loading, written next to the spinner ("Loading invoices…").':
    'O que está carregando, escrito ao lado do indicador ("Carregando faturas…").',
  'Spinner and text in one line, for a part of the screen.':
    'Indicador e texto numa linha só, para uma parte da tela.',
  'Width, in dp or percent.':
    'Largura, em dp ou porcentagem.',
  'Height of each line, in dp.':
    'Altura de cada linha, em dp.',
  'Number of lines. The last of several is shorter, like a paragraph.':
    'Número de linhas. Quando há várias, a última é mais curta, como num parágrafo.',
  'Corner radius of each line.':
    'Raio do canto de cada linha.',
  'Called when it closes, after a choice included.':
    'Chamada quando fecha, inclusive depois de uma escolha.',
  'Label of the search field, also used as its placeholder.':
    'Rótulo do campo de busca, usado também como placeholder.',
  'Pages and actions, in the order they are shown.':
    'Páginas e ações, na ordem em que aparecem.',
  'Called with the value of the chosen item.':
    'Chamada com o valor do item escolhido.',
  'Shows a spinner with this text in place of the list, while the items arrive.':
    'Mostra um indicador com este texto no lugar da lista, enquanto os itens não chegam.',
  'Text shown when nothing matches.':
    'Texto mostrado quando nada corresponde à busca.',
  'Component that gets the focus back after closing.':
    'Componente que recebe o foco de volta ao fechar.',
  'Content, in a column with 20 dp between its parts.':
    'Conteúdo, numa coluna com 20 dp entre as partes.',
  'Whether the content scrolls. Turn it off when it is a list that scrolls by itself.':
    'Se o conteúdo rola. Desligue quando é uma lista que rola sozinha.',
  'Actions that stay at the bottom, above the keyboard and the system bar.':
    'Ações que ficam na base, acima do teclado e da barra do sistema.',
  'Keeps the content out of the status bar. Turn it on when there is no header above the screen.':
    'Mantém o conteúdo fora da barra de status. Ligue quando não há cabeçalho acima da tela.',
  'Largest width of the content, centred on a tablet.':
    'Maior largura do conteúdo, centralizado no tablet.',
  'Loads the content again when the person pulls it down. Not on the web, and not with `scroll` off.':
    'Carrega o conteúdo de novo quando a pessoa puxa a tela para baixo. Não funciona na web nem com `scroll` desligado.',
  'Whether that load is running.':
    'Se essa carga está em andamento.',
  'Style of the content: `gap`, padding.':
    'Estilo do conteúdo: `gap`, espaço interno.',
  'Text of the row.':
    'Texto da linha.',
  'Second line.':
    'Segunda linha.',
  'Short value at the end of the row, as the current choice of a setting.':
    'Valor curto no fim da linha, como a escolha atual de um ajuste.',
  'Icon at the start.':
    'Ícone no início.',
  'Drawing at the start in place of the icon, as an `Avatar`.':
    'Desenho no início, no lugar do ícone, como um `Avatar`.',
  'Drawing at the end, as a `Badge`. It takes the place of the arrow of a pressable row.':
    'Desenho no fim, como um `Badge`. Ocupa o lugar da seta de uma linha que se toca.',
  'Makes the whole row one button, with an arrow at the end. Do not put another control inside it.':
    'Faz da linha inteira um botão, com uma seta no fim. Não ponha outro controle dentro dela.',
  'Blocks the press and fades the row.':
    'Trava o toque e esmaece a linha.',
  'Accessible name of a pressable row. The default is the title, the description and the value: add what `trailing` says.':
    'Nome acessível de uma linha que se toca. O padrão é o título, a descrição e o valor: acrescente o que o `trailing` diz.',
  'Short text in the middle of the line ("or").':
    'Texto curto no meio da linha ("ou").',
  'Name of the person or of the company: the accessible name, and the source of the initials.':
    'Nome da pessoa ou da empresa: o nome acessível, e de onde saem as iniciais.',
  'Picture. The initials are shown without it, and when it does not load.':
    'Foto. As iniciais aparecem sem ela e quando ela não carrega.',
  'Side of the circle: 32, 40 or 56 dp.':
    'Lado do círculo: 32, 40 ou 56 dp.',
  'Hides it from assistive technology. Turn it on when the name is written next to it.':
    'Esconde da tecnologia assistiva. Ligue quando o nome está escrito ao lado.',
  "Whether it is marked. `'mixed'` is for a box over a list where only some are.":
    "Se está marcada. `'mixed'` é para uma caixa acima de uma lista em que só alguns itens estão marcados.",
  "Called with the new state. A `'mixed'` box becomes marked.":
    "Chamada com o novo estado. Uma caixa `'mixed'` passa a marcada.",
  'Marks the box as required, as the acceptance of the terms.':
    'Marca a caixa como obrigatória, como o aceite dos termos.',
  'What is on when it is marked. A press on it counts as a press on the control.':
    'O que vale quando está marcado. Um toque no rótulo conta como um toque no controle.',
  'Help under the label.':
    'Ajuda embaixo do rótulo.',
  'Blocks the press and fades the control.':
    'Trava o toque e esmaece o controle.',
  'Whether it is on.':
    'Se está ligado.',
  'Called with the new state.':
    'Chamada com o novo estado.',
  'The options, in order.':
    'As opções, em ordem.',
  'Value of the chosen option, or `null`.':
    'Valor da opção escolhida, ou `null`.',
  'Called with the value of the chosen option.':
    'Chamada com o valor da opção escolhida.',
  'Text shown with no value. The default is the "choose an option" message of the theme.':
    'Texto mostrado sem valor. O padrão é a mensagem "escolher uma opção" do tema.',
  'Label of a search field over the options. Use it from about ten options up.':
    'Rótulo de um campo de busca acima das opções. Use a partir de umas dez opções.',
  'Current number.':
    'Número atual.',
  'Called with the new number, inside the limits.':
    'Chamada com o novo número, dentro dos limites.',
  'Smallest number.':
    'Menor número.',
  'Largest number.':
    'Maior número.',
  'How much each press adds or takes.':
    'Quanto cada toque soma ou tira.',
  "Writes the number, with its unit. The default is the format of the theme's locale.":
    'Escreve o número, com a unidade. O padrão é o formato do idioma do tema.',
  'What is advancing, written above the bar.':
    'O que está avançando, escrito acima da barra.',
  'How much is done. A number out of the limits is moved to the nearest one.':
    'Quanto já foi feito. Um número fora dos limites vai para o limite mais próximo.',
  'The value of a full bar.':
    'O valor da barra cheia.',
  'Text of the value, written at the end of the label. The default is the percentage.':
    'Texto do valor, escrito no fim do rótulo. O padrão é a porcentagem.',
  'Hides the label and the value, which stay for assistive technology.':
    'Esconde o rótulo e o valor, que continuam para a tecnologia assistiva.',
  'What is missing or what failed, in one sentence.':
    'O que falta ou o que falhou, em uma frase.',
  'Why, and what to do now.':
    'Por quê, e o que fazer agora.',
  'Icon over the title.':
    'Ícone acima do título.',
  '`danger` for content that did not load. It is announced when it appears.':
    '`danger` para conteúdo que não carregou. É anunciado quando aparece.',
  'The way out: create the first item, clear the filter, try again.':
    'A saída: criar o primeiro item, limpar o filtro, tentar de novo.',
} as const;

/** Resumo, uso e acessibilidade de cada componente. */
const componentsPt = {
  'Text with the type scale and the semantic colours of the theme.':
    'Texto com a escala tipográfica e as cores semânticas do tema.',
  'Every text on the screen.':
    'Todo texto da tela.',
  'Do not set `fontSize` or `color` in `style`: use `variant` and `tone`.':
    'Não defina `fontSize` nem `color` no `style`: use `variant` e `tone`.',
  '`display`, `title` and `heading` have the heading role; on the web they also have level 1, 2 and 3.':
    '`display`, `title` e `heading` têm o papel de cabeçalho; na web, têm também os níveis 1, 2 e 3.',
  'Text grows with the font size of the system. Do not turn `allowFontScaling` off.':
    'O texto cresce com o tamanho de fonte do sistema. Não desligue o `allowFontScaling`.',
  'One icon of the Tupik UI set, in the size of the text and in a colour of the theme.':
    'Um ícone do conjunto do Tupik UI, no tamanho do texto e numa cor do tema.',
  'Next to a text it reinforces. `Button`, `Input`, `Tabs`, `ListItem`, `Badge` and `EmptyState` take the name in `icon`.':
    'Ao lado de um texto que ele reforça. `Button`, `Input`, `Tabs`, `ListItem`, `Badge` e `EmptyState` recebem o nome em `icon`.',
  'Not alone as a control: use `Button` with `iconOnly`. Never an emoji or a character in its place.':
    'Não use sozinho como controle: use `Button` com `iconOnly`. Nunca um emoji ou um caractere no lugar dele.',
  'Hidden from assistive technology, unless it has a `label`.':
    'Fica escondido da tecnologia assistiva, a não ser que tenha um `label`.',
  'Grows with the font size of the system, up to 1.6 times.':
    'Cresce com o tamanho de fonte do sistema, até 1,6 vez.',
  'Arrows and chevrons to the side are mirrored in a right-to-left language.':
    'Setas e chevrons para os lados são espelhados num idioma da direita para a esquerda.',
  'Needs `icons` in `ThemeProvider`. Without it, only the few icons of the components have a text mark; the others are blank, with an error in the console.':
    'Precisa de `icons` no `ThemeProvider`. Sem isso, só os poucos ícones dos componentes têm uma marca de texto; os outros ficam em branco, com um erro no console.',
  'Action, in five weights and three sizes, with loading and disabled states.':
    'Ação, em cinco pesos e três tamanhos, com estados de espera e desabilitado.',
  'Something the person does: save, send, delete.':
    'Algo que a pessoa faz: salvar, enviar, excluir.',
  'No more than one `primary` per area. Not for choosing a view (`Tabs`).':
    'No máximo um `primary` por área. Não serve para escolher uma vista (`Tabs`).',
  'Touch target of at least 44 dp in every size.':
    'Área de toque de pelo menos 44 dp em todos os tamanhos.',
  '`label` is always the accessible name, with `iconOnly` too.':
    'O `label` é sempre o nome acessível, também com `iconOnly`.',
  'The drawing gives in a little under the finger, the touch area does not, and nothing moves with reduced motion.':
    'O desenho cede um pouco sob o dedo, a área de toque não, e nada se move com movimento reduzido.',
  '`loading` sets busy and disabled; the label stays, so the width does not jump.':
    '`loading` marca o botão como ocupado e desabilitado; o rótulo continua, então a largura não pula.',
  'Text field with its label, hint and error.':
    'Campo de texto com rótulo, dica e erro.',
  'Free text, numbers, e-mail, password, search. Takes every prop of the native `TextInput`, plus `icon`, `prefix`, `suffix`, `clearable` and `loading`.':
    'Texto livre, números, e-mail, senha, busca. Aceita toda prop do `TextInput` nativo, mais `icon`, `prefix`, `suffix`, `clearable` e `loading`.',
  'A placeholder does not replace `label` or `hint`. Dates go in `DateField`.':
    'Um placeholder não substitui `label` nem `hint`. Datas vão no `DateField`.',
  'Web: `aria-invalid`, `aria-required` and `aria-describedby`.':
    'Web: `aria-invalid`, `aria-required` e `aria-describedby`.',
  'Native has no invalid state: the name becomes "E-mail, invalid: <error>" and the hint is the accessibility hint.':
    'O nativo não tem estado inválido: o nome vira "E-mail, inválido: <erro>" e a dica é a dica de acessibilidade.',
  'The error is announced when it appears.':
    'O erro é anunciado quando aparece.',
  '`prefix` and `suffix` are said with the label. The clear and the show password buttons have names of their own.':
    '`prefix` e `suffix` são lidos com o rótulo. Os botões de limpar e de mostrar a senha têm nomes próprios.',
  'Set `autoComplete`, `textContentType` and `keyboardType` so the system can help.':
    'Defina `autoComplete`, `textContentType` e `keyboardType` para que o sistema possa ajudar.',
  'Label, hint and error around a control of your own.':
    'Rótulo, dica e erro em volta de um controle seu.',
  'A control this package does not have (a colour picker, a slider).':
    'Um controle que este pacote não tem (um seletor de cor, um controle deslizante).',
  'Do not wrap `Input` or `DateField`: they already have it.':
    'Não ponha em volta de `Input` nem de `DateField`: eles já trazem isso.',
  'Spread `a11y` on the component that takes the focus: without it the control has no name.':
    'Espalhe `a11y` no componente que recebe o foco: sem isso, o controle não tem nome.',
  'Field for one day, with a calendar in a sheet and limits.':
    'Campo para um dia, com um calendário numa folha e limites.',
  'A day near today: delivery, due date, booking.':
    'Um dia próximo de hoje: entrega, vencimento, reserva.',
  'For a birth date, prefer an `Input` with a numeric keyboard: the calendar goes by months and years, not by decades.':
    'Para data de nascimento, prefira um `Input` com teclado numérico: o calendário anda por meses e anos, não por décadas.',
  'Each day is a button named with the full date and the weekday; blocked days are disabled and struck through.':
    'Cada dia é um botão com a data completa e o dia da semana no nome; dias bloqueados ficam desabilitados e riscados.',
  'The month is announced when it changes. A press on it opens the months of the year.':
    'O mês é anunciado quando muda. Um toque nele abre os meses do ano.',
  'A value that is not a real day is shown as empty and does not break the calendar.':
    'Um valor que não é um dia real aparece como vazio e não quebra o calendário.',
  'Surface that groups one subject, with title, description and actions.':
    'Superfície que agrupa um assunto, com título, descrição e ações.',
  'An item of a list, a block of a detail screen.':
    'Um item de lista, um bloco de uma tela de detalhe.',
  'No card inside a card. With `onPress`, no other control inside.':
    'Não ponha um cartão dentro de outro. Com `onPress`, não coloque outro controle dentro dele.',
  'A pressable card is one button: `accessibilityLabel` is required and says what it opens.':
    'Um cartão que se toca é um botão só: o `accessibilityLabel` é obrigatório e diz o que ele abre.',
  'Short status next to what it describes.':
    'Estado curto ao lado do que ele descreve.',
  'State of an item: paid, late, new.':
    'Estado de um item: pago, atrasado, novo.',
  'Not a button and not a filter. No sentences.':
    'Não é botão nem filtro. Sem frases.',
  'The text says the status. The colour and the dot only reinforce it.':
    'O texto diz o estado. A cor e o ponto só reforçam.',
  'Message in the flow of the screen, with an optional action and close button.':
    'Mensagem no fluxo da tela, com ação e botão de fechar opcionais.',
  'Something that stays true while the person is on the screen: a failure to load, a limit reached.':
    'Algo que continua valendo enquanto a pessoa está na tela: uma falha ao carregar, um limite atingido.',
  'The result of an action that already ended goes in a toast. An error of one field goes in `error`.':
    'O resultado de uma ação que já terminou vai num aviso. O erro de um campo vai em `error`.',
  'Set `live="polite"` when it appears after an action, and `live="assertive"` for an error that stops the person.':
    'Use `live="polite"` quando aparece depois de uma ação, e `live="assertive"` para um erro que impede a pessoa de seguir.',
  'An icon for each tone carries the meaning without the colour.':
    'Um ícone para cada tom leva o significado sem depender da cor.',
  'Content over the screen, from the bottom (`sheet`) or centred (`dialog`).':
    'Conteúdo sobre a tela, vindo da base (`sheet`) ou centralizado (`dialog`).',
  '`sheet` for the detail of an item, filters and short choices; `dialog` for a decision.':
    '`sheet` para o detalhe de um item, filtros e escolhas curtas; `dialog` para uma decisão.',
  'Never one inside another (the calendar of a `DateField` can be). A long form deserves its own screen.':
    'Nunca uma folha dentro de outra (o calendário de um `DateField` pode ser uma delas). Um formulário longo merece a própria tela.',
  'The screen reader goes to the title on opening; the rest of the app cannot be reached.':
    'O leitor de tela vai para o título ao abrir; o resto do app fica fora de alcance.',
  'Closes with the button, the area outside, the Android back button and the iOS escape gesture.':
    'Fecha pelo botão, por um toque fora, pelo botão Voltar do Android e pelo gesto de escape do iOS.',
  'Pass `returnFocusRef` with the ref of the button that opened it: it gets the focus after the exit.':
    'Passe `returnFocusRef` com a ref do botão que abriu: ele recebe o foco depois da saída.',
  '`initialFocusRef` gives the focus to a field instead of the title.':
    '`initialFocusRef` dá o foco a um campo em vez do título.',
  'With reduced motion it opens and closes at once.':
    'Com movimento reduzido, abre e fecha na hora.',
  'Chooses one view among a few that share the same place.':
    'Escolhe uma vista entre poucas que ocupam o mesmo lugar.',
  'Not the main navigation of the app: that is the job of the router.':
    'Não é a navegação principal do app: isso é trabalho do roteador.',
  '`label` names the group; each tab says whether it is selected.':
    'O `label` dá nome ao grupo; cada aba diz se está selecionada.',
  'The panel is named after the tab.':
    'O painel leva o nome da aba.',
  'The mark slides to the new tab, or jumps with reduced motion.':
    'A marca desliza até a nova aba, ou pula com movimento reduzido.',
  'Region of the short messages shown by `useToast().show()`.':
    'Região das mensagens curtas mostradas por `useToast().show()`.',
  'The result of an action: saved, sent, removed (with undo).':
    'O resultado de uma ação: salvo, enviado, removido (com desfazer).',
  'Not for errors the person has to fix. It is drawn below an open `Sheet`: close the sheet first.':
    'Não serve para erros que a pessoa precisa corrigir. É desenhado por baixo de um `Sheet` aberto: feche a folha antes.',
  'Announced without taking the focus.':
    'É anunciado sem tomar o foco.',
  'Stays 5 seconds, or longer when Android asks for it. With an action, it stays until closed.':
    'Fica 5 segundos, ou mais quando o Android pede. Com uma ação, fica até ser fechado.',
  'The time stops while the person touches it, points at it or has the focus in it, and at least 1 second is left after that.':
    'O tempo para enquanto a pessoa toca nele, aponta para ele ou tem o foco nele, e depois disso resta pelo menos 1 segundo.',
  'At most three on screen: the oldest leaves first, one with an action only when all have one, and one being touched last.':
    'No máximo três na tela: o mais antigo sai primeiro, um com ação só sai quando todos têm uma, e um que está sendo tocado sai por último.',
  'Goes above the keyboard.':
    'Fica acima do teclado.',
  'Spinner with text, for a wait with no known shape.':
    'Indicador com texto, para uma espera sem forma conhecida.',
  'First load of a screen, or `inline` for a part of it.':
    'Primeira carga de uma tela, ou `inline` para uma parte dela.',
  'Inside a button, use `loading`. For content of known shape, use `Skeleton`.':
    'Dentro de um botão, use `loading`. Para conteúdo de forma conhecida, use `Skeleton`.',
  'The text is visible and announced.':
    'O texto é visível e anunciado.',
  'Place of content whose shape is known: a list, a card, a paragraph.':
    'Lugar de um conteúdo de forma conhecida: uma lista, um cartão, um parágrafo.',
  'While the first data of a list or card arrives.':
    'Enquanto os primeiros dados de uma lista ou de um cartão não chegam.',
  'Not for waits under a third of a second, and not over content that is already there.':
    'Não serve para esperas de menos de um terço de segundo, nem por cima de conteúdo que já está na tela.',
  'Hidden from assistive technology. Give the region `aria-busy` and a name, or announce the wait with `Loading`.':
    'Fica escondido da tecnologia assistiva. Dê à região um `aria-busy` e um nome, ou anuncie a espera com `Loading`.',
  'Does not pulse with reduced motion.':
    'Não pulsa com movimento reduzido.',
  'Search over the pages and actions of the app, in a sheet.':
    'Busca nas páginas e ações do app, numa folha.',
  'An app with more destinations than the navigation shows.':
    'Um app com mais destinos do que a navegação mostra.',
  'Not for searching data on the server, and not as the only way to an action.':
    'Não serve para buscar dados no servidor, nem como o único caminho para uma ação.',
  'The search field takes the focus on opening. With a keyboard, the arrows choose and Enter runs; Enter with no choice runs the first result.':
    'O campo de busca recebe o foco ao abrir. Com teclado, as setas escolhem e o Enter executa; o Enter sem escolha executa o primeiro resultado.',
  'The number of results is written and announced.':
    'O número de resultados é escrito e anunciado.',
  'The search ignores case and accents.':
    'A busca ignora maiúsculas e acentos.',
  'Base of a screen: background, safe area, keyboard, scroll and width on a tablet.':
    'Base de uma tela: fundo, área segura, teclado, rolagem e largura no tablet.',
  'The outside of every screen, with the main action in `footer` when it has to stay in sight.':
    'O lado de fora de toda tela, com a ação principal no `footer` quando ela precisa ficar à vista.',
  'Not inside another `Screen` or a `Sheet`. With a `FlatList`, set `scroll={false}`.':
    'Não use dentro de outro `Screen` nem de um `Sheet`. Com uma `FlatList`, use `scroll={false}`.',
  'The footer goes above the keyboard, and a press on a button works while the keyboard is open.':
    'O rodapé fica acima do teclado, e um toque num botão funciona com o teclado aberto.',
  'One row: icon or avatar, title, description, value and an arrow when it opens something.':
    'Uma linha: ícone ou avatar, título, descrição, valor e uma seta quando abre algo.',
  'Settings, people, files: many items of the same kind.':
    'Ajustes, pessoas, arquivos: muitos itens do mesmo tipo.',
  'With `onPress`, no other control inside. An item with a picture and actions is a `Card`.':
    'Com `onPress`, não coloque outro controle dentro. Um item com foto e ações é um `Card`.',
  'A pressable row is one button named with the title, the description and the value.':
    'Uma linha que se toca é um botão só, com o título, a descrição e o valor no nome.',
  'What `trailing` says goes in `accessibilityLabel`.':
    'O que o `trailing` diz vai no `accessibilityLabel`.',
  'Line between two groups, with an optional short text in the middle.':
    'Linha entre dois grupos, com um texto curto opcional no meio.',
  'Rows of a list, or two ways to do the same thing ("or").':
    'Linhas de uma lista, ou dois jeitos de fazer a mesma coisa ("ou").',
  'Not where space already separates the groups.':
    'Não use onde o espaço já separa os grupos.',
  'The line is hidden from assistive technology; the text is read.':
    'A linha fica escondida da tecnologia assistiva; o texto é lido.',
  'Picture of a person or of a company, or the initials of the name.':
    'Foto de uma pessoa ou de uma empresa, ou as iniciais do nome.',
  'Who sent, who is responsible, the account of the person.':
    'Quem enviou, quem é responsável, a conta da pessoa.',
  'Not for a product or a file: use a picture or an `Icon`.':
    'Não serve para um produto ou um arquivo: use uma foto ou um `Icon`.',
  'It is an image named with the person. With the name written next to it, set `decorative`.':
    'É uma imagem com o nome da pessoa. Com o nome escrito ao lado, use `decorative`.',
  'A picture that does not load gives place to the initials.':
    'Uma foto que não carrega dá lugar às iniciais.',
  'One thing to accept or to include, with its description and error.':
    'Algo para aceitar ou incluir, com descrição e erro.',
  'Terms, items to include, several choices of a list. It is sent with the form.':
    'Termos, itens a incluir, várias escolhas de uma lista. É enviado com o formulário.',
  'A setting that takes effect at once is a `Switch`. One choice among several is a `Select` or `Tabs`.':
    'Um ajuste com efeito imediato é um `Switch`. Uma escolha entre várias é um `Select` ou `Tabs`.',
  'The whole row is the target. The state can be `mixed`.':
    'A linha inteira é a área de toque. O estado pode ser `mixed`.',
  'The error follows the rule of the fields: part of the name on native, `aria-invalid` on the web.':
    'O erro segue a regra dos campos: parte do nome no nativo, `aria-invalid` na web.',
  'One setting that takes effect at once, with the whole row as the target.':
    'Um ajuste com efeito imediato, com a linha inteira como área de toque.',
  'On or off, with no button to save.':
    'Ligado ou desligado, sem botão de salvar.',
  'Inside a form with a submit button, use `Checkbox`.':
    'Dentro de um formulário com botão de enviar, use `Checkbox`.',
  'One element with the switch role, the label, the description and the state.':
    'Um elemento só, com o papel de interruptor, o rótulo, a descrição e o estado.',
  'The thumb jumps with reduced motion.':
    'O botão deslizante pula com movimento reduzido.',
  'Field for one choice among several, in a sheet, with an optional search.':
    'Campo para uma escolha entre várias, numa folha, com busca opcional.',
  'Five options or more, or options with a description. From about ten up, pass `searchLabel`.':
    'Cinco opções ou mais, ou opções com descrição. A partir de umas dez, passe `searchLabel`.',
  'Two to four short options are visible at once in `Tabs` with `variant="segmented"`.':
    'Duas a quatro opções curtas ficam todas à vista em `Tabs` com `variant="segmented"`.',
  'The control says its label, its value and its error. The options are radio buttons that say which one is chosen.':
    'O controle diz o rótulo, o valor e o erro. As opções são botões de rádio que dizem qual está escolhida.',
  'The focus goes back to the control after the choice.':
    'O foco volta ao controle depois da escolha.',
  'Field for a small number, changed one step at a time, with limits.':
    'Campo para um número pequeno, que muda um passo por vez, com limites.',
  'Quantity, people, nights.':
    'Quantidade, pessoas, noites.',
  'For a number that may be large, use `Input` with a numeric keyboard.':
    'Para um número que pode ser grande, use `Input` com teclado numérico.',
  'Native: one adjustable control. A swipe up or down changes the number, which is spoken.':
    'Nativo: um controle ajustável só. Deslizar para cima ou para baixo muda o número, que é falado.',
  'Web: a group with two named buttons, and the number is announced.':
    'Web: um grupo com dois botões com nome, e o número é anunciado.',
  'Advance of something with a known length, with the label and the value.':
    'Progresso de algo com tamanho conhecido, com o rótulo e o valor.',
  'An upload, the steps of a form, a limit of the plan.':
    'Um envio de arquivo, as etapas de um formulário, um limite do plano.',
  'For a wait with no known length, use `Loading`.':
    'Para uma espera sem duração conhecida, use `Loading`.',
  'One element with the progress role, the label and the value. The changes are not announced: say the end in a toast.':
    'Um elemento só, com o papel de progresso, o rótulo e o valor. As mudanças não são anunciadas: diga o fim num aviso.',
  'What a list or a screen shows when it is empty or did not load, with the way out.':
    'O que uma lista ou uma tela mostra quando está vazia ou não carregou, com o que fazer em seguida.',
  'First use, a search or a filter with no result, and a load that failed (`tone="danger"`).':
    'Primeiro uso, uma busca ou um filtro sem resultado, e um carregamento que falhou (`tone="danger"`).',
  'A failure next to content that is still there goes in an `Alert`.':
    'Uma falha ao lado de conteúdo que continua na tela vai num `Alert`.',
  'The title is a heading. With `tone="danger"` it is announced at once.':
    'O título é um cabeçalho. Com `tone="danger"`, é anunciado na hora.',
} as const;

/** Texto do AGENTS.md. */
const rulesPt = {
  'Instructions for coding agents, and for people, that write React Native and Expo screens with this package. Copy this file to the root of the project, or point the instructions of the editor to `node_modules/@tupik/ui-native/AGENTS.md`. Props, accepted values and tokens, as data: `node_modules/@tupik/ui-native/dist/manifest.json` (`@tupik/ui-native/manifest`).':
    'Instruções para agentes de código, e para pessoas, que escrevem telas em React Native e Expo com este pacote. Copie este arquivo para a raiz do projeto, ou aponte as instruções do editor para `node_modules/@tupik/ui-native/AGENTS.md`. Props, valores aceitos e tokens, como dados: `node_modules/@tupik/ui-native/dist/manifest.json` (`@tupik/ui-native/manifest`).',
  'This is not the CSS package. There are no classes, no `className` and no CSS variables here. For the web, use `@tupik/ui`.':
    'Este não é o pacote de CSS. Aqui não há classes, nem `className`, nem variáveis CSS. Para a web, use o `@tupik/ui`.',
  'Before writing':
    'Antes de escrever',
  'The root of the app has `ThemeProvider` and, inside it, `ToastProvider`. `insets` gets the value of the safe-area library and `icons` gets `svgIcons` from `@tupik/ui-native/icons`, which needs `react-native-svg` installed.':
    'A raiz do app tem o `ThemeProvider` e, dentro dele, o `ToastProvider`. `insets` recebe o valor da biblioteca de área segura e `icons` recebe o `svgIcons` de `@tupik/ui-native/icons`, que precisa do `react-native-svg` instalado.',
  'Read the entry of each component you will use in the manifest. **Do not invent a prop, a variant or a token**: strict TypeScript rejects them, so run `tsc --noEmit` before delivering.':
    'Leia no manifesto a entrada de cada componente que vai usar. **Não invente prop, variante ou token**: o TypeScript estrito recusa, então rode `tsc --noEmit` antes de entregar.',
  'Order of preference':
    'Ordem de preferência',
  '**A component of this package**: it brings colour, space, states and accessibility.':
    '**Um componente deste pacote**: ele já traz cor, espaço, estados e acessibilidade.',
  '**`View` with `makeStyles`**, using only tokens of the theme.':
    '**`View` com `makeStyles`**, usando só tokens do tema.',
  '**`Field` around a native control** (a slider, a map), when there is no component for it.':
    '**`Field` em volta de um controle nativo** (um controle deslizante, um mapa), quando não há componente para isso.',
  'Another library, only if nothing above solves it.':
    'Outra biblioteca, só se nada acima resolver.',
  'Which component':
    'Qual componente',
  'Need':
    'Necessidade',
  'Use':
    'Use',
  'Not':
    'Não use',
  'Any text':
    'Qualquer texto',
  '`Text` with `variant` and `tone`':
    '`Text` com `variant` e `tone`',
  '`Text` of `react-native` with a size and a colour':
    '`Text` do `react-native` com um tamanho e uma cor',
  'The outside of a screen':
    'O lado de fora de uma tela',
  '`ScrollView` with safe area and keyboard by hand':
    '`ScrollView` com área segura e teclado à mão',
  'An icon':
    'Um ícone',
  '`Icon`, or the `icon` prop of the component':
    '`Icon`, ou a prop `icon` do componente',
  'An emoji, a character or another icon library':
    'Um emoji, um caractere ou outra biblioteca de ícones',
  'An action':
    'Uma ação',
  '`Button`, with `icon` or `iconRight`':
    '`Button`, com `icon` ou `iconRight`',
  'A `Pressable` with a text':
    'Um `Pressable` com um texto',
  'Text, number, search':
    'Texto, número, busca',
  '`TextInput` with a label next to it':
    '`TextInput` com um rótulo ao lado',
  'A day':
    'Um dia',
  '`Input` with a mask, except for a birth date':
    '`Input` com máscara, exceto para data de nascimento',
  'One choice among several':
    'Uma escolha entre várias',
  '`Select`, with `searchLabel` from ten options up':
    '`Select`, com `searchLabel` a partir de dez opções',
  'A sheet with buttons':
    'Uma folha com botões',
  'One of two to four short options':
    'Uma entre duas a quatro opções curtas',
  '`Tabs` with `variant="segmented"`':
    '`Tabs` com `variant="segmented"`',
  'A small number':
    'Um número pequeno',
  '`Input` for a quantity':
    '`Input` para uma quantidade',
  'Something to accept or include in a form':
    'Algo para aceitar ou incluir num formulário',
  'A setting that takes effect at once':
    'Um ajuste com efeito imediato',
  '`Checkbox`, or the switch of `react-native` with no name':
    '`Checkbox`, ou o interruptor do `react-native` sem nome',
  'A control without a component':
    'Um controle sem componente',
  'A loose label':
    'Um rótulo solto',
  'An item or a block':
    'Um item ou um bloco',
  'Card inside a card':
    'Cartão dentro de cartão',
  'Many rows of the same kind':
    'Muitas linhas do mesmo tipo',
  '`ListItem`, with `Divider` between groups':
    '`ListItem`, com `Divider` entre grupos',
  'A `Card` for each row':
    'Um `Card` para cada linha',
  'A person or a company':
    'Uma pessoa ou uma empresa',
  'A letter in a `View`':
    'Uma letra numa `View`',
  'State of an item':
    'Estado de um item',
  'A coloured dot alone':
    'Só um ponto colorido',
  'A message that stays':
    'Uma mensagem que fica',
  'A toast':
    'Um aviso passageiro',
  'The result of an action':
    'O resultado de uma ação',
  '`ToastProvider` and `useToast()`':
    '`ToastProvider` e `useToast()`',
  '`Alert` of `react-native`':
    '`Alert` do `react-native`',
  'Detail, filters, short choice':
    'Detalhe, filtros, escolha curta',
  'A sheet inside a sheet':
    'Uma folha dentro de outra',
  'A decision':
    'Uma decisão',
  '`Sheet` with `presentation="dialog"`':
    '`Sheet` com `presentation="dialog"`',
  'A sheet with a long form':
    'Uma folha com um formulário longo',
  'Views in the same place':
    'Vistas no mesmo lugar',
  'The main navigation, which belongs to the router':
    'A navegação principal, que é do roteador',
  'Wait with a known shape':
    'Espera com forma conhecida',
  'A spinner in the middle of the list':
    'Um indicador no meio da lista',
  'Wait with no known shape':
    'Espera sem forma conhecida',
  '`ActivityIndicator` with no text':
    '`ActivityIndicator` sem texto',
  'Advance with a known length':
    'Progresso com tamanho conhecido',
  '`Loading` with a number in the text':
    '`Loading` com um número no texto',
  'Nothing to show, or a list that failed':
    'Nada a mostrar, ou uma lista que falhou',
  'A loose text':
    'Um texto solto',
  'Wait of an action':
    'Espera de uma ação',
  '`Button` with `loading`':
    '`Button` com `loading`',
  'Covering the whole screen':
    'Cobrir a tela inteira',
  'Many destinations':
    'Muitos destinos',
  'The only way to an action':
    'O único caminho para uma ação',
  'Design rules':
    'Regras de design',
  '**One `variant="primary"` per area** (screen, card, sheet). The others are `outline` (the default), `secondary` or `ghost`. `danger` only for what cannot be undone, after a `dialog` that says what will be lost.':
    '**Um `variant="primary"` por área** (tela, cartão, folha). Os outros são `outline` (o padrão), `secondary` ou `ghost`. `danger` só para o que não pode ser desfeito, depois de um `dialog` que diz o que será perdido.',
  '**Colours only from `theme.colors`.** Never a hex, `rgb()` or a named colour. A pair is a background with its text: `primary` with `onPrimary`, `danger` with `onDanger`, `inverse` with `onInverse`, `successSoft` with `successFg`.':
    '**Cores só de `theme.colors`.** Nunca um hex, `rgb()` ou uma cor pelo nome. Um par é um fundo com o seu texto: `primary` com `onPrimary`, `danger` com `onDanger`, `inverse` com `onInverse`, `successSoft` com `successFg`.',
  '**Space only from `theme.space`** (`space[4]` is 16), radius from `theme.radius`, shadow from `theme.shadows`. Prefer `gap` to margins: 16 inside a group, 24 or more between groups.':
    '**Espaço só de `theme.space`** (`space[4]` é 16), raio de `theme.radius`, sombra de `theme.shadows`. Prefira `gap` a margens: 16 dentro de um grupo, 24 ou mais entre grupos.',
  '**Hierarchy**: one `display` per screen, `title` for sections, `heading` for blocks. At most three sizes per block.':
    '**Hierarquia**: um `display` por tela, `title` para seções, `heading` para blocos. No máximo três tamanhos por bloco.',
  '**Real content**: specific texts, numbers and dates in the format of the person (`theme.locale`). No lorem ipsum.':
    '**Conteúdo real**: textos específicos, números e datas no formato da pessoa (`theme.locale`). Nada de lorem ipsum.',
  '**Every list and form has its states**: empty (what to do now), waiting, error (what happened and "try again").':
    '**Toda lista e todo formulário têm os seus estados**: vazio (o que fazer agora), esperando, com erro (o que aconteceu e "tentar de novo").',
  '**Icons**: names of the set only (`IconName`), in a tone of the theme. Never an emoji or a character. An icon reinforces a text; alone, only in a `Button` with `iconOnly` and a known meaning (search, close, back).':
    '**Ícones**: só nomes do conjunto (`IconName`), num tom do tema. Nunca um emoji ou um caractere. O ícone reforça um texto; sozinho, só num `Button` com `iconOnly` e um significado conhecido (buscar, fechar, voltar).',
  '**Motion** has a job: show where something came from or that a press worked. Use `usePresence` for what comes and goes and `usePressScale` for a control of your own, and move only `opacity` and `transform`. Both respect reduced motion.':
    '**Movimento** tem uma função: mostrar de onde algo veio ou que um toque funcionou. Use `usePresence` para o que vai e vem e `usePressScale` para um controle seu, e mova só `opacity` e `transform`. Os dois respeitam o movimento reduzido.',
  '**Do not build styles inside the render**: `makeStyles` outside the component, once per theme.':
    '**Não monte estilos dentro do render**: `makeStyles` fora do componente, uma vez por tema.',
  'Accessibility':
    'Acessibilidade',
  'What the components already do: role, name, state, targets of 44 dp, announcements, focus on opening a sheet, room for the keyboard, reduced motion. What is left to the screen:':
    'O que os componentes já fazem: papel, nome, estado, áreas de toque de 44 dp, anúncios, foco ao abrir uma folha, espaço para o teclado, movimento reduzido. O que fica para a tela:',
  '`label` says what the field is; the placeholder is only an example. `error` says how to fix it.':
    '`label` diz o que é o campo; o placeholder é só um exemplo. `error` diz como corrigir.',
  'A pressable `Card` has an `accessibilityLabel` with what it opens, and no other control inside.':
    'Um `Card` que se toca tem um `accessibilityLabel` com o que ele abre, e nenhum outro controle dentro.',
  '`returnFocusRef` on a `Sheet` gets the ref of the button that opened it. To open a second sheet after the first, wait for `onClosed`: iOS shows one at a time.':
    'O `returnFocusRef` de um `Sheet` recebe a ref do botão que o abriu. Para abrir uma segunda folha depois da primeira, espere o `onClosed`: o iOS mostra uma por vez.',
  'An `Icon` that says something no text says has a `label`. A `Badge` or an icon in `trailing` of a pressable `ListItem` goes into its `accessibilityLabel`.':
    'Um `Icon` que diz algo que nenhum texto diz tem um `label`. Um `Badge` ou um ícone no `trailing` de um `ListItem` que se toca entra no `accessibilityLabel` dele.',
  '`live="polite"` on an `Alert` that appears after an action; `live="assertive"` only for an error that stops the person.':
    '`live="polite"` num `Alert` que aparece depois de uma ação; `live="assertive"` só para um erro que impede a pessoa de seguir.',
  'A region that shows `Skeleton` has `aria-busy` and an `aria-label`.':
    'Uma região que mostra `Skeleton` tem `aria-busy` e um `aria-label`.',
  'Never turn `allowFontScaling` off, and never fix the height of something with text: use `minHeight`.':
    'Nunca desligue o `allowFontScaling`, e nunca fixe a altura de algo com texto: use `minHeight`.',
  'An animation of your own that does not use these hooks checks `theme.motion.reduced`.':
    'Uma animação sua que não usa esses hooks confere `theme.motion.reduced`.',
  'Data and forms':
    'Dados e formulários',
  "Validate with a Standard Schema (`schema['~standard'].validate(values)`) and give each field its first message. Use the same schema as the route when the server is Tupik.":
    "Valide com um Standard Schema (`schema['~standard'].validate(values)`) e dê a cada campo a primeira mensagem dele. Use o mesmo schema da rota quando o servidor é Tupik.",
  '`DateField` holds `YYYY-MM-DD` or `null`, never a `Date`: a day has no time zone.':
    'O `DateField` guarda `YYYY-MM-DD` ou `null`, nunca um `Date`: um dia não tem fuso horário.',
  'Passwords use `secureTextEntry`, which brings the button that shows the text. Units go in `prefix` and `suffix`, not in the label or in the value.':
    'Senhas usam `secureTextEntry`, que traz o botão que mostra o texto. Unidades vão em `prefix` e `suffix`, não no rótulo nem no valor.',
  'On submit: `loading` on the button, then a toast for success or an `Alert` above the form for a failure of the request.':
    'Ao enviar: `loading` no botão, depois um aviso para o sucesso ou um `Alert` acima do formulário para uma falha da requisição.',
  'Example':
    'Exemplo',
  'Checklist':
    'Lista de conferência',
  '`tsc --noEmit` passes with `strict`.':
    '`tsc --noEmit` passa com `strict`.',
  'No colour, size or space outside the theme, and no emoji or character as an icon.':
    'Nenhuma cor, tamanho ou espaço fora do tema, e nenhum emoji ou caractere como ícone.',
  'One primary action per area.':
    'Uma ação principal por área.',
  'Empty, waiting and error states where there is data.':
    'Estados vazio, esperando e com erro onde há dados.',
  'Light and dark checked, and the largest font size of the system.':
    'Claro e escuro conferidos, e o maior tamanho de fonte do sistema.',
  'The screen was walked through once with VoiceOver or TalkBack.':
    'A tela foi percorrida uma vez com o VoiceOver ou o TalkBack.',
} as const;

export const referencePt: Readonly<Record<string, string>> = { ...propsPt, ...componentsPt, ...rulesPt };
