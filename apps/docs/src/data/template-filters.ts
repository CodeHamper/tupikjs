import { l, type Localized } from './i18n';
import type { TemplateKind, TemplateRuntime } from './templates';

/** Opções dos dois grupos de filtro da vitrine; os cards guardam `data-kind` e `data-runtime`. */

export interface FilterOption<T extends string> {
  readonly id: T;
  readonly label: Localized;
}

export type KindFilter = 'all' | TemplateKind;
export type RuntimeFilter = 'all' | TemplateRuntime;

export const KIND_FILTERS: readonly FilterOption<KindFilter>[] = [
  { id: 'all', label: l('All', 'Todos') },
  { id: 'api', label: l('APIs', 'APIs') },
  { id: 'realtime', label: l('Realtime', 'Tempo real') },
  { id: 'ai', label: l('AI (MCP)', 'IA (MCP)') },
  { id: 'site', label: l('Sites', 'Sites') },
];

export const RUNTIME_FILTERS: readonly FilterOption<RuntimeFilter>[] = [
  { id: 'all', label: l('All', 'Todos') },
  { id: 'node', label: l('Node.js', 'Node.js') },
  { id: 'bun', label: l('Bun', 'Bun') },
  { id: 'workers', label: l('Workers', 'Workers') },
];
