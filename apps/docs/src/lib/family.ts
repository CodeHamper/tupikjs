import { findPackageLanding } from '@site-data/package-pages';
import { catalogGroupOf } from '@site-data/package-pages/catalog';
import { PRODUCT_FAMILY_BY_GROUP, type FamilyId } from '@site-data/families';
import { normalizePath } from './layout.js';

/**
 * Família da página pelo caminho: `/` é a home; `/framework/`, `/pages/` e `/ui/**` são as famílias de produto;
 * `/packages/<slug>/` herda a família do grupo do catálogo. Os outros caminhos (docs, métricas) não têm família.
 */
export function familyOf(path: string): FamilyId | undefined {
  const pathname = normalizePath(path);
  if (pathname === '/') return 'home';
  if (pathname === '/framework/') return 'framework';
  if (pathname === '/pages/') return 'pages';
  if (pathname === '/ui/' || pathname.startsWith('/ui/')) return 'ui';
  const slug = /^\/packages\/([^/]+)\/$/.exec(pathname)?.[1];
  if (!slug) return undefined;
  const landing = findPackageLanding(slug);
  const group = landing ? catalogGroupOf(landing.name) : undefined;
  return group ? PRODUCT_FAMILY_BY_GROUP[group.id] : undefined;
}
