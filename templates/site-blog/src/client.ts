import './styles.js';
import '@tupik/ui-motion/js';
import { hydrateIslands } from '@tupik/pages/client';

// Client entry (built by Vite): the reveal motion, then every island the page renders from src/islands/.
void hydrateIslands(import.meta.glob('./islands/*.tsx'));
