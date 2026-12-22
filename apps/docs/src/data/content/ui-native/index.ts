import type { ContentGuide } from '../../guide-blocks';
import { accessibilityGuide } from './accessibility';
import { componentsGuide } from './components';
import { iconsGuide, motionGuide, themeGuide } from './design';
import { formsGuide } from './forms';
import { startGuide } from './start';

/** Guia do `@tupik/ui-native`, na ordem da sidebar: `/docs/ui-native/` e as páginas abaixo dele. */
export const uiNativeGuides: readonly ContentGuide[] = [startGuide, componentsGuide, formsGuide, themeGuide, iconsGuide, motionGuide, accessibilityGuide];
