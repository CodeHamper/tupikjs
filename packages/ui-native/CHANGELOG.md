# @tupik/ui-native

## 0.1.0

### Minor Changes

- eb8ab60: First version: Tupik UI for React Native and Expo.
  
  - **Theme**: `ThemeProvider`, `useTheme` and `makeStyles`, with light, dark and system schemes and the six brand presets. The tokens are generated from the configuration of `@tupik/ui`, and the contrast of the pairs the components use is tested in every scheme and brand. `@tupik/ui-native/tokens` has the same values as plain data.
  - **Components**: `Text`, `Button`, `Input`, `Field`, `DateField`, `Card`, `Badge`, `Alert`, `Sheet`, `Tabs`, `ToastProvider` with `useToast`, `Loading`, `Skeleton` and `CommandPalette`. Built only with `react-native`: names, roles, states, announcements, 44 dp targets and reduced motion included.
  - **For tools**: `@tupik/ui-native/manifest` lists the components, props, accepted values and tokens, and `AGENTS.md` has the rules for writing screens.
  
  `react` (19 or later) and `react-native` (0.81 or later) are peer dependencies. There are no other dependencies and no native code.
