import type { ContentGuide } from '../guide-blocks';
import { examplesGuides } from './examples';
import { packagesGuides } from './packages';
import { pagesGuides } from './pages';
import { recipesGuides } from './recipes';
import { securityGuides } from './security';

/** Todos os guias escritos como dados, servidos por pages/docs/[...slug].astro. */
export const contentGuides: readonly ContentGuide[] = [...examplesGuides, ...securityGuides, ...packagesGuides, ...pagesGuides, ...recipesGuides];
