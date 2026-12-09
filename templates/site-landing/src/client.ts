import './styles.js';
import '@tupik/ui/js';
import '@tupik/ui-motion/js';
import { hydrateIslands } from '@tupik/pages/client';

// Client entry (built by Vite): hydrate every island on the page from src/islands/. Motion and the UI script run on every page.
void hydrateIslands(import.meta.glob('./islands/*.tsx'));
