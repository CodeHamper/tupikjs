---
'@tupik/ui-native': minor
---

Icons, motion, and components for complete screens.

- **Icons**: `Icon` draws the set of `@tupik/ui-icons`, and `Button`, `Input`, `Tabs`, `Badge`, `ListItem`, `CommandPalette` and `EmptyState` take a name of it. The drawing comes from `react-native-svg`, a new optional peer: pass `icons={svgIcons}`, from `@tupik/ui-native/icons`, to `ThemeProvider`. Without it nothing else changes, and the buttons of the components keep a text mark.
- **Motion**: `Sheet` and toasts now have an exit, `Tabs` slides its mark and `Button` gives in under the finger. `usePresence` and `usePressScale` do the same for a component of your own. With reduced motion, everything changes at once.
- **New components**: `Screen`, `ListItem`, `Divider`, `Avatar`, `Checkbox`, `Switch`, `Select`, `Stepper`, `ProgressBar` and `EmptyState`.
- **Fields**: `Input` has `icon`, `prefix`, `suffix`, `clearable`, `loading`, `readOnly` and a button that shows a password. `DateField` goes to any month of any year and offers today.
- **`Sheet`** has `initialFocusRef` and `onClosed`. **`CommandPalette`** takes the focus in its search, works with the arrow keys and Enter, and has `loadingText`.
- **Fixes**: opening a `Sheet` no longer turns an iOS app to portrait; toasts go above the keyboard and keep the ones with an action the longest; `readOnly={false}` no longer unblocks a disabled `Input`; tabs react to the space bar on the web; a `Skeleton` no longer holds `InteractionManager`; and the calendar builds each date formatter once.
