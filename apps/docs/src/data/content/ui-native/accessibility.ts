import { l } from '../../i18n';
import { list, note, p, section, table, type ContentGuide } from '../../guide-blocks';
import { AGENTS_URL, DEMO_URL, README_URL } from './shared';

/** /docs/ui-native/accessibility/: o que os componentes fazem, o que sobra para a tela, os arquivos para agentes e os limites. */
export const accessibilityGuide: ContentGuide = {
  slug: 'ui-native/accessibility',
  lead: l(
    'What the components do for assistive technology, what is left to the screen, and what has not been checked yet.',
    'O que os componentes fazem pela tecnologia assistiva, o que fica para a tela e o que ainda não foi verificado.',
  ),
  sections: [
    section(
      l('What the components do', 'O que os componentes fazem'),
      list(
        l('Each control has its role, name and state.', 'Cada controle tem papel, nome e estado.'),
        l('Touch targets have at least 44 dp, except for the calendar on very narrow screens.', 'As áreas de toque têm pelo menos 44 dp, exceto no calendário em telas muito estreitas.'),
        l(
          'Toasts, field errors and search results are announced without taking the focus.',
          'Avisos, erros de campo e resultados de busca são anunciados sem tomar o foco.',
        ),
        l(
          'A <code>Sheet</code> sends the screen reader to its title, and gives the focus back when it has a <code>returnFocusRef</code>.',
          'O <code>Sheet</code> leva o leitor de tela ao título e devolve o foco quando tem <code>returnFocusRef</code>.',
        ),
        l(
          'React Native has no invalid state for fields. There, the error goes into the name: “E-mail, invalid: Type a complete e-mail”.',
          'O React Native não tem estado inválido para campos. Nele, o erro entra no nome: “E-mail, inválido: Escreva um e-mail completo”.',
        ),
        l('Text and icons grow with the font size of the system.', 'Textos e ícones crescem com o tamanho de fonte do sistema.'),
      ),
    ),
    section(
      l('What is left to the screen', 'O que fica para a tela'),
      list(
        l(
          'Write a <code>label</code> that says what the field is. A placeholder is only an example.',
          'Escreva um <code>label</code> que diga o que é o campo. O placeholder é só um exemplo.',
        ),
        l(
          'Give a pressable <code>Card</code> an <code>accessibilityLabel</code> with what it opens, and put no other control inside it.',
          'Dê ao <code>Card</code> que se toca um <code>accessibilityLabel</code> com o que ele abre, e não ponha outro controle dentro.',
        ),
        l(
          'Repeat in the <code>accessibilityLabel</code> of a pressable <code>ListItem</code> what its <code>trailing</code> says.',
          'Repita no <code>accessibilityLabel</code> de um <code>ListItem</code> que se toca o que o <code>trailing</code> diz.',
        ),
        l(
          'Use <code>live="polite"</code> on an <code>Alert</code> that appears after an action, and <code>live="assertive"</code> only for an error that stops the person.',
          'Use <code>live="polite"</code> num <code>Alert</code> que aparece depois de uma ação, e <code>live="assertive"</code> só para um erro que impede a pessoa de seguir.',
        ),
        l(
          'Put <code>aria-busy</code> and an <code>aria-label</code> on the region that shows a <code>Skeleton</code>.',
          'Ponha <code>aria-busy</code> e um <code>aria-label</code> na região que mostra um <code>Skeleton</code>.',
        ),
        l(
          'Use <code>minHeight</code>, never a fixed height, around text, and leave <code>allowFontScaling</code> on.',
          'Use <code>minHeight</code>, nunca altura fixa, em volta de texto, e deixe o <code>allowFontScaling</code> ligado.',
        ),
      ),
    ),
    section(
      l('Files for coding agents', 'Arquivos para agentes de código'),
      p(
        'The package ships its rules and its API in files a tool can read:',
        'O pacote traz as regras e a API em arquivos que uma ferramenta consegue ler:',
      ),
      table(
        l('Files for tools and agents', 'Arquivos para ferramentas e agentes'),
        [l('File', 'Arquivo'), l('What it has', 'O que tem')],
        [
          [
            `<a href="${AGENTS_URL}"><code>AGENTS.md</code></a>`,
            l('Which component to use, design and accessibility rules, an example and a checklist.', 'Qual componente usar, regras de design e acessibilidade, um exemplo e uma lista de conferência.'),
          ],
          [
            '<code>@tupik/ui-native/manifest</code>',
            l('Components, props, accepted values and tokens as JSON.', 'Componentes, props, valores aceitos e tokens em JSON.'),
          ],
          [
            '<a href="/docs/llms.txt"><code>/docs/llms.txt</code></a>',
            l('Every page of the documentation in Markdown, this guide included.', 'Toda página da documentação em Markdown, com este guia.'),
          ],
        ],
      ),
      p(
        'Copy <code>AGENTS.md</code> to the root of the app, or point the editor to <code>node_modules/@tupik/ui-native/AGENTS.md</code>. The rules that matter most:',
        'Copie o <code>AGENTS.md</code> para a raiz do app, ou aponte o editor para <code>node_modules/@tupik/ui-native/AGENTS.md</code>. As regras que mais importam:',
      ),
      list(
        l(
          'Use a component of the package first, then a <code>View</code> with <code>makeStyles</code>.',
          'Use primeiro um componente do pacote, depois uma <code>View</code> com <code>makeStyles</code>.',
        ),
        l(
          'Do not invent a prop, a variant or a token. Run <code>tsc --noEmit</code>: strict TypeScript refuses them.',
          'Não invente prop, variante ou token. Rode <code>tsc --noEmit</code>: o TypeScript estrito recusa.',
        ),
        l(
          'Take colours, spacing and radius from the theme, and icons from the set.',
          'Tire cores, espaços e raios do tema, e ícones do conjunto.',
        ),
        l(
          'Every list and form shows its empty, waiting and error states.',
          'Toda lista e formulário mostra os estados vazio, esperando e com erro.',
        ),
      ),
    ),
    section(
      l('Not checked on a device yet', 'Ainda não verificado num aparelho'),
      p(
        `The checks so far are the types, the tests with the native views simulated, the Android and iOS bundles of the <a href="${DEMO_URL}">demo app</a> and its web version in Chrome. On a device or simulator, nobody has tried yet:`,
        `As verificações até aqui são os tipos, os testes com as views nativas simuladas, os bundles de Android e iOS do <a href="${DEMO_URL}">app de demonstração</a> e a versão web dele no Chrome. Num aparelho ou simulador, ainda não foram testados:`,
      ),
      list(
        l('VoiceOver and TalkBack.', 'VoiceOver e TalkBack.'),
        l('How smooth the animations are.', 'A fluidez das animações.'),
        l(
          'The keyboard over a <code>Sheet</code> or a <code>Screen</code>, its <code>footer</code> included.',
          'O teclado sobre um <code>Sheet</code> ou um <code>Screen</code>, incluindo o <code>footer</code>.',
        ),
      ),
      note(
        'Walk through your screens once with VoiceOver or TalkBack, in light and dark, with the largest font size.',
        'Percorra as suas telas uma vez com o VoiceOver ou o TalkBack, no claro e no escuro, com o maior tamanho de fonte.',
      ),
    ),
    section(
      l('Known limits', 'Limites conhecidos'),
      list(
        l('The package is in <code>0.x</code>: a minor release may change the API.', 'O pacote está na <code>0.x</code>: um minor pode mudar a API.'),
        l(
          'A <code>Sheet</code> does not close by dragging. The button, a press outside, the Android back button and the escape gesture of iOS close it.',
          'O <code>Sheet</code> não fecha arrastando. O botão, um toque fora, o voltar do Android e o gesto de escape do iOS fecham.',
        ),
        l('iOS shows one <code>Sheet</code> at a time.', 'O iOS mostra um <code>Sheet</code> por vez.'),
        l(
          'A toast is drawn below an open <code>Sheet</code>. Close the sheet before you show it.',
          'O aviso aparece por baixo de um <code>Sheet</code> aberto. Feche a folha antes de mostrar.',
        ),
        l(
          'On screens narrower than 348 dp, the days of the calendar are less than 44 dp wide.',
          'Em telas com menos de 348 dp, os dias do calendário têm menos de 44 dp de largura.',
        ),
        l(
          'Shadows need the New Architecture and, on Android, version 9 or later. On older versions the borders separate the surfaces.',
          'As sombras precisam da Nova Arquitetura e, no Android, da versão 9 ou mais nova. Nas versões antigas, as bordas separam as superfícies.',
        ),
      ),
      p(
        `The <a href="${README_URL}">README</a> keeps this list up to date with each release.`,
        `O <a href="${README_URL}">README</a> mantém esta lista em dia a cada versão.`,
      ),
    ),
  ],
};
