import type { ContentGuide } from '../guide-blocks';
import { securityModelGuide } from './security-model';
import { securityPackageGuides } from './security-packages';
import { securityToolGuides } from './security-tools';

/** Grupo Segurança: modelo, auditoria, testes e fuzz, mapa de dados, lint e hash de senha. */
export const securityGuides: readonly ContentGuide[] = [securityModelGuide, ...securityToolGuides, ...securityPackageGuides];
