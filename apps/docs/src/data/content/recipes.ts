import type { ContentGuide } from '../guide-blocks';
import { authRecipes } from './recipes-auth';
import { dataRecipes } from './recipes-data';

/** Receitas, na ordem da sidebar (docs.ts): sessão e CSRF, multi-tenant, webhooks, D1, validadores, MCP. */
export const recipesGuides: readonly ContentGuide[] = [...authRecipes, ...dataRecipes];
