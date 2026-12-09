import { app } from './app.js';

// Vite server entry (and a Workers module): the default export answers `fetch`.
export default { fetch: (request: Request): Promise<Response> => app.fetch(request) };
