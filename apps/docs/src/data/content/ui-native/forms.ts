import { l } from '../../i18n';
import { code, list, note, p, section, type ContentGuide } from '../../guide-blocks';
import { DEMO_URL, snippet } from './shared';

/** /docs/ui-native/forms/: Standard Schema, erros por campo, datas e envio. */
export const formsGuide: ContentGuide = {
  slug: 'ui-native/forms',
  lead: l(
    'Validate with any Standard Schema, show each error under its field and tell the person how the sending went.',
    'Valide com qualquer Standard Schema, mostre cada erro embaixo do campo e diga à pessoa como foi o envio.',
  ),
  sections: [
    section(
      l('How it fits together', 'Como as peças se encaixam'),
      p(
        'The fields take their value and their error as props, and keep no form state. The error is a text, so any library that follows <a href="https://standardschema.dev">Standard Schema</a> works. The examples here use <code>@tupik/schema</code>:',
        'Os campos recebem o valor e o erro como props, e não guardam estado de formulário. O erro é um texto, então qualquer biblioteca que siga o <a href="https://standardschema.dev">Standard Schema</a> serve. Os exemplos daqui usam o <code>@tupik/schema</code>:',
      ),
      code('npm install @tupik/schema @tupik/core', 'terminal'),
    ),
    section(
      l('Write the schema', 'Escrever o schema'),
      p(
        'The message of <code>check</code> goes under the field, so write it for the person who is typing.',
        'A mensagem do <code>check</code> aparece embaixo do campo, então escreva para quem está digitando.',
      ),
      snippet('order-schema.ts'),
      p(
        'If the server is Tupik, the route can validate its <code>body</code> with this same schema. See <a href="/docs/schema/">schema and validation</a> and the <a href="/docs/client/">typed client</a>.',
        'Se o servidor é Tupik, a rota pode validar o <code>body</code> com este mesmo schema. Veja <a href="/docs/schema/">schema e validação</a> e o <a href="/docs/client/">cliente tipado</a>.',
      ),
    ),
    section(
      l('One error per field', 'Um erro por campo'),
      p(
        'Every Standard Schema has <code>schema[\'~standard\'].validate</code>, which returns a <code>value</code> or a list of <code>issues</code>. This function keeps the first message of each field:',
        'Todo Standard Schema tem <code>schema[\'~standard\'].validate</code>, que devolve um <code>value</code> ou uma lista de <code>issues</code>. Esta função guarda a primeira mensagem de cada campo:',
      ),
      snippet('validate.ts'),
    ),
    section(
      l('The form', 'O formulário'),
      snippet('OrderForm.tsx'),
      list(
        l(
          'While it sends, <code>loading</code> blocks the button and tells the screen reader it is busy.',
          'Durante o envio, o <code>loading</code> trava o botão e diz ao leitor de tela que ele está ocupado.',
        ),
        l(
          'Success goes in a toast. A failed request goes in an <code>Alert</code> above the fields, with <code>live="assertive"</code>, and what was typed stays.',
          'O sucesso vai num aviso. Uma requisição que falhou vai num <code>Alert</code> acima dos campos, com <code>live="assertive"</code>, e o que foi digitado continua lá.',
        ),
        l(
          '<code>required</code> marks the field. The schema is what refuses an empty value.',
          'O <code>required</code> marca o campo. É o schema que recusa um valor vazio.',
        ),
      ),
    ),
    section(
      l('Dates', 'Datas'),
      p(
        '<code>DateField</code> holds a day as <code>YYYY-MM-DD</code>, or <code>null</code> with no choice. It never gives you a <code>Date</code>: a delivery day has no time zone, and the text does not change when the phone travels.',
        'O <code>DateField</code> guarda o dia como <code>YYYY-MM-DD</code>, ou <code>null</code> se nada foi escolhido. Ele nunca devolve um <code>Date</code>. Um dia de entrega não tem fuso horário, e o texto não muda quando o celular viaja.',
      ),
      list(
        l(
          '<code>min</code> and <code>max</code> take the same format. <code>disabledDays</code> takes the days of the week, from 0 (Sunday) to 6.',
          '<code>min</code> e <code>max</code> usam o mesmo formato. <code>disabledDays</code> recebe os dias da semana, de 0 (domingo) a 6.',
        ),
        l(
          'The date on screen follows the <code>locale</code> of the theme, and <code>weekStart</code> sets the first column of the calendar.',
          'A data na tela segue o <code>locale</code> do tema, e o <code>weekStart</code> define a primeira coluna do calendário.',
        ),
        l(
          'The calendar is drawn by the package. To use the picker of the platform, pass <code>renderPicker</code>.',
          'O calendário é desenhado pelo pacote. Para usar o seletor da plataforma, passe <code>renderPicker</code>.',
        ),
        l(
          'For a birth date, prefer an <code>Input</code> with a numeric keyboard: going back decades in a calendar is slow.',
          'Para data de nascimento, prefira um <code>Input</code> com teclado numérico. Voltar décadas num calendário é lento.',
        ),
      ),
      note(
        'The limits of the field help the person choose. Check the day again in the schema or on the server.',
        'Os limites do campo ajudam a pessoa a escolher. Confira o dia de novo no schema ou no servidor.',
      ),
    ),
    section(
      l('Help the keyboard', 'Ajudar o teclado'),
      list(
        l(
          'Set <code>keyboardType</code>, <code>autoComplete</code> and <code>textContentType</code>, so the phone offers the right keys and the saved data.',
          'Defina <code>keyboardType</code>, <code>autoComplete</code> e <code>textContentType</code>, para que o celular ofereça o teclado certo e sugira os dados salvos.',
        ),
        l(
          '<code>secureTextEntry</code> hides a password and adds the button that shows it.',
          'O <code>secureTextEntry</code> esconde a senha e inclui o botão que a mostra.',
        ),
        l(
          'Currency and unit go in <code>prefix</code> and <code>suffix</code>. They are read with the label and stay out of the value.',
          'Moeda e unidade vão em <code>prefix</code> e <code>suffix</code>. São lidas com o rótulo e ficam fora do valor.',
        ),
      ),
      p(
        `The <a href="${DEMO_URL}">demo app</a> has a longer version of this form, with a <code>Select</code>, a <code>Checkbox</code> and the typed client.`,
        `O <a href="${DEMO_URL}">app de demonstração</a> tem uma versão maior deste formulário, com <code>Select</code>, <code>Checkbox</code> e o cliente tipado.`,
      ),
    ),
  ],
};
