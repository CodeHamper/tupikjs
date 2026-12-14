import './styles.js';
import { hydrateIslands, reportErrors } from '@tupik/pages/client';

// Browser errors go to the collector named by PUBLIC_ERROS_DSN at build time
// (a public DSN key, by design — no secret ships in the bundle; unset = off).
const errosDsn: string | undefined = import.meta.env.PUBLIC_ERROS_DSN;
if (errosDsn) reportErrors({ dsn: errosDsn });

void hydrateIslands(import.meta.glob('./islands/*.tsx'));
