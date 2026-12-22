import { attr, l } from './helpers.mjs';

const doc = 'date-field';

export default [
  {
    id: 'date-field', doc, base: ['.date-field'],
    parts: ['date-field-button', 'calendar', 'calendar-header', 'calendar-title', 'calendar-nav', 'calendar-grid', 'calendar-day'],
    name: l('Date field', 'Campo de data'),
    description: l(
      'A native `<input type="date">` with a calendar of the design system. The input keeps the value (`YYYY-MM-DD`), typing, `min`, `max` and the form behavior; `ui.js` adds the button and the calendar. Without JavaScript, or without the popover API, the browser picker stays.',
      'Um `<input type="date">` nativo com um calendário do sistema de design. O input guarda o valor (`AAAA-MM-DD`), a digitação, `min`, `max` e o comportamento de formulário; o `ui.js` acrescenta o botão e o calendário. Sem JavaScript, ou sem a API de popover, fica o seletor do navegador.',
    ),
    attributes: [
      attr('data-date-field', '.date-field', 'Turns the behavior on.', 'Liga o comportamento.'),
      attr('data-week-start="1"', '.date-field', 'First day of the week, 0 (Sunday, the default) to 6.', 'Primeiro dia da semana, de 0 (domingo, o padrão) a 6.'),
      attr('data-disabled-days="0,6"', '.date-field', 'Weekdays that cannot be chosen, 0 to 6.', 'Dias da semana que não podem ser escolhidos, de 0 a 6.'),
      attr('data-disabled-dates="2026-12-25"', '.date-field', 'Dates that cannot be chosen, separated by commas or spaces.', 'Datas que não podem ser escolhidas, separadas por vírgula ou espaço.'),
      attr('aria-selected="true"', '.calendar-grid td', 'The day that is in the field, written by `ui.js`.', 'O dia que está no campo, escrito pelo `ui.js`.'),
      attr('aria-current="date"', '.calendar-day', 'Today, written by `ui.js`.', 'Hoje, escrito pelo `ui.js`.'),
      attr('aria-disabled="true"', '.calendar-day', 'A day that cannot be chosen, written by `ui.js`.', 'Um dia que não pode ser escolhido, escrito pelo `ui.js`.'),
      attr('data-dir="1"', '.calendar-nav', 'Direction of the month button (`-1`, `1`), written by `ui.js`.', 'Sentido do botão de mês (`-1`, `1`), escrito pelo `ui.js`.'),
    ],
    script: true,
    a11y: [
      l('The button opens a `role="dialog"` named after the label of the field, and focus goes to the chosen day (or today). Escape and a click outside close it; Escape and choosing a day return focus to the button.', 'O botão abre um `role="dialog"` com o nome do rótulo do campo, e o foco vai para o dia escolhido (ou hoje). Esc e clique fora fecham; Esc e a escolha de um dia devolvem o foco ao botão.'),
      l('In the grid: arrows move by day and week, Home and End go to the ends of the week, Page Up and Page Down change the month (with Shift, the year), Enter or Space chooses.', 'Na grade: setas andam por dia e por semana, Home e End vão às pontas da semana, Page Up e Page Down trocam o mês (com Shift, o ano), Enter ou Espaço escolhe.'),
      l('Tab and Shift+Tab go around the month buttons and the day, and never leave the open calendar.', 'Tab e Shift+Tab circulam entre os botões de mês e o dia, e nunca saem do calendário aberto.'),
      l('A blocked day keeps receiving focus, with `aria-disabled="true"`, and does nothing when chosen. Typed by hand, it makes the field invalid with a message.', 'Um dia bloqueado continua recebendo foco, com `aria-disabled="true"`, e não faz nada ao ser escolhido. Digitado à mão, deixa o campo inválido com uma mensagem.'),
      l('Each day has its full date as the accessible name, and the month title is a live region. On touch screens the days grow to 2.75rem.', 'Cada dia tem a data completa como nome acessível, e o título do mês é uma região viva. Em telas de toque os dias crescem para 2.75rem.'),
      l('Dates and labels follow the closest `lang` attribute.', 'Datas e rótulos seguem o atributo `lang` mais próximo.'),
    ],
    do: [
      l('Give the input a `<label>` and set `min` and `max` when the range is known.', 'Dê um `<label>` ao input e defina `min` e `max` quando a faixa é conhecida.'),
      l('Check blocked dates on the server too.', 'Confira as datas bloqueadas também no servidor.'),
    ],
    dont: [
      l('Do not use the calendar for a birth date; a plain `<input type="date">` is faster to type in.', 'Não use o calendário para data de nascimento; digitar num `<input type="date">` simples é mais rápido.'),
      l('Do not write the `.calendar` markup by hand; the classes are listed only so you can adjust the look.', 'Não escreva a marcação do `.calendar` à mão; as classes estão listadas só para ajustar a aparência.'),
    ],
  },
];
