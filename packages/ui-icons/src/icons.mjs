// @ts-check
import { arrowsIcons } from './icons/arrows.mjs';
import { interfaceIcons } from './icons/interface.mjs';
import { securityIcons } from './icons/security.mjs';
import { filesIcons } from './icons/files.mjs';
import { communicationIcons } from './icons/communication.mjs';
import { commerceIcons } from './icons/commerce.mjs';
import { dataIcons } from './icons/data.mjs';
import { developmentIcons } from './icons/development.mjs';
import { devicesIcons } from './icons/devices.mjs';
import { mediaIcons } from './icons/media.mjs';
import { peopleIcons } from './icons/people.mjs';
import { statusIcons } from './icons/status.mjs';
import { placesIcons } from './icons/places.mjs';
import { toolsIcons } from './icons/tools.mjs';
import { natureIcons } from './icons/nature.mjs';
/**
 * Fonte única dos ícones do Tupik UI. O build (scripts/build.mjs) gera a partir daqui
 * o sprite, os arquivos SVG avulsos e o índice JSON.
 *
 * Regras de desenho: grade 24x24, traço (stroke="currentColor"), cantos e pontas arredondados.
 * O traço e a cor vêm da classe `.icon` do @tupik/ui; por isso o conteúdo não define stroke.
 */

/**
 * @typedef {'arrows' | 'interface' | 'security' | 'files' | 'communication' | 'commerce' | 'data' | 'devices' | 'media' | 'people' | 'status' | 'places' | 'tools' | 'nature' | 'development'} IconCategory
 */

/**
 * @typedef {object} IconDef
 * @property {string} name Nome em kebab-case em inglês (vira `i-<name>` no sprite).
 * @property {IconCategory} category
 * @property {readonly string[]} tags Palavras extras para a busca (em inglês).
 * @property {string} path Marcação interna do SVG (um ou mais elementos), sem o <svg> externo.
 */

/** Todos os ícones, na ordem das categorias (cada categoria vive em src/icons/<categoria>.mjs). */
/** @type {readonly IconDef[]} */
export const icons = [
  ...arrowsIcons,
  ...interfaceIcons,
  ...securityIcons,
  ...filesIcons,
  ...communicationIcons,
  ...commerceIcons,
  ...dataIcons,
  ...developmentIcons,
  ...devicesIcons,
  ...mediaIcons,
  ...peopleIcons,
  ...statusIcons,
  ...placesIcons,
  ...toolsIcons,
  ...natureIcons,
];
