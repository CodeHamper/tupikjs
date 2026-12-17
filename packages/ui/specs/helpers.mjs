// Atalhos para escrever as specs: texto nos dois idiomas, atributo público e "não se aplica".

/** Texto em inglês e em português. */
export const l = (en, pt) => ({ en, pt });

/** Atributo público: como se escreve (`aria-busy="true"`), o seletor do elemento que o recebe e o que faz. */
export const attr = (name, on, en, pt) => ({ name, on, description: l(en, pt) });

/** Acessibilidade que não se aplica ao componente, com o motivo. */
export const na = (en, pt) => ({ notApplicable: l(en, pt) });

/** Motivo comum: estilo sem interação nem estado; a semântica é a do elemento HTML usado. */
export const STATIC = na(
  'Not applicable: it has no interaction, state or role of its own. The semantics come from the HTML element you put the class on.',
  'Não se aplica: não tem interação, estado nem papel próprio. A semântica vem do elemento HTML em que a classe é usada.',
);

/** Motivo comum: efeito só visual. */
export const DECORATIVE = na(
  'Not applicable: purely decorative. It adds no content, focus stop or role; keep text contrast readable on top of it.',
  'Não se aplica: é só decoração. Não acrescenta conteúdo, parada de foco nem papel; mantenha o contraste do texto por cima.',
);
