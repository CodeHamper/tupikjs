import assets from 'virtual:tupik-pages/assets';
import { createSite } from './site.js';

export const app = createSite(import.meta.glob('./pages/**/*.tsx', { eager: true }), assets, import.meta.env.DEV);
