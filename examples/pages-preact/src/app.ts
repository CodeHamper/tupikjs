import assets from 'virtual:tupik-pages/assets';
import { createSite } from './site.js';

/** App used by `src/server.ts`: every `.tsx` under `src/pages` becomes a GET route. */
export const app = createSite(import.meta.glob('./pages/**/*.tsx', { eager: true }), assets, import.meta.env.DEV);
