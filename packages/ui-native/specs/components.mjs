// Written contract of each component: what the types cannot say. Props, types and defaults are read from src/ by
// scripts/manifest.mjs, which fails when a component has no entry here or an entry has no component.

/**
 * @typedef {object} ComponentSpec
 * @property {string} name exported component
 * @property {string} file source, relative to src/components
 * @property {string} [props] name of the props type (default: `<name>Props`)
 * @property {string} summary
 * @property {string} use when to choose it
 * @property {string} avoid when not to
 * @property {string[]} accessibility what it already does, and what is left to the app
 * @property {string} example
 * @property {string} [web] class of @tupik/ui with the same job
 */

/** @type {ComponentSpec[]} */
export const components = [
  {
    name: 'Text',
    file: 'Text.tsx',
    summary: 'Text with the type scale and the semantic colours of the theme.',
    use: 'Every text on the screen.',
    avoid: 'Do not set `fontSize` or `color` in `style`: use `variant` and `tone`.',
    accessibility: [
      '`display`, `title` and `heading` have the heading role; on the web they also have level 1, 2 and 3.',
      'Text grows with the font size of the system. Do not turn `allowFontScaling` off.',
    ],
    example: '<Text variant="title">Invoices</Text>',
    web: 'headline',
  },
  {
    name: 'Icon',
    file: 'Icon.tsx',
    summary: 'One icon of the Tupik UI set, in the size of the text and in a colour of the theme.',
    use: 'Next to a text it reinforces. `Button`, `Input`, `Tabs`, `ListItem`, `Badge` and `EmptyState` take the name in `icon`.',
    avoid: 'Not alone as a control: use `Button` with `iconOnly`. Never an emoji or a character in its place.',
    accessibility: [
      'Hidden from assistive technology, unless it has a `label`.',
      'Grows with the font size of the system, up to 1.6 times.',
      'Arrows and chevrons to the side are mirrored in a right-to-left language.',
      'Needs `icons` in `ThemeProvider`. Without it, only the few icons of the components have a text mark; the others are blank, with an error in the console.',
    ],
    example: '<Icon name="calendar" size="sm" tone="muted" />',
    web: 'icon',
  },
  {
    name: 'Button',
    file: 'Button.tsx',
    summary: 'Action, in five weights and three sizes, with loading and disabled states.',
    use: 'Something the person does: save, send, delete.',
    avoid: 'No more than one `primary` per area. Not for choosing a view (`Tabs`).',
    accessibility: [
      'Touch target of at least 44 dp in every size.',
      '`label` is always the accessible name, with `iconOnly` too.',
      'The drawing gives in a little under the finger, the touch area does not, and nothing moves with reduced motion.',
      '`loading` sets busy and disabled; the label stays, so the width does not jump.',
    ],
    example: '<Button label="Save" icon="check" variant="primary" loading={saving} onPress={save} />',
    web: 'btn',
  },
  {
    name: 'Input',
    file: 'Field.tsx',
    summary: 'Text field with its label, hint and error.',
    use: 'Free text, numbers, e-mail, password, search. Takes every prop of the native `TextInput`, plus `icon`, `prefix`, `suffix`, `clearable` and `loading`.',
    avoid: 'A placeholder does not replace `label` or `hint`. Dates go in `DateField`.',
    accessibility: [
      'Web: `aria-invalid`, `aria-required` and `aria-describedby`.',
      'Native has no invalid state: the name becomes "E-mail, invalid: <error>" and the hint is the accessibility hint.',
      'The error is announced when it appears.',
      '`prefix` and `suffix` are said with the label. The clear and the show password buttons have names of their own.',
      'Set `autoComplete`, `textContentType` and `keyboardType` so the system can help.',
    ],
    example: '<Input label="E-mail" value={email} onChangeText={setEmail} error={errors.email} keyboardType="email-address" />',
    web: 'input',
  },
  {
    name: 'Field',
    file: 'Field.tsx',
    summary: 'Label, hint and error around a control of your own.',
    use: 'A control this package does not have (a colour picker, a slider).',
    avoid: 'Do not wrap `Input` or `DateField`: they already have it.',
    accessibility: ['Spread `a11y` on the component that takes the focus: without it the control has no name.'],
    // The import shows that the control comes from react-native: this package has controls with the same names.
    example: `import { Pressable } from 'react-native';

<Field label="Colour">
  {({ a11y }) => (
    <Pressable
      {...a11y}
      role="button"
      aria-valuetext={colour.name}
      onPress={pickColour}
      style={{ minHeight: 44, backgroundColor: colour.value }}
    />
  )}
</Field>`,
    web: 'field',
  },
  {
    name: 'DateField',
    file: 'DateField.tsx',
    summary: 'Field for one day, with a calendar in a sheet and limits.',
    use: 'A day near today: delivery, due date, booking.',
    avoid: 'For a birth date, prefer an `Input` with a numeric keyboard: the calendar goes by months and years, not by decades.',
    accessibility: [
      'Each day is a button named with the full date and the weekday; blocked days are disabled and struck through.',
      'The month is announced when it changes. A press on it opens the months of the year.',
      'A value that is not a real day is shown as empty and does not break the calendar.',
    ],
    example: '<DateField label="Delivery" value={day} onChange={setDay} min="2026-12-22" disabledDays={[0, 6]} />',
    web: 'date-field',
  },
  {
    name: 'Card',
    file: 'Card.tsx',
    summary: 'Surface that groups one subject, with title, description and actions.',
    use: 'An item of a list, a block of a detail screen.',
    avoid: 'No card inside a card. With `onPress`, no other control inside.',
    accessibility: ['A pressable card is one button: `accessibilityLabel` is required and says what it opens.'],
    example: '<Card title="Basic plan" description="Up to 3 people" footer={<Button label="Choose" />} />',
    web: 'card',
  },
  {
    name: 'Badge',
    file: 'Badge.tsx',
    summary: 'Short status next to what it describes.',
    use: 'State of an item: paid, late, new.',
    avoid: 'Not a button and not a filter. No sentences.',
    accessibility: ['The text says the status. The colour and the dot only reinforce it.'],
    example: '<Badge label="Paid" tone="success" dot />',
    web: 'badge',
  },
  {
    name: 'Alert',
    file: 'Alert.tsx',
    summary: 'Message in the flow of the screen, with an optional action and close button.',
    use: 'Something that stays true while the person is on the screen: a failure to load, a limit reached.',
    avoid: 'The result of an action that already ended goes in a toast. An error of one field goes in `error`.',
    accessibility: [
      'Set `live="polite"` when it appears after an action, and `live="assertive"` for an error that stops the person.',
      'An icon for each tone carries the meaning without the colour.',
    ],
    example: '<Alert tone="danger" title="Could not load the invoices" action={{ label: "Try again", onPress: reload }} />',
    web: 'alert',
  },
  {
    name: 'Sheet',
    file: 'Sheet.tsx',
    summary: 'Content over the screen, from the bottom (`sheet`) or centred (`dialog`).',
    use: '`sheet` for the detail of an item, filters and short choices; `dialog` for a decision.',
    avoid: 'Never one inside another (the calendar of a `DateField` can be). A long form deserves its own screen.',
    accessibility: [
      'The screen reader goes to the title on opening; the rest of the app cannot be reached.',
      'Closes with the button, the area outside, the Android back button and the iOS escape gesture.',
      'Pass `returnFocusRef` with the ref of the button that opened it: it gets the focus after the exit.',
      '`initialFocusRef` gives the focus to a field instead of the title.',
      'With reduced motion it opens and closes at once.',
    ],
    example: '<Sheet open={open} onClose={close} title="Filters" footer={<Button label="Apply" variant="primary" />}>…</Sheet>',
    web: 'modal sheet',
  },
  {
    name: 'Tabs',
    file: 'Tabs.tsx',
    summary: 'Chooses one view among a few that share the same place.',
    use: '`underline` for the sections of a screen; `segmented` for two to four short options.',
    avoid: 'Not the main navigation of the app: that is the job of the router.',
    accessibility: [
      '`label` names the group; each tab says whether it is selected.',
      'The panel is named after the tab.',
      'The mark slides to the new tab, or jumps with reduced motion.',
    ],
    example: '<Tabs label="Period" items={periods} value={period} onChange={setPeriod} variant="segmented" />',
    web: 'tabs',
  },
  {
    name: 'ToastProvider',
    file: 'Toast.tsx',
    summary: 'Region of the short messages shown by `useToast().show()`.',
    use: 'The result of an action: saved, sent, removed (with undo).',
    avoid: 'Not for errors the person has to fix. It is drawn below an open `Sheet`: close the sheet first.',
    accessibility: [
      'Announced without taking the focus.',
      'Stays 5 seconds, or longer when Android asks for it. With an action, it stays until closed.',
      'The time stops while the person touches it, points at it or has the focus in it, and at least 1 second is left after that.',
      'At most three on screen: the oldest leaves first, one with an action only when all have one, and one being touched last.',
      'Goes above the keyboard.',
    ],
    example: 'const toast = useToast();\ntoast.show({ title: "Order sent", action: { label: "Undo", onPress: undo } });',
    web: 'toast',
  },
  {
    name: 'Loading',
    file: 'Loading.tsx',
    summary: 'Spinner with text, for a wait with no known shape.',
    use: 'First load of a screen, or `inline` for a part of it.',
    avoid: 'Inside a button, use `loading`. For content of known shape, use `Skeleton`.',
    accessibility: ['The text is visible and announced.'],
    example: '<Loading label="Loading invoices…" />',
    web: 'loading',
  },
  {
    name: 'Skeleton',
    file: 'Loading.tsx',
    summary: 'Place of content whose shape is known: a list, a card, a paragraph.',
    use: 'While the first data of a list or card arrives.',
    avoid: 'Not for waits under a third of a second, and not over content that is already there.',
    accessibility: [
      'Hidden from assistive technology. Give the region `aria-busy` and a name, or announce the wait with `Loading`.',
      'Does not pulse with reduced motion.',
    ],
    example: '<Skeleton lines={3} />',
    web: 'skeleton',
  },
  {
    name: 'CommandPalette',
    file: 'CommandPalette.tsx',
    summary: 'Search over the pages and actions of the app, in a sheet.',
    use: 'An app with more destinations than the navigation shows.',
    avoid: 'Not for searching data on the server, and not as the only way to an action.',
    accessibility: [
      'The search field takes the focus on opening. With a keyboard, the arrows choose and Enter runs; Enter with no choice runs the first result.',
      'The number of results is written and announced.',
      'The search ignores case and accents.',
    ],
    example: '<CommandPalette open={open} onClose={close} title="Go to" searchLabel="Search pages" items={items} onSelect={go} />',
    web: 'command',
  },
  {
    name: 'Screen',
    file: 'Screen.tsx',
    summary: 'Base of a screen: background, safe area, keyboard, scroll and width on a tablet.',
    use: 'The outside of every screen, with the main action in `footer` when it has to stay in sight.',
    avoid: 'Not inside another `Screen` or a `Sheet`. With a `FlatList`, set `scroll={false}`.',
    accessibility: ['The footer goes above the keyboard, and a press on a button works while the keyboard is open.'],
    example: '<Screen onRefresh={reload} refreshing={loading} footer={<Button label="New order" variant="primary" />}>…</Screen>',
    web: 'app-shell',
  },
  {
    name: 'ListItem',
    file: 'ListItem.tsx',
    summary: 'One row: icon or avatar, title, description, value and an arrow when it opens something.',
    use: 'Settings, people, files: many items of the same kind.',
    avoid: 'With `onPress`, no other control inside. An item with a picture and actions is a `Card`.',
    accessibility: [
      'A pressable row is one button named with the title, the description and the value.',
      'What `trailing` says goes in `accessibilityLabel`.',
    ],
    example: '<ListItem icon="bell" title="Notifications" value="On" onPress={open} />',
    web: 'list-item',
  },
  {
    name: 'Divider',
    file: 'Divider.tsx',
    summary: 'Line between two groups, with an optional short text in the middle.',
    use: 'Rows of a list, or two ways to do the same thing ("or").',
    avoid: 'Not where space already separates the groups.',
    accessibility: ['The line is hidden from assistive technology; the text is read.'],
    example: '<Divider label="or" />',
    web: 'divider',
  },
  {
    name: 'Avatar',
    file: 'Avatar.tsx',
    summary: 'Picture of a person or of a company, or the initials of the name.',
    use: 'Who sent, who is responsible, the account of the person.',
    avoid: 'Not for a product or a file: use a picture or an `Icon`.',
    accessibility: [
      'It is an image named with the person. With the name written next to it, set `decorative`.',
      'A picture that does not load gives place to the initials.',
    ],
    example: '<Avatar name="Ana Lima" source={{ uri: photo }} />',
    web: 'avatar',
  },
  {
    name: 'Checkbox',
    file: 'Choice.tsx',
    summary: 'One thing to accept or to include, with its description and error.',
    use: 'Terms, items to include, several choices of a list. It is sent with the form.',
    avoid: 'A setting that takes effect at once is a `Switch`. One choice among several is a `Select` or `Tabs`.',
    accessibility: [
      'The whole row is the target. The state can be `mixed`.',
      'The error follows the rule of the fields: part of the name on native, `aria-invalid` on the web.',
    ],
    example: '<Checkbox label="Include a card" checked={card} onChange={setCard} />',
    web: 'checkbox',
  },
  {
    name: 'Switch',
    file: 'Choice.tsx',
    summary: 'One setting that takes effect at once, with the whole row as the target.',
    use: 'On or off, with no button to save.',
    avoid: 'Inside a form with a submit button, use `Checkbox`.',
    accessibility: ['One element with the switch role, the label, the description and the state.', 'The thumb jumps with reduced motion.'],
    example: '<Switch label="Order updates" value={on} onChange={setOn} />',
    web: 'switch',
  },
  {
    name: 'Select',
    file: 'Select.tsx',
    summary: 'Field for one choice among several, in a sheet, with an optional search.',
    use: 'Five options or more, or options with a description. From about ten up, pass `searchLabel`.',
    avoid: 'Two to four short options are visible at once in `Tabs` with `variant="segmented"`.',
    accessibility: [
      'The control says its label, its value and its error. The options are radio buttons that say which one is chosen.',
      'The focus goes back to the control after the choice.',
    ],
    example: '<Select label="Time" options={times} value={time} onChange={setTime} />',
    web: 'select',
  },
  {
    name: 'Stepper',
    file: 'Stepper.tsx',
    summary: 'Field for a small number, changed one step at a time, with limits.',
    use: 'Quantity, people, nights.',
    avoid: 'For a number that may be large, use `Input` with a numeric keyboard.',
    accessibility: [
      'Native: one adjustable control. A swipe up or down changes the number, which is spoken.',
      'Web: a group with two named buttons, and the number is announced.',
    ],
    example: '<Stepper label="Quantity" value={quantity} onChange={setQuantity} min={1} max={50} />',
    web: 'stepper',
  },
  {
    name: 'ProgressBar',
    file: 'ProgressBar.tsx',
    summary: 'Advance of something with a known length, with the label and the value.',
    use: 'An upload, the steps of a form, a limit of the plan.',
    avoid: 'For a wait with no known length, use `Loading`.',
    accessibility: ['One element with the progress role, the label and the value. The changes are not announced: say the end in a toast.'],
    example: '<ProgressBar label="Uploading photo" value={sent} max={total} />',
    web: 'progress',
  },
  {
    name: 'EmptyState',
    file: 'EmptyState.tsx',
    summary: 'What a list or a screen shows when it is empty or did not load, with the way out.',
    use: 'First use, a search or a filter with no result, and a load that failed (`tone="danger"`).',
    avoid: 'A failure next to content that is still there goes in an `Alert`.',
    accessibility: ['The title is a heading. With `tone="danger"` it is announced at once.'],
    example: '<EmptyState icon="package" title="No orders yet" action={{ label: "Order", onPress: order }} />',
    web: 'empty',
  },
];
