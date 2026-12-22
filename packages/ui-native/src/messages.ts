/** Text the components write by themselves. Every other string is a prop. */
export interface Messages {
  /** Close button of a sheet, an alert or a toast. */
  close: string;
  /** Said after the label of a field with an error, where the platform has no invalid state. */
  invalid: string;
  /** Said and written after the label of a required field. */
  required: string;
  /** Opens the calendar of a date field. */
  chooseDate: string;
  previousMonth: string;
  nextMonth: string;
  /** Names of the buttons that move the list of months by a year. */
  previousYear: string;
  nextYear: string;
  /** Opens the list of months, said after the month on screen. */
  chooseMonth: string;
  /** Chooses the current day in a date field. */
  today: string;
  /** Text of a select with no value. */
  chooseOption: string;
  /** Clears the value of a field. */
  clear: string;
  /** Shows the text of a password field. */
  showPassword: string;
  hidePassword: string;
  /** Buttons of a stepper. The label of the field is said after them. */
  decrease: string;
  increase: string;
  /** Shown when a search finds nothing. */
  noResults: string;
  /** Announced after each search. */
  results: (count: number) => string;
}

/** English, the default. */
export const enMessages: Messages = {
  close: 'Close',
  invalid: 'invalid',
  required: 'required',
  chooseDate: 'Choose a date',
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  previousYear: 'Previous year',
  nextYear: 'Next year',
  chooseMonth: 'Choose the month',
  today: 'Today',
  chooseOption: 'Choose an option',
  clear: 'Clear',
  showPassword: 'Show password',
  hidePassword: 'Hide password',
  decrease: 'Decrease',
  increase: 'Increase',
  noResults: 'Nothing found.',
  results: (count) => (count === 1 ? '1 result' : `${count} results`),
};

/** Brazilian Portuguese. */
export const ptBRMessages: Messages = {
  close: 'Fechar',
  invalid: 'inválido',
  required: 'obrigatório',
  chooseDate: 'Escolher uma data',
  previousMonth: 'Mês anterior',
  nextMonth: 'Próximo mês',
  previousYear: 'Ano anterior',
  nextYear: 'Próximo ano',
  chooseMonth: 'Escolher o mês',
  today: 'Hoje',
  chooseOption: 'Escolher uma opção',
  clear: 'Limpar',
  showPassword: 'Mostrar a senha',
  hidePassword: 'Esconder a senha',
  decrease: 'Diminuir',
  increase: 'Aumentar',
  noResults: 'Nada encontrado.',
  results: (count) => (count === 1 ? '1 resultado' : `${count} resultados`),
};
