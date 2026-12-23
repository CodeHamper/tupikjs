import { l } from '../../i18n';
import { code, list, note, p, section, table, type ContentGuide } from '../../guide-blocks';
import { snippet } from './shared';

/** /docs/ui-native/theme/: tema claro e escuro, marcas, tokens e estilos próprios. */
export const themeGuide: ContentGuide = {
  slug: 'ui-native/theme',
  lead: l(
    'Light, dark and system schemes, six brands, and the tokens to style components of your own.',
    'Tema claro, escuro e do sistema, seis marcas e os tokens para estilizar os seus próprios componentes.',
  ),
  sections: [
    section(
      l('Scheme and brand', 'Tema e marca'),
      p(
        '<code>scheme="auto"</code> follows the setting of the phone, also when it changes with the app open. <code>brand</code> takes one of the six presets: <code>signal</code>, <code>violet</code>, <code>emerald</code>, <code>rose</code>, <code>ember</code> and <code>graphite</code>. They are the same as <code>data-brand</code> in <a href="/ui/docs/customize/">Tupik UI for the web</a>.',
        '<code>scheme="auto"</code> segue o ajuste do celular, mesmo quando ele muda com o app aberto. <code>brand</code> recebe uma das seis marcas prontas: <code>signal</code>, <code>violet</code>, <code>emerald</code>, <code>rose</code>, <code>ember</code> e <code>graphite</code>. São as mesmas do <code>data-brand</code> no <a href="/ui/docs/customize/">Tupik UI da web</a>.',
      ),
      p(
        'To let the person choose, keep both values in the component that renders <code>ThemeProvider</code> and pass them to a screen like this one:',
        'Para deixar a pessoa escolher, guarde os dois valores no componente que renderiza o <code>ThemeProvider</code> e passe-os a uma tela como esta:',
      ),
      snippet('Appearance.tsx'),
      p(
        'The package does not save the choice. Store it where the app keeps its settings.',
        'O pacote não salva a escolha. Guarde onde o app mantém os ajustes.',
      ),
    ),
    section(
      l('Your own brand', 'Sua própria marca'),
      p(
        '<code>colors</code> replaces only the colours you name, in each scheme. The rest comes from the preset in <code>brand</code>.',
        '<code>colors</code> troca só as cores que você citar, em cada esquema. O resto vem da marca definida em <code>brand</code>.',
      ),
      snippet('BrandTheme.tsx'),
      note(
        'The tests of the package measure the contrast of the six presets, in light and dark. With colours of your own, measure it yourself: 4.5:1 for text and 3:1 for the outline of controls.',
        'Os testes do pacote medem o contraste das seis marcas prontas, no claro e no escuro. Com cores próprias, faça a medição: 4.5:1 para texto e 3:1 para o contorno dos controles.',
      ),
    ),
    section(
      l('Style a component', 'Estilizar um componente'),
      p(
        '<code>makeStyles</code> gets the theme and returns a hook. It builds the <code>StyleSheet</code> once per theme, so call it outside the component.',
        'O <code>makeStyles</code> recebe o tema e devolve um hook. Ele monta o <code>StyleSheet</code> uma vez por tema, então chame fora do componente.',
      ),
      snippet('Notice.tsx'),
      p(
        'For a value outside a style, such as the colour of a header, use <code>useTheme()</code>.',
        'Para um valor fora de um estilo, como a cor de um cabeçalho, use <code>useTheme()</code>.',
      ),
    ),
    section(
      l('Semantic colours', 'Cores semânticas'),
      p(
        'A colour is named after its job, so the same style works in light, dark and in every brand. Use a background with its pair:',
        'A cor recebe o nome da função que tem, então o mesmo estilo funciona no claro, no escuro e em todas as marcas. Use cada fundo com o par dele:',
      ),
      table(
        l('Colour pairs of the theme', 'Pares de cores do tema'),
        [l('Background', 'Fundo'), l('Text on it', 'Texto sobre ele'), l('Use', 'Uso')],
        [
          ['<code>canvas</code>', '<code>fg</code>, <code>fgMuted</code>, <code>fgSubtle</code>', l('Behind the screen.', 'O fundo da tela.')],
          ['<code>surface</code>', '<code>fg</code>, <code>fgMuted</code>, <code>fgSubtle</code>', l('Cards, sheets and fields.', 'Cartões, folhas e campos.')],
          ['<code>primary</code>', '<code>onPrimary</code>', l('The main action.', 'A ação principal.')],
          ['<code>primarySoft</code>', '<code>primarySoftFg</code>', l('A quiet highlight in the brand colour.', 'Um destaque discreto na cor da marca.')],
          ['<code>danger</code>', '<code>onDanger</code>', l('An action that cannot be undone.', 'Uma ação que não pode ser desfeita.')],
          [
            '<code>successSoft</code>, <code>warningSoft</code>, <code>dangerSoft</code>, <code>infoSoft</code>',
            '<code>successFg</code>, <code>warningFg</code>, <code>dangerFg</code>, <code>infoFg</code>',
            l('Status messages.', 'Mensagens de estado.'),
          ],
          ['<code>inverse</code>', '<code>onInverse</code>', l('Toasts.', 'Avisos.')],
        ],
      ),
      p(
        '<code>border</code> separates surfaces, and <code>borderStrong</code> outlines controls.',
        '<code>border</code> separa superfícies, e <code>borderStrong</code> contorna controles.',
      ),
    ),
    section(
      l('Space, radius and type', 'Espaço, raio e tipografia'),
      table(
        l('Other tokens of the theme', 'Outros tokens do tema'),
        [l('Token', 'Token'), l('Examples', 'Exemplos'), l('Note', 'Observação')],
        [
          ['<code>space</code>', '<code>space[2]</code> = 8, <code>space[4]</code> = 16, <code>space[6]</code> = 24', l('One step is 4 dp.', 'Cada passo vale 4 dp.')],
          ['<code>radius</code>', '<code>radius.control</code> = 8, <code>radius.card</code> = 12', l('Also from <code>xs</code> to <code>3xl</code>, and <code>full</code>.', 'Também de <code>xs</code> a <code>3xl</code>, e <code>full</code>.')],
          ['<code>fontSizes</code>', '<code>fontSizes.sm</code> = 14 / 20, <code>fontSizes.base</code> = 16 / 24', l('Size and line height. Prefer the <code>variant</code> of <code>Text</code>.', 'Tamanho e altura da linha. Prefira o <code>variant</code> do <code>Text</code>.')],
          ['<code>shadows</code>', '<code>shadows.sm</code>, <code>shadows.lg</code>', l('For <code>boxShadow</code>.', 'Para o <code>boxShadow</code>.')],
          ['<code>motion</code>', '<code>motion.duration</code> = 160, <code>motion.durationSlow</code> = 320', l('Milliseconds. See <a href="/docs/ui-native/motion/">motion</a>.', 'Milissegundos. Veja <a href="/docs/ui-native/motion/">movimento</a>.')],
        ],
      ),
    ),
    section(
      l('Same values as the web', 'Os mesmos valores da web'),
      p(
        'The tokens are generated from <code>packages/ui/ui.config.mjs</code>, the file that also builds the CSS of <code>@tupik/ui</code>. Colours become hex, and 1 rem becomes 16 dp. A test of the package fails when the two are out of step.',
        'Os tokens são gerados a partir de <code>packages/ui/ui.config.mjs</code>, o arquivo que também gera o CSS do <code>@tupik/ui</code>. As cores saem em hex, e 1 rem vira 16 dp. Um teste do pacote falha quando os dois deixam de coincidir.',
      ),
      p(
        'They are also plain data, with no React, for a config file or a chart:',
        'Eles também são dados puros, sem React, para um arquivo de configuração ou um gráfico:',
      ),
      snippet('chart-colors.ts'),
    ),
    section(
      l('Fonts and language', 'Fontes e idioma'),
      p(
        'The default is the font of the system. Load a family in the app and pass its name: <code>fonts={{ sans: \'Archivo\', mono: \'IBM Plex Mono\' }}</code>. <code>display</code> sets the titles, and uses <code>sans</code> when it is missing.',
        'O padrão é a fonte do sistema. Carregue uma família no app e passe o nome dela: <code>fonts={{ sans: \'Archivo\', mono: \'IBM Plex Mono\' }}</code>. <code>display</code> define os títulos e, sem ela, usa a <code>sans</code>.',
      ),
      p(
        'The components write a few texts by themselves, such as “Close” and “Choose a date”. English is the default and Brazilian Portuguese is included:',
        'Os componentes escrevem alguns textos sozinhos, como “Fechar” e “Escolher uma data”. O inglês é o padrão e o português do Brasil já vem pronto:',
      ),
      snippet('PortugueseTheme.tsx'),
      p(
        'For another language, pass your own <code>messages</code>. What you leave out stays in English.',
        'Para outro idioma, passe as suas <code>messages</code>. O que não for traduzido fica em inglês.',
      ),
    ),
  ],
};

