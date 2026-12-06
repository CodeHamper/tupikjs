import { l, type Localized } from './i18n';

/** Família de pacotes: o framework e a Tupik UI andam cada um numa linha de versão (`.changeset/config.json#fixed`). */
export interface PackageFamily {
  id: 'framework' | 'ui';
  name: Localized;
  href: string;
  /** O pacote pertence a esta família. */
  match: (name: string) => boolean;
}

export const packageFamilies: readonly PackageFamily[] = [
  { id: 'framework', name: l('Tupik framework', 'Tupik framework'), href: '/framework/', match: (name) => !name.startsWith('@tupik/ui') },
  { id: 'ui', name: l('Tupik UI', 'Tupik UI'), href: '/ui/', match: (name) => name.startsWith('@tupik/ui') },
];

interface Manifest {
  name: string;
  version: string;
  private?: boolean;
}

/** Os package.json do monorepo, lidos no build: a lista de pacotes públicos segue o repositório sozinha. */
const manifests = import.meta.glob<Manifest>('../../../../packages/*/package.json', { eager: true, import: 'default' });

/** Pacote publicado no npm (não `private`), com a versão do repositório. */
export interface PublicPackage {
  name: string;
  version: string;
}

export const publicPackages: readonly PublicPackage[] = Object.values(manifests)
  .filter((manifest) => manifest.private !== true)
  .map(({ name, version }) => ({ name, version }))
  .sort((a, b) => a.name.localeCompare(b.name));
