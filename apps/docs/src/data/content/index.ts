import type { ContentGuide } from '../guide-blocks';
import { examplesGuides } from './examples';
import { markdownGuides } from './markdown';
import { migrationGuides } from './migration';
import { mobileGuides } from './mobile';
import { mobileUpdatesGuides } from './mobile-updates';
import { packagesGuides } from './packages';
import { pagesGuides } from './pages';
import { recipesGuides } from './recipes';
import { securityGuides } from './security';
import { supportGuide } from './support';
import { uiNativeGuides } from './ui-native';
import { uiReactGuides } from './ui-react';

/** Todos os guias escritos como dados, servidos pelas rotas de /docs. */
export const contentGuides: readonly ContentGuide[] = [...examplesGuides, ...securityGuides, ...packagesGuides, ...pagesGuides, ...markdownGuides, ...recipesGuides, ...migrationGuides, ...uiReactGuides, ...uiNativeGuides, ...mobileGuides, ...mobileUpdatesGuides, supportGuide];
