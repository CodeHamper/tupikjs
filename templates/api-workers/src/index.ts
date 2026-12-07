import { createEdgeWorker } from '@tupik/edge';
import { app } from './app.js';

export default createEdgeWorker(app);
