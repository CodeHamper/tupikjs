import { edgeGuides } from './edge';
import { selfHostedGuides } from './self-hosted';

export type { DeployCode, DeployGuide, DeployStep } from './types';

/** Os seis guias, na ordem em que a página os mostra. */
export const deployGuides = [...edgeGuides, ...selfHostedGuides];
