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
  /** Clears the value of a date field. */
  clear: string;
  /** Shown when no command matches. */
  noResults: string;
  /** Announced after each search of the command palette. */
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
  clear: 'Clear',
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
  clear: 'Limpar',
  noResults: 'Nada encontrado.',
  results: (count) => (count === 1 ? '1 resultado' : `${count} resultados`),
};
