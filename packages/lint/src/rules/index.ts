import type { RuleDefinition } from '../types.js';
import { noDecorators } from './no-decorators.js';
import { noDynamicKeyWrite } from './no-dynamic-key-write.js';
import { noHardcodedSecret } from './no-hardcoded-secret.js';
import { noProcessEnvInHandler } from './no-process-env-in-handler.js';
import { noLogRequestData } from './no-log-request-data.js';
import { noRawRowResponse } from './no-raw-row-response.js';
import { relativeImportExtension } from './relative-import-extension.js';
import { noUnscopedLookup } from './no-unscoped-lookup.js';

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
];
