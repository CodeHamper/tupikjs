import type { PackageLanding } from './types';
import { uiIcons } from './ui-icons';

export type { Comparison, ComparisonRow, PackageDemo, PackageLanding } from './types';

/** Landings de pacote em /packages/<slug>/, na ordem do índice. Pacote novo: um arquivo nesta pasta e uma linha aqui. */
export const packageLandings: readonly PackageLanding[] = [uiIcons];

export const PACKAGES_PATH = '/packages/';

export const packagePath = (slug: string): string => `${PACKAGES_PATH}${slug}/`;

export function findPackageLanding(slug: string): PackageLanding | undefined {
  return packageLandings.find((landing) => landing.slug === slug);
}
