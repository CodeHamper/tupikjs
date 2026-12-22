import { l, type Localized } from './i18n';

/** Família de pacotes: o framework e a Tupik UI andam cada um numa linha de versão (`.changeset/config.json#fixed`); o Pages tem a sua. */
export interface PackageFamily {
  id: 'framework' | 'pages' | 'ui';
  name: Localized;
  href: string;
  /** O pacote pertence a esta família. */
  match: (name: string) => boolean;
}

export const packageFamilies: readonly PackageFamily[] = [
  { id: 'framework', name: l('Tupik framework', 'Tupik framework'), href: '/framework/', match: (name) => !name.startsWith('@tupik/ui') && name !== '@tupik/pages' },
  { id: 'pages', name: l('Tupik Pages', 'Tupik Pages'), href: '/pages/', match: (name) => name === '@tupik/pages' },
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

/** Versão de um pacote que ainda não saiu no npm (a mesma regra de .github/scripts/publish.mjs). */
const UNRELEASED = '0.0.0';

const repositoryPackages: readonly PublicPackage[] = Object.values(manifests)
  .filter((manifest) => manifest.private !== true)
  .map(({ name, version }) => ({ name, version }))
  .sort((a, b) => a.name.localeCompare(b.name));

/** Os pacotes que já estão no npm: as contagens e as métricas do site só falam destes. */
export const publicPackages: readonly PublicPackage[] = repositoryPackages.filter((pkg) => pkg.version !== UNRELEASED);

/** Versão de um pacote público do repositório; `0.0.0` antes da primeira publicação (veja `isUnreleased`). */
export function versionOf(name: string): string {
  const found = repositoryPackages.find((pkg) => pkg.name === name);
  if (found === undefined) throw new Error(`packages: ${name} is not a public package of the repository`);
  return found.version;
}

/** O pacote ainda não saiu da 0.0.0: as páginas dele mostram "prévia" até a primeira versão publicada. */
export const isUnreleased = (name: string): boolean => versionOf(name) === UNRELEASED;

/** Selo curto de um pacote: `v1.2.3`, ou "prévia" antes da primeira publicação. */
export const versionLabel = (name: string): Localized =>
  isUnreleased(name) ? l('preview', 'prévia') : l(`v${versionOf(name)}`, `v${versionOf(name)}`);