/** /docs/ui-native/icons/: `Icon`, `svgIcons` e o que acontece sem o `react-native-svg`. */
export const iconsGuide: ContentGuide = {
  slug: 'ui-native/icons',
  lead: l(
    'The 277 icons of Tupik UI in the components, and what the app shows when you leave them out.',
    'Os 277 ícones do Tupik UI nos componentes, e o que o app mostra quando eles não estão instalados.',
  ),
  sections: [
    section(
      l('Turn the icons on', 'Ligar os ícones'),
      p(
        'React Native does not draw SVG by itself. The icons use <code>react-native-svg</code>, an optional peer dependency:',
        'O React Native não desenha SVG sozinho. Os ícones usam o <code>react-native-svg</code>, uma peer dependency opcional:',
      ),
      code('npx expo install react-native-svg', 'terminal'),
      p(
        'Then import <code>svgIcons</code> from <code>@tupik/ui-native/icons</code> and pass it once, in <code>icons={svgIcons}</code> on <code>ThemeProvider</code>. The <a href="/docs/ui-native/">setup of the app</a> already does it.',
        'Depois importe <code>svgIcons</code> de <code>@tupik/ui-native/icons</code> e passe uma vez, em <code>icons={svgIcons}</code> no <code>ThemeProvider</code>. A <a href="/docs/ui-native/">preparação do app</a> já faz isso.',
      ),
    ),
    section(
      l('Use an icon', 'Usar um ícone'),
      p(
        '<code>Button</code>, <code>Input</code>, <code>Tabs</code>, <code>ListItem</code>, <code>Badge</code>, <code>Select</code>, <code>CommandPalette</code> and <code>EmptyState</code> take the name of an icon. Use <code>Icon</code> for the other places.',
        '<code>Button</code>, <code>Input</code>, <code>Tabs</code>, <code>ListItem</code>, <code>Badge</code>, <code>Select</code>, <code>CommandPalette</code> e <code>EmptyState</code> recebem o nome de um ícone. Use o <code>Icon</code> nos demais lugares.',
      ),
      snippet('IconSamples.tsx'),
      list(
        l(
          'The editor completes the names, from the type <code>IconName</code>. To see the drawings, open the <a href="/packages/ui-icons/#demo">icon explorer</a>: the names are the same.',
          'O editor completa os nomes, pelo tipo <code>IconName</code>. Para ver os desenhos, abra o <a href="/packages/ui-icons/#demo">explorador de ícones</a>: os nomes são os mesmos.',
        ),
        l(
          '<code>size</code> takes <code>sm</code>, <code>md</code> or <code>lg</code> (16, 20 and 24 dp), or a number. The icon grows with the font size of the system, up to 1.6 times.',
          '<code>size</code> recebe <code>sm</code>, <code>md</code> ou <code>lg</code> (16, 20 e 24 dp), ou um número. O ícone cresce com o tamanho de fonte do sistema, até 1,6 vez.',
        ),
        l(
          'An icon is hidden from the screen reader. Give it a <code>label</code> only when it says something no text says.',
          'O ícone fica escondido do leitor de tela. Dê um <code>label</code> só quando ele diz algo que nenhum texto diz.',
        ),
      ),
    ),
    section(
      l('Without the icons', 'Sem os ícones'),
      p(
        'The app works without <code>react-native-svg</code>, as long as nothing imports <code>@tupik/ui-native/icons</code>:',
        'O app funciona sem o <code>react-native-svg</code>, desde que nada importe <code>@tupik/ui-native/icons</code>:',
      ),
      list(
        l(
          'Close, clear, previous, next and the status marks are written as characters.',
          'Fechar, limpar, anterior, próximo e as marcas de estado são escritos como caracteres.',
        ),
        l(
          'The optional icons of the other components are left out.',
          'Os ícones opcionais dos outros componentes ficam de fora.',
        ),
        l(
          'An <code>Icon</code> or a <code>Button</code> that asks for any other name is blank, and the console says what to install.',
          'Um <code>Icon</code> ou <code>Button</code> que pede qualquer outro nome fica em branco, e o console diz o que instalar.',
        ),
      ),
    ),
    section(
      l('Draw them another way', 'Desenhar de outro jeito'),
      p(
        '<code>icons</code> takes any component that receives <code>name</code>, <code>size</code>, <code>color</code> and <code>strokeWidth</code>. You can change the stroke of the set, or draw the names with another library:',
        '<code>icons</code> aceita qualquer componente que receba <code>name</code>, <code>size</code>, <code>color</code> e <code>strokeWidth</code>. Dá para mudar o traço do conjunto ou desenhar os nomes com outra biblioteca:',
      ),
      snippet('thin-icons.ts'),
      p(
        'For an icon that is not in the set, <code>Button</code> also takes a function in <code>icon</code>, called with <code>color</code> and <code>size</code>.',
        'Para um ícone que não está no conjunto, o <code>Button</code> também aceita uma função em <code>icon</code>, chamada com <code>color</code> e <code>size</code>.',
      ),
    ),
  ],
};

