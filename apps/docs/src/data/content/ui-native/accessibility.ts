import { l } from '../../i18n';
import { list, note, p, section, type ContentGuide } from '../../guide-blocks';
import { AGENTS_PATH, CHANGELOG_URL, DEMO_URL } from './shared';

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
          'Dê ao <code>Card</code> tocável um <code>accessibilityLabel</code> com o que ele abre, e não coloque outro controle dentro dele.',
        ),
        l(
          'Repeat in the <code>accessibilityLabel</code> of a pressable <code>ListItem</code> what its <code>trailing</code> says.',
          'Repita no <code>accessibilityLabel</code> de um <code>ListItem</code> tocável o que o <code>trailing</code> mostra.',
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
          'Use <code>minHeight</code>, nunca altura fixa, em torno de texto, e mantenha o <code>allowFontScaling</code> ligado.',
        ),
      ),
    ),
    section(
      l('Files for coding agents', 'Arquivos para agentes de código'),
      p(
        `The package ships its rules in <code>AGENTS.md</code> and its API as JSON. <a href="${AGENTS_PATH}">Rules for coding agents</a> has the full text and the list of files.`,
        `O pacote traz as regras no <code>AGENTS.md</code> e a API em JSON. <a href="${AGENTS_PATH}">Regras para agentes de código</a> tem o texto completo e a lista de arquivos.`,
      ),
    ),
    section(
      l('Not checked on a device yet', 'Ainda não verificado num aparelho'),
      p(
        `The checks so far are the types, the tests with the native views simulated, the Android and iOS bundles of the <a href="${DEMO_URL}">demo app</a> and its web version in Chrome. On a device or simulator, nobody has tried yet:`,
        `As verificações feitas até aqui são de tipos, de testes com as views nativas simuladas, dos bundles de Android e iOS do <a href="${DEMO_URL}">app de demonstração</a> e da versão web dele no Chrome. Num aparelho ou simulador, ainda ninguém testou:`,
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
        l('The package is in <code>0.x</code>: a minor release may change the API.', 'O pacote está na <code>0.x</code>: uma versão minor pode mudar a API.'),
        l(
          'A <code>Sheet</code> does not close by dragging. The button, a press outside, the Android back button and the escape gesture of iOS close it.',
          'O <code>Sheet</code> não fecha ao ser arrastado. Ele fecha pelo botão, com um toque fora, pelo botão voltar do Android ou pelo gesto de escape do iOS.',
        ),
        l('iOS shows one <code>Sheet</code> at a time.', 'O iOS mostra um <code>Sheet</code> por vez.'),
        l(
          'A toast is drawn below an open <code>Sheet</code>. Close the sheet before you show it.',
          'O aviso aparece por baixo de um <code>Sheet</code> aberto. Feche a folha antes de mostrar o aviso.',
        ),
        l(
          'On screens narrower than 348 dp, the days of the calendar are less than 44 dp wide.',
          'Em telas com menos de 348 dp, os dias do calendário têm menos de 44 dp de largura.',
        ),
        l(
          'Shadows need the New Architecture and, on Android, version 9 or later. On older versions the borders separate the surfaces.',
          'As sombras precisam da Nova Arquitetura e, no Android, da versão 9 ou superior. Nas versões antigas, as bordas separam as superfícies.',
        ),
      ),
      p(
        `The <a href="${CHANGELOG_URL}">changelog</a> says what each release changes.`,
        `O <a href="${CHANGELOG_URL}">changelog</a> diz o que muda em cada versão.`,
      ),
    ),
  ],
};
