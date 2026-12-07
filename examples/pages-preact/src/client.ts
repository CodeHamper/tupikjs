import './styles.js';
import { hydrateIslands } from '@tupik/pages/client';

// Client entry (built by Vite): hydrate every island on the page from `src/islands/`.
void hydrateIslands(import.meta.glob('./islands/*.tsx'));