/** /docs/ui-native/motion/: o que se move, os hooks e o movimento reduzido. */
export const motionGuide: ContentGuide = {
  slug: 'ui-native/motion',
  lead: l(
    'What moves on its own, the hooks to animate components of your own, and how reduced motion is respected.',
    'O que se move sozinho, os hooks para animar os seus componentes e como o movimento reduzido é respeitado.',
  ),
  sections: [
    section(
      l('What already moves', 'O que já se move'),
      table(
        l('Motion of the components', 'Movimento dos componentes'),
        [l('Component', 'Componente'), l('Motion', 'Movimento'), l('With reduced motion', 'Com movimento reduzido')],
        [
          ['<code>Sheet</code>', l('Rises from the bottom, or fades in as a dialog, and leaves the same way.', 'Sobe da base, ou surge como diálogo, e sai do mesmo jeito.'), l('Opens and closes at once.', 'Abre e fecha na hora.')],
          [l('Toast', 'Aviso'), l('Fades and slides in, and leaves the same way.', 'Surge deslizando e sai do mesmo jeito.'), l('Appears and leaves at once.', 'Aparece e sai na hora.')],
          ['<code>Tabs</code>', l('The mark slides to the chosen tab.', 'A marca desliza até a aba escolhida.'), l('The mark jumps.', 'A marca pula.')],
          ['<code>Button</code>', l('Shrinks a little under the finger.', 'Encolhe um pouco sob o dedo.'), l('Only the colour changes.', 'Só a cor muda.')],
          ['<code>Checkbox</code>, <code>Switch</code>, <code>ProgressBar</code>', l('Move to the new value.', 'Vão até o novo valor.'), l('Change at once.', 'Mudam na hora.')],
          ['<code>Skeleton</code>', l('Pulses.', 'Pulsa.'), l('Stays still.', 'Fica parado.')],
        ],
      ),
      p(
        'Everything uses the <code>Animated</code> of React Native on the native driver, with no animation library. The spinner of the platform keeps turning with reduced motion.',
        'Tudo usa o <code>Animated</code> do React Native no driver nativo, sem biblioteca de animação. O indicador de carregamento da plataforma continua girando com movimento reduzido.',
      ),
    ),
    section(
      l('Something that comes and goes', 'Algo que vai e vem'),
      p(
        '<code>usePresence</code> keeps the content mounted until its exit ends. <code>progress</code> goes from 0 (out) to 1 (in place).',
        'O <code>usePresence</code> mantém o conteúdo montado até a saída terminar. O <code>progress</code> vai de 0 (fora) a 1 (no lugar).',
      ),
      snippet('Hint.tsx'),
      p(
        'Move only <code>opacity</code> and <code>transform</code>: the native driver does not animate sizes or margins.',
        'Mova só <code>opacity</code> e <code>transform</code>: o driver nativo não anima tamanhos nem margens.',
      ),
    ),
    section(
      l('Something you press', 'Algo que se toca'),
      p(
        '<code>usePressScale</code> gives your control the same press feedback as <code>Button</code>. The handlers go on the <code>Pressable</code>, and the style on an <code>Animated.View</code> inside it, so the touch area keeps its size.',
        'O <code>usePressScale</code> dá ao seu controle o mesmo feedback de toque do <code>Button</code>. Os handlers vão no <code>Pressable</code>, e o estilo num <code>Animated.View</code> dentro dele, para a área de toque não encolher.',
      ),
      snippet('PhotoButton.tsx'),
      p(
        'The default is 0.97 of the size. Pass another number for a stronger or weaker effect: <code>usePressScale(0.95)</code>.',
        'O padrão é 0.97 do tamanho. Passe outro número para um efeito mais forte ou mais fraco: <code>usePressScale(0.95)</code>.',
      ),
    ),
    section(
      l('Respect reduced motion', 'Respeitar o movimento reduzido'),
      p(
        'The two hooks above already do it. An animation you write by hand has to check <code>theme.motion.reduced</code>, which changes with the setting of the phone while the app is open:',
        'Os dois hooks acima já fazem isso. Uma animação escrita à mão precisa conferir <code>theme.motion.reduced</code>, que acompanha o ajuste do celular com o app aberto:',
      ),
      snippet('Pulse.tsx'),
      p(
        '<code>useReduceMotion()</code> gives the same answer outside a <code>ThemeProvider</code>.',
        'O <code>useReduceMotion()</code> dá a mesma resposta fora de um <code>ThemeProvider</code>.',
      ),
    ),
  ],
};
