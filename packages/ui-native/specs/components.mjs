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
    name: 'Button',
    file: 'Button.tsx',
    summary: 'Action, in five weights and three sizes, with loading and disabled states.',
    use: 'Something the person does: save, send, delete.',
    avoid: 'No more than one `primary` per area. Not for choosing a view (`Tabs`).',
    accessibility: [
      'Touch target of at least 44 dp in every size.',
      '`label` is always the accessible name, with `iconOnly` too.',
      '`loading` sets busy and disabled; the label stays, so the width does not jump.',
    ],
    example: '<Button label="Save" variant="primary" loading={saving} onPress={save} />',
    web: 'btn',
  },
  {
    name: 'Input',
    file: 'Field.tsx',
    summary: 'Text field with its label, hint and error.',
    use: 'Free text, numbers, e-mail, password, search. Takes every prop of the native `TextInput`.',
    avoid: 'A placeholder does not replace `label` or `hint`. Dates go in `DateField`.',
    accessibility: [
      'Web: `aria-invalid`, `aria-required` and `aria-describedby`.',
      'Native has no invalid state: the name becomes "E-mail, invalid: <error>" and the hint is the accessibility hint.',
      'The error is announced when it appears.',
      'Set `autoComplete`, `textContentType` and `keyboardType` so the system can help.',
    ],
    example: '<Input label="E-mail" value={email} onChangeText={setEmail} error={errors.email} keyboardType="email-address" />',
    web: 'input',
  },
  {
    name: 'Field',
    file: 'Field.tsx',
    summary: 'Label, hint and error around a control of your own.',
    use: 'A control this package does not have (a native switch, a picker).',
    avoid: 'Do not wrap `Input` or `DateField`: they already have it.',
    accessibility: ['Spread `a11y` on the component that takes the focus: without it the control has no name.'],
    example: '<Field label="Receipts">{({ a11y }) => <Switch {...a11y} value={on} onValueChange={setOn} />}</Field>',
    web: 'field',
  },
  {
    name: 'DateField',
    file: 'DateField.tsx',
    summary: 'Field for one day, with a calendar in a sheet and limits.',
    use: 'A day near today: delivery, due date, booking.',
    avoid: 'For a birth date, prefer an `Input` with a numeric keyboard: the calendar moves one month at a time.',
    accessibility: [
      'Each day is a button named with the full date and the weekday; blocked days are disabled and struck through.',
      'The month is announced when it changes.',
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
      'A mark (i, ✓, !, ×) carries the meaning without the colour.',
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
      'Pass `returnFocusRef` with the ref of the button that opened it.',
      'With reduced motion there is no slide.',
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
    accessibility: ['`label` names the group; each tab says whether it is selected.', 'The panel is named after the tab.'],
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
      'The number of results is written and announced.',
      'The search ignores case and accents.',
    ],
    example: '<CommandPalette open={open} onClose={close} title="Go to" searchLabel="Search pages" items={items} onSelect={go} />',
    web: 'command',
  },
];
