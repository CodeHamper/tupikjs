import assets from 'virtual:tupik-pages/assets';
import { createSite } from './site.js';

// In dev the stylesheet is linked by the client entry, which pages without islands never load: link it on every page.
const pageAssets = import.meta.env.DEV ? { ...assets, always: [...(assets.always ?? []), '/src/styles.ts'] } : assets;

/** App used by `src/server.ts`: every `.tsx` under `src/pages` becomes a GET route. */
export const app = createSite(import.meta.glob('./pages/**/*.tsx', { eager: true }), pageAssets, import.meta.env.DEV);
