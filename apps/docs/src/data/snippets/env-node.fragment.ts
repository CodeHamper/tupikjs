import { serve } from '@tupik/node';
import { env } from './env';

const vars = env.parse(); // «throws one EnvError listing every problem|lança um EnvError com todos os problemas»
serve(app, { port: vars.PORT });
