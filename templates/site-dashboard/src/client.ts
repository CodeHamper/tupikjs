import './styles.js';
import '@tupik/ui/js';
import '@tupik/ui-charts';
import '@tupik/ui-motion/js';
import { hydrateIslands } from '@tupik/pages/client';

// Client entry: the Tupik UI behaviors (tabs, dialogs, menus, toasts, sortable tables, fields), the chart element,
// the motion script, and every island on the page. ThemeToggle sits in every layout, so this loads on every page.
void hydrateIslands(import.meta.glob('./islands/*.tsx'));
