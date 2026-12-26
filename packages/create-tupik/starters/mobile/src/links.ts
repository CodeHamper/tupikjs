import { createDeepLinks } from '@tupik/mobile';
import { LINK_HOST } from './config';

/**
 * Every link the app answers to. Any app or page can open a link, so only what is listed here goes through: a new
 * screen that opens by link needs a line. `npx uri-scheme open "__TUPIK_SCHEME__-dev://notes/<id>" --android` tries one.
 */
export const links = createDeepLinks({
  // One scheme per variant of app.config.ts.
  prefixes: ['__TUPIK_SCHEME__://', '__TUPIK_SCHEME__-dev://', '__TUPIK_SCHEME__-preview://', ...(LINK_HOST ? [`https://${LINK_HOST}`] : [])],
  routes: {
    notes: '/notes',
    note: '/notes/:id',
  },
});
