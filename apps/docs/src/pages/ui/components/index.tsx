import { definePage } from '@tupik/pages';
import { catalogMeta, UI_CATALOG_PATH } from '@site-data/ui/catalog';
import { CatalogPage } from '../../../components/ui-catalog/CatalogPage.js';
import { pageHead } from '../../../lib/head.js';

export default definePage({
  access: 'public',
  prerender: true,
  title: catalogMeta.title.en,
  head: pageHead({ title: catalogMeta.title, description: catalogMeta.description, path: UI_CATALOG_PATH }),
  component: CatalogPage,
});
