/**
 * Famílias de página com identidade própria: cada uma tem uma cor de destaque e um motivo gráfico (CSS em
 * src/styles/family.css, atributo `data-family` no <main> e no cabeçalho). A home é a família que junta as três.
 */
export const FAMILY_IDS = ['home', 'framework', 'pages', 'ui'] as const;

export type FamilyId = (typeof FAMILY_IDS)[number];

/** Famílias de produto: a que cada grupo do índice de pacotes pertence (runtimes seguem o framework). */
export const PRODUCT_FAMILY_BY_GROUP: Readonly<Record<string, FamilyId>> = {
  framework: 'framework',
  runtimes: 'framework',
  pages: 'pages',
  ui: 'ui',
};
