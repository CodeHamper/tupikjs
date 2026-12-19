import type { RuleDefinition } from '../types.js';
import { noDecorators } from './no-decorators.js';
import { noDynamicKeyWrite } from './no-dynamic-key-write.js';
import { noHardcodedSecret } from './no-hardcoded-secret.js';
import { noProcessEnvInHandler } from './no-process-env-in-handler.js';
import { noLogRequestData } from './no-log-request-data.js';
import { noRawRowResponse } from './no-raw-row-response.js';
import { relativeImportExtension } from './relative-import-extension.js';
import { noUnscopedLookup } from './no-unscoped-lookup.js';
import { noSqlInjection } from './no-sql-injection.js';
import { noCommandInjection } from './no-command-injection.js';
import { noDynamicCode } from './no-dynamic-code.js';
import { noUnescapedHtml } from './no-unescaped-html.js';
import { noSsrf } from './no-ssrf.js';
import { noPathTraversal } from './no-path-traversal.js';
import { noOpenRedirect } from './no-open-redirect.js';
import { noMassAssignment } from './no-mass-assignment.js';
import { noLeakyResponse } from './no-leaky-response.js';
import { noInsecureCookie } from './no-insecure-cookie.js';
import { noPermissiveCors } from './no-permissive-cors.js';
import { noWeakCrypto } from './no-weak-crypto.js';
import { noInsecureRandom } from './no-insecure-random.js';
import { noTimingUnsafeCompare } from './no-timing-unsafe-compare.js';
import { noDisabledTlsVerify } from './no-disabled-tls-verify.js';
import { noUnsafeRegex } from './no-unsafe-regex.js';

/** Built-in rules, in report order. */
export const RULES: readonly RuleDefinition[] = [
  noUnscopedLookup,
  noRawRowResponse,
  noLogRequestData,
  noDynamicKeyWrite,
  noHardcodedSecret,
  relativeImportExtension,
  noDecorators,
  noProcessEnvInHandler,
  noSqlInjection,
  noCommandInjection,
  noDynamicCode,
  noUnescapedHtml,
  noSsrf,
  noPathTraversal,
  noOpenRedirect,
  noMassAssignment,
  noLeakyResponse,
  noInsecureCookie,
  noPermissiveCors,
  noWeakCrypto,
  noInsecureRandom,
  noTimingUnsafeCompare,
  noDisabledTlsVerify,
  noUnsafeRegex,
];
