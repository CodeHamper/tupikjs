import { l } from '../../i18n';
import { dateField, dateFieldLimits, dateFieldStates } from '../app-components';
import type { Lang } from '../snippets';
import type { UiDocPage } from '../types';

/** Campo de data com calendário: o input nativo guarda o valor, o ui.js desenha o calendário. */

const both = (render: (lang: Lang) => string) => l(render('en'), render('pt'));

const page: UiDocPage = {
  slug: 'date-field',
  group: 'components',
  order: 11,
  title: l('Date field', 'Campo de data'),
  description: l(
    'A native date input with an accessible calendar: keyboard, limits, blocked days and both languages.',
    'Um input de data nativo com um calendário acessível: teclado, limites, dias bloqueados e os dois idiomas.',
  ),
  sections: [
    {
      id: 'overview',
      title: l('Date field', 'Campo de data'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Put \`data-date-field\` on a \`.date-field\` around an \`<input type="date">\`. The input stays the field: it holds the value in \`YYYY-MM-DD\`, accepts typing, is submitted with the form and validates \`min\`, \`max\` and \`required\`. \`ui.js\` adds a button and a calendar in place of the browser picker.

            Without JavaScript, and in a browser without the popover API, people get the native picker.
            `,
            `
            Coloque \`data-date-field\` num \`.date-field\` em volta de um \`<input type="date">\`. O input continua sendo o campo: guarda o valor em \`AAAA-MM-DD\`, aceita digitação, é enviado com o formulário e valida \`min\`, \`max\` e \`required\`. O \`ui.js\` acrescenta um botão e um calendário no lugar do seletor do navegador.

            Sem JavaScript, e em navegador sem a API de popover, a pessoa usa o seletor nativo.
            `,
          ),
        },
        { kind: 'example', layout: 'block', html: both((lang) => dateField(lang, 'df-due')) },
      ],
    },
    {
      id: 'limits',
      title: l('Limits and blocked days', 'Limites e dias bloqueados'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            | Attribute | Where | What it does |
            | --- | --- | --- |
            | \`min\`, \`max\` | input | The range, as in any date input |
            | \`data-disabled-days="0,6"\` | \`.date-field\` | Weekdays that cannot be chosen, 0 (Sunday) to 6 |
            | \`data-disabled-dates="2026-12-24 2026-12-25"\` | \`.date-field\` | Single dates that cannot be chosen |
            | \`data-week-start="1"\` | \`.date-field\` | First day of the week; Sunday by default |

            A blocked day is struck through and does nothing when chosen. If someone types it, the field becomes invalid with a message, and the form does not submit. Check it on the server too: the browser is not a guarantee.
            `,
            `
            | Atributo | Onde | O que faz |
            | --- | --- | --- |
            | \`min\`, \`max\` | input | A faixa, como em qualquer input de data |
            | \`data-disabled-days="0,6"\` | \`.date-field\` | Dias da semana que não podem ser escolhidos, de 0 (domingo) a 6 |
            | \`data-disabled-dates="2026-12-24 2026-12-25"\` | \`.date-field\` | Datas avulsas que não podem ser escolhidas |
            | \`data-week-start="1"\` | \`.date-field\` | Primeiro dia da semana; domingo por padrão |

            Um dia bloqueado aparece riscado e não faz nada ao ser escolhido. Se alguém o digitar, o campo fica inválido com uma mensagem, e o formulário não é enviado. Valide também no servidor: o navegador não garante essa regra.
            `,
          ),
        },
        { kind: 'example', layout: 'block', html: both((lang) => dateFieldLimits(lang, 'df-delivery')) },
      ],
    },
    {
      id: 'states',
      title: l('States', 'Estados'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            The states are the ones of \`.input\`: \`aria-invalid="true"\` with a \`.field-error\`, \`disabled\` and \`readonly\`. The calendar does not open for a disabled or read-only field.
            `,
            `
            Os estados são os do \`.input\`: \`aria-invalid="true"\` com um \`.field-error\`, \`disabled\` e \`readonly\`. O calendário não abre num campo desabilitado ou somente leitura.
            `,
          ),
        },
        { kind: 'example', html: both((lang) => dateFieldStates(lang, 'df-states')) },
      ],
    },
    {
      id: 'keyboard',
      title: l('Keyboard', 'Teclado'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            | Key | In the calendar |
            | --- | --- |
            | Arrows | One day, or one week |
            | Home, End | First and last day of the week |
            | Page Up, Page Down | Previous and next month; with Shift, the year |
            | Tab, Shift+Tab | Previous month, next month and the day, in a circle inside the calendar |
            | Enter, Space | Choose the day and go back to the button |
            | Escape | Close without changing the field |

            Listen for the native \`input\` and \`change\` events of the field to react to a choice. Month names, weekdays and labels follow the closest \`lang\` attribute.
            `,
            `
            | Tecla | No calendário |
            | --- | --- |
            | Setas | Um dia, ou uma semana |
            | Home, End | Primeiro e último dia da semana |
            | Page Up, Page Down | Mês anterior e próximo; com Shift, o ano |
            | Tab, Shift+Tab | Mês anterior, próximo mês e o dia, em círculo dentro do calendário |
            | Enter, Espaço | Escolhe o dia e volta ao botão |
            | Esc | Fecha sem mudar o campo |

            Ouça os eventos nativos \`input\` e \`change\` do campo para reagir a uma escolha. Nomes dos meses, dias da semana e rótulos seguem o atributo \`lang\` mais próximo.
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
            - Every date field has a \`<label>\`; the calendar button takes its name from it.
            - For a period, use two fields ("From" and "To") and set the \`min\` of the second when the first changes.
            - For a birth date, use a plain \`<input type="date">\`: typing is faster than walking through years.
            - Show the accepted range in a \`.hint\` when there is one.
            `,
            `
            - Todo campo de data tem um \`<label>\`; o botão do calendário usa o mesmo nome.
            - Para um período, use dois campos ("De" e "Até") e defina o \`min\` do segundo quando o primeiro mudar.
            - Para data de nascimento, use um \`<input type="date">\` simples: digitar é mais rápido que andar pelos anos.
            - Mostre a faixa aceita num \`.hint\` quando houver uma.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
