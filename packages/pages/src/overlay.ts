import type { ClassPaths } from '@tupik/core';
import { escapeHtml } from './render.js';

/** What the dev overlay shows about one page render. */
export interface OverlayInfo {
  readonly file: string;
  readonly access: unknown;
  /** Who may post the page form, when it has one. */
  readonly actionAccess?: unknown;
  /** Data classes of the props schema. */
  readonly classes: ClassPaths;
  /** Top-level fields the component received. */
  readonly kept: readonly string[];
  /** Top-level fields the loader returned that the cut removed. */
  readonly cut: readonly string[];
}

/** Readable form of an access rule: the keyword, or the parts of a policy object. */
export function describeAccess(access: unknown): string {
  if (typeof access === 'string') return access;
  if (typeof access === 'function') return 'policy (custom function)';
  if (typeof access !== 'object' || access === null) return 'custom';
  const rule = access as Record<string, unknown>;
  const parts = [`auth: ${typeof rule['auth'] === 'string' ? rule['auth'] : 'required'}`];
  if (typeof rule['owner'] === 'function') parts.push('owner check');
  if (typeof rule['check'] === 'function') parts.push('custom check');
  return parts.join(' · ');
}

/**
 * Panel added to every page while developing: the access rule, the props that reached the component with their data
 * class, and what the cut removed. It is plain HTML at the end of the body.
 */
export function overlayHtml(info: OverlayInfo): string {
  const classOf = new Map<string, string>();
  for (const [dataClass, paths] of Object.entries(info.classes)) {
    for (const path of paths ?? []) classOf.set(path.split('.')[0] ?? path, dataClass);
  }
  const field = (name: string): string => {
    const dataClass = classOf.get(name);
    return `<li><code>${escapeHtml(name)}</code>${dataClass === undefined ? '' : ` <b>${escapeHtml(dataClass)}</b>`}</li>`;
  };
  const rows: readonly [string, string][] = [
    ['access', `<code>${escapeHtml(describeAccess(info.access))}</code>`],
    ...(info.actionAccess === undefined ? [] : [['form post', `<code>${escapeHtml(describeAccess(info.actionAccess))}</code>`] as [string, string]]),
    ['props', info.kept.length === 0 ? 'none' : `<ul style="margin:0;padding-left:1em">${info.kept.map(field).join('')}</ul>`],
    ['cut', info.cut.length === 0 ? 'nothing' : `<ul style="margin:0;padding-left:1em">${info.cut.map(field).join('')}</ul>`],
  ];
  return (
    `<details data-tupik-overlay style="position:fixed;right:12px;bottom:12px;z-index:2147483647;max-width:22rem;` +
    `padding:8px 12px;font:12px/1.5 ui-monospace,monospace;color:#e8eaf0;background:#14161c;border:1px solid #3a3f4b;border-radius:8px">` +
    `<summary style="cursor:pointer">tupik · ${escapeHtml(info.file)}</summary><dl style="margin:8px 0 0">` +
    rows.map(([name, value]) => `<dt style="opacity:.7">${name}</dt><dd style="margin:0 0 6px">${value}</dd>`).join('') +
    `</dl></details>`
  );
}
