// As specs dos componentes do @tupik/ui, um arquivo por página da documentação.
// O manifesto (scripts/manifest.mjs) junta estas descrições com o que lê do CSS e do JS, e o site as mostra na
// seção "Contrato" de cada página. Toda classe de src/layout.css e src/components/*.css precisa de dono aqui.

import appScreens from './app-screens.mjs';
import badgesAlerts from './badges-alerts.mjs';
import buttons from './buttons.mjs';
import cards from './cards.mjs';
import carousel from './carousel.mjs';
import chat from './chat.mjs';
import commandPalette from './command-palette.mjs';
import content from './content.mjs';
import dataDisplay from './data-display.mjs';
import dateField from './date-field.mjs';
import effects from './effects.mjs';
import formFields from './form-fields.mjs';
import forms from './forms.mjs';
import layout from './layout.mjs';
import loading from './loading.mjs';
import menusModals from './menus-modals.mjs';
import navigation from './navigation.mjs';
import resizable from './resizable.mjs';
import tree from './tree.mjs';

export const specs = [
  ...layout, ...buttons, ...forms, ...formFields, ...cards, ...badgesAlerts, ...navigation, ...menusModals,
  ...dataDisplay, ...content, ...chat, ...effects, ...appScreens,
  ...dateField, ...commandPalette, ...tree, ...resizable, ...carousel, ...loading,
];
