import type { RuleDefinition } from '../types.js';
import { noDynamicKeyWrite } from './no-dynamic-key-write.js';
import { noHardcodedSecret } from './no-hardcoded-secret.js';
import { noLogRequestData } from './no-log-request-data.js';
import { noRawRowResponse } from './no-raw-row-response.js';
import { noUnscopedLookup } from './no-unscoped-lookup.js';

/** Built-in rules, in report order. */
export const RULES: readonly RuleDefinition[] = [noUnscopedLookup, noRawRowResponse, noLogRequestData, noDynamicKeyWrite, noHardcodedSecret];
