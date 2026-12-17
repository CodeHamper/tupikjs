import { STATIC, l, na } from './helpers.mjs';

const doc = 'cards';

export default [
  {
    id: 'card', doc, base: ['.card'],
    variants: ['card-flat', 'card-muted', 'card-elevated', 'card-inverse', 'card-highlight'],
    sizes: ['card-compact', 'card-spacious'],
    modifiers: ['card-interactive'],
    parts: ['card-header', 'card-body', 'card-footer', 'card-title', 'card-description', 'card-media', 'card-link'],
    name: l('Card', 'Cartão'),
    description: l(
      'The base surface of most interfaces: a bordered box with optional header, body, footer and media. `card-interactive` with one `.card-link` makes the whole card clickable.',
      'A superfície base da maioria das interfaces: uma caixa com borda e cabeçalho, corpo, rodapé e mídia opcionais. `card-interactive` com um `.card-link` torna o cartão inteiro clicável.',
    ),
    a11y: [
      l('A plain card has no role; its title is a real heading (`h2`, `h3`) at the right level of the page.', 'Um cartão simples não tem papel; o título é um título real (`h2`, `h3`) no nível certo da página.'),
      l('In a clickable card the only focus stop is the `.card-link`: its hit area covers the card and its keyboard focus draws the ring around the whole card.', 'Num cartão clicável a única parada de foco é o `.card-link`: a área de clique cobre o cartão e o foco do teclado desenha o anel em volta dele inteiro.'),
      l('The hover lift of `card-interactive` is turned off under `prefers-reduced-motion`.', 'A elevação no hover do `card-interactive` é desligada com `prefers-reduced-motion`.'),
    ],
    do: [
      l('Give every card in a row the same modifier, and at most one `card-highlight` per group.', 'Dê o mesmo modificador a todos os cartões da linha, e no máximo um `card-highlight` por grupo.'),
      l('Put the main action in the `.card-footer`.', 'Coloque a ação principal no `.card-footer`.'),
    ],
    dont: [
      l('Do not nest cards.', 'Não aninhe cartões.'),
      l('Do not put other controls inside a clickable card.', 'Não coloque outros controles dentro de um cartão clicável.'),
    ],
  },
  {
    id: 'icon-box', doc, base: ['.icon-box'], sizes: ['icon-box-lg'], variants: ['icon-box-solid', 'icon-box-neutral'],
    name: l('Icon box', 'Caixa de ícone'),
    description: l('A small tinted square that holds one icon, for feature cards and list rows.', 'Um quadrado pequeno e colorido que segura um ícone, para cartões de recurso e linhas de lista.'),
    a11y: na(
      'Not applicable: the icon is decoration next to a title. Mark the `<svg>` with `aria-hidden="true"`.',
      'Não se aplica: o ícone é decoração ao lado de um título. Marque o `<svg>` com `aria-hidden="true"`.',
    ),
    do: [l('Use the same variant for every icon box of a group.', 'Use a mesma variante em todas as caixas de ícone de um grupo.')],
    dont: [l('Do not use it as a button; an icon action is `btn btn-icon`.', 'Não use como botão; ação de ícone é `btn btn-icon`.')],
  },
  {
    id: 'avatar', doc, base: ['.avatar'], sizes: ['avatar-xs', 'avatar-sm', 'avatar-lg', 'avatar-xl', 'avatar-2xl'],
    modifiers: ['avatar-square', 'avatar-neutral', 'avatar-accent'], parts: ['avatar-status'],
    name: l('Avatar', 'Avatar'),
    description: l('A person or an account as a photo or as initials. `.avatar-status` adds a presence dot.', 'Uma pessoa ou uma conta como foto ou como iniciais. `.avatar-status` acrescenta a bolinha de presença.'),
    a11y: [
      l('A photo avatar needs an `alt` with the name; when the name is written next to it, use `alt=""`.', 'Avatar de foto precisa de `alt` com o nome; quando o nome está escrito ao lado, use `alt=""`.'),
      l('The presence dot is color only: pair it with text, visible or `sr-only`.', 'A bolinha de presença é só cor: combine com texto, visível ou `sr-only`.'),
    ],
    do: [l('Use at most two letters for initials.', 'Use no máximo duas letras nas iniciais.')],
    dont: [l('Do not use `avatar-status` alone to communicate a state.', 'Não use `avatar-status` sozinho para comunicar um estado.')],
  },
  {
    id: 'avatar-group', doc, base: ['.avatar-group'],
    name: l('Avatar group', 'Grupo de avatares'),
    description: l('Overlapping avatars for the members of a team or a thread.', 'Avatares sobrepostos para os membros de uma equipe ou de uma conversa.'),
    a11y: na(
      'Not applicable to the wrapper; each avatar inside keeps its own text alternative.',
      'Não se aplica ao invólucro; cada avatar dentro mantém a sua alternativa em texto.',
    ),
    do: [l('Show a few avatars and a count for the rest ("+4").', 'Mostre poucos avatares e um contador para o resto ("+4").')],
    dont: [l('Do not mix avatar sizes in one group.', 'Não misture tamanhos de avatar num grupo.')],
  },
  {
    id: 'person', doc, base: ['.person'], parts: ['person-name', 'person-meta'],
    name: l('Person', 'Pessoa'),
    description: l('An avatar with a name and one line of detail, for lists and headers.', 'Um avatar com nome e uma linha de detalhe, para listas e cabeçalhos.'),
    a11y: STATIC,
    do: [l('Keep the detail to one short line: role, email or date.', 'Mantenha o detalhe em uma linha curta: cargo, e-mail ou data.')],
    dont: [l('Do not repeat the name in the avatar `alt` when it is written next to it.', 'Não repita o nome no `alt` do avatar quando ele está escrito ao lado.')],
  },
];
