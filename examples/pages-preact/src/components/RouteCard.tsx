export interface RouteCardData {
  readonly href: string;
  readonly title: string;
  readonly description: string;
  readonly access: 'public' | 'authenticated';
}

/** One card of the home route grid, with the route access rule as a badge. */
export function RouteCard({ route }: { readonly route: RouteCardData }) {
  return (
    <article class="card card-interactive ex-route">
      <div class="card-body stack stack-sm">
        <div class="cluster cluster-between">
          <h2 class="title">
            <a class="card-link" href={route.href}>
              {route.title}
            </a>
          </h2>
          <span class={route.access === 'authenticated' ? 'badge badge-brand' : 'badge badge-outline'}>
            {route.access}
          </span>
        </div>
        <p class="text-muted">{route.description}</p>
      </div>
    </article>
  );
}
