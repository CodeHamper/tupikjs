// Números no idioma da página: o <T> recebe as duas versões e o CSS mostra a do idioma ativo.
const numberFormat = { en: new Intl.NumberFormat('en-US'), pt: new Intl.NumberFormat('pt-BR') };

export const bilingual = (value: number) => ({ en: numberFormat.en.format(value), pt: numberFormat.pt.format(value) });
