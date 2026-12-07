import type { Localized } from '../i18n';
import type { DeployTarget } from '../templates';

/** Tipos dos guias de deploy da vitrine, um por destino com âncora `#deploy-<id>`. */

export interface DeployCode {
  readonly label: string;
  readonly body: string;
}

export interface DeployStep {
  readonly title: Localized;
  readonly body: Localized;
  readonly code?: DeployCode;
}

export interface DeployGuide {
  readonly id: DeployTarget;
  readonly title: Localized;
  readonly lead: Localized;
  readonly steps: readonly DeployStep[];
}

/** Passo com código opcional, sem repetir as chaves em cada guia. */
export const step = (title: Localized, body: Localized, code?: DeployCode): DeployStep => ({
  title,
  body,
  ...(code ? { code } : {}),
});
