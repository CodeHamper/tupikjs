/** One node of a JSON-LD graph: a typed schema.org object with an `@id` other nodes can point at. */
export interface JsonLdNode {
  /** Absolute URL that identifies the node, usually the page URL with a fragment (`https://x.dev/#organization`). */
  readonly '@id': string;
  readonly '@type': string | readonly string[];
  readonly [property: string]: unknown;
}

/** The string `@id`s that name more than one of the nodes, each once. */
export function repeatedIds(nodes: readonly unknown[]): string[] {
  const seen = new Set<string>();
  const repeated = new Set<string>();
  for (const node of nodes) {
    const id = typeof node === 'object' && node !== null ? (node as { readonly '@id'?: unknown })['@id'] : undefined;
    if (typeof id !== 'string') continue;
    if (seen.has(id)) repeated.add(id);
    seen.add(id);
  }
  return [...repeated];
}

/**
 * One schema.org `@graph` for `PageHead.jsonLd`, so the entities of a page (site, organization, article) are declared
 * once and refer to each other with `{ '@id': ... }`. Throws when a node is not an object or has no `@id`, or two nodes have the same one.
 */
export function jsonLdGraph(nodes: readonly JsonLdNode[]): { readonly '@context': 'https://schema.org'; readonly '@graph': readonly JsonLdNode[] } {
  for (const [index, node] of nodes.entries()) {
    if (typeof node !== 'object' || node === null) throw new Error(`pages: node ${index + 1} of jsonLdGraph is not an object`);
    if (typeof node['@id'] !== 'string' || node['@id'] === '') throw new Error('pages: every node of jsonLdGraph needs an `@id`');
  }
  const [repeated] = repeatedIds(nodes);
  if (repeated !== undefined) throw new Error(`pages: jsonLdGraph has two nodes with the @id "${repeated}"`);
  return { '@context': 'https://schema.org', '@graph': nodes };
}
