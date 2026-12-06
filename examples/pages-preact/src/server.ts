import { app } from './app.js';

// Vite server entry (and a Workers module): the default export answers `fetch`.
export default { fetch: (r: Request): Promise<Response> => app.fetch(r) };
