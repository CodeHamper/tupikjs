import { app } from '../src/app.js';

export default { fetch: (request: Request): Promise<Response> => app.fetch(request) };
