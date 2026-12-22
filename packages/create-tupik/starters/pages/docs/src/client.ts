import './styles.js';
import { hydrateIslands } from '@tupik/pages/client';
import { enableCopyButtons } from './copy-code.js';

// Client entry (built by Vite): the copy buttons of the code blocks, then every island on the page from src/islands/.
enableCopyButtons();
void hydrateIslands(import.meta.glob('./islands/*.tsx'));
