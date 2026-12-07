import './styles.js';
import { hydrateIslands } from '@tupik/pages/client';

void hydrateIslands(import.meta.glob('./islands/*.tsx'));
