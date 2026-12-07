/** Static routes owned by the framework docs phase. */
const ROUTES = [
  '/docs/quickstart/',
  '/docs/router/',
  '/docs/schema/',
  '/docs/client/',
  '/docs/openapi/',
  '/docs/node/',
  '/docs/edge-bun/',
  '/docs/infra/',
  '/docs/api/',
] as const;

export function paths(): readonly string[] {
  return ROUTES;
}
