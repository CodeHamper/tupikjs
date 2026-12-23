# @tupik/ui-motion

Optional motion for [Tupik UI](https://tupik.org/ui/). Entrances, stagger, scroll-driven effects, marquee, counters, text reveal, hover, pointer effects, animated icons, and page transitions, written as attributes and classes so people and AI agents can use them without writing animation code.

- Pure CSS (about 13 KB minified) plus one small script with no dependencies.
- Content is visible without JavaScript. Elements only hide before they reveal once `motion.js` has run (it sets `tk-motion` on `<html>`).
- Respects `prefers-reduced-motion`: movement turns off, and entrances become a plain fade.
- Works alongside `@tupik/ui`, and uses its `.is-visible` convention.

Documentation: https://tupik.org/ui/docs/motion/

## Install

```bash
npm install @tupik/ui @tupik/ui-motion
```

```js
import '@tupik/ui-motion/css';
import '@tupik/ui-motion/js';
```

Or from the CDN, after the core files:

```html
<link rel="stylesheet" href="https://tupik.org/ui/assets/ui.css" />
<link rel="stylesheet" href="https://tupik.org/ui/assets/motion.css" />
<script src="https://tupik.org/ui/assets/motion.js" defer></script>
```

Page transitions are opt-in, in a separate file:

```html
<link rel="stylesheet" href="https://tupik.org/ui/assets/view-transitions.css" />
```

Load the same file on every page of the site. Navigation in browsers without View Transitions support works as before.

## API

### Entrances

| Attribute or variable | Effect |
| --- | --- |
| `data-motion="fade"` | Opacity only. |
| `data-motion="fade-up"` | Rises from below (default distance `--motion-distance`). |
| `data-motion="fade-down"` | Drops from above. |
| `data-motion="slide-left"` | Enters from the left. |
| `data-motion="slide-right"` | Enters from the right. |
| `data-motion="scale"` | Grows from 92%. |
| `data-motion="blur"` | Fades in from a blur. |
| `data-motion-delay="200"` | Delay in milliseconds (or `--motion-delay: 200ms`). |
| `data-motion-duration="900"` | Duration in milliseconds (or `--motion-duration`). |
| `--motion-distance` | Distance for the directional entrances. Default `1.5rem`. |

### Stagger

| Attribute | Effect |
| --- | --- |
| `data-stagger="fade-up"` | Each direct child gets the entrance and a step delay. Children without `data-motion` receive the value. |
| `data-stagger-step="120"` | Step between children in milliseconds. Default `80`. |

### Text reveal

| Attribute | Effect |
| --- | --- |
| `data-motion-text` | Splits the text into `.motion-word` spans and reveals them one by one when the element enters the view. Inner markup (`<strong>`, `<a>`) is kept: only the text nodes are split. |
| `data-motion-text="blur"` | Same, and each word also comes into focus from a blur. Blur amount: `--motion-word-blur` (default `8px`). |
| `--motion-word-step` | Delay between words. Default `60ms`. |

### Scroll-driven (no script needed)

Uses `animation-timeline: view()`. Browsers without support show the content in its normal state.

| Class | Effect |
| --- | --- |
| `.motion-progress` | Reading progress bar fixed at the top of the page. Color: `--motion-progress-color`. |
| `.motion-scroll-reveal` | Fades and rises while the element enters the view. |
| `.motion-scroll-scale` | Scales up while the element enters the view. |
| `.motion-parallax` | Moves at a different speed than the scroll. `--motion-speed` (default `0.2`), range `--motion-parallax-range`. |
| `.motion-columns` | Parallax columns: each direct child is a column. Odd columns rise and even columns sink while the block crosses the view. Travel: `--motion-columns-range` (default `4rem`); per column multiplier: `--motion-column-speed` (default `1`). Without support the columns stay still. The columns move outside their box, so leave room above and below, or set `overflow: clip` on the container. |

### Micro-interactions

| Class or attribute | Effect |
| --- | --- |
| `.motion-marquee` > `.motion-marquee-track` | Infinite row (logo rail). The script duplicates the items as `aria-hidden` copies. Pauses on hover and when off screen. `data-reverse` changes direction. `--motion-marquee-duration` (default `30s`), `--motion-marquee-gap`. |
| `data-count-to="1200"` | Counts up when visible, formatted with `Intl.NumberFormat` for the element's `lang`. Also `data-count-decimals`, `data-count-prefix`, `data-count-suffix`, `data-count-duration` (default `1600`). |
| `.motion-typewriter` | Types the text and blinks a caret. CSS only. Set `--motion-chars` to the number of characters. |
| `.motion-float` | Gentle up and down loop. `--motion-float-duration`, `--motion-float-distance`. |
| `.motion-pulse` | Pulsing ring behind the element. `--motion-pulse-color`. |
| `.motion-lift` | Lifts with a shadow on hover (pointer devices only). |
| `.motion-tilt` | Tilts toward the pointer (pointer devices only, script needed). |

### Pointer effects

Only on devices with a mouse or pen (`(hover: hover) and (pointer: fine)`). The script registers one delegated `pointermove` listener for the whole page, and only when one of these elements exists. It writes CSS variables at most once per frame and sets `data-pointer` while the pointer is over the element. The drawing is CSS.

| Class or attribute | Effect |
| --- | --- |
| `.motion-spotlight` | A soft radial light that follows the pointer, under the content (uses `::before`). `--motion-spotlight-color` (default `--tk-primary`), `--motion-spotlight-size` (default `22rem`), `--motion-spotlight-strength` (default `14%`). |
| `.motion-glow` | The border lights up on the side nearest the pointer (uses `::after`). `--motion-glow-color`, `--motion-glow-width` (default `1.5px`), `--motion-glow-size` (default `12rem`). Combine with `.motion-spotlight` on the same card. |
| `.motion-focus` | Focus cards: on a group, hovering one direct child (or focusing something inside it with the keyboard) dims and blurs its siblings. CSS only, with `:has()`. `--motion-focus-opacity` (default `0.5`), `--motion-focus-blur` (default `2px`). |
| `.motion-magnetic` | Drifts toward the pointer and springs back on leave. Put it on a wrapper around the button (`<span class="motion-magnetic"><a class="btn">`) so the button keeps its own transitions. `data-magnetic-strength` from `0` to `1` (default `0.3`; values outside are clamped), with the drift capped at 16px. |

The pointer writes `--motion-x` and `--motion-y` (in pixels, from the top left corner of the element). `.motion-spotlight` and `.motion-glow` set `position: relative` and `isolation: isolate`, and take the element's `::before` and `::after`: do not combine them with other effects that use those pseudo-elements (`glow`, `border-beam`).

### State changes

| Class or attribute | Effect |
| --- | --- |
| `data-odometer="1234"` | Odometer: each digit is a wheel that rolls to its value when the element enters the view, from right to left. Change the attribute later and the wheels roll to the new value. Reads `data-count-prefix`, `data-count-suffix`, `data-count-decimals` and the `lang`, like `data-count-to`. Write the final value as the text, so it shows without the script. The wheels always use the digits 0 to 9, also in languages with their own digits. The real number stays readable by screen readers (`.motion-odometer-text`); the wheels are `aria-hidden`. `--motion-odometer-duration` (default `1200ms`), `--motion-odometer-step` (default `60ms`). |
| `.motion-indicator` | Sliding indicator: one mark that slides to the selected option. Add it to `.tabs` (underline), `.tabs.tabs-pills` (pill) or `.segmented` (pill). Follows `[aria-selected="true"]`, `[aria-pressed="true"]` or the checked radio, through clicks, keys, resizes and options added later. A radio checked from code fires no event: dispatch `change` on it (`input.dispatchEvent(new Event('change', { bubbles: true }))`) so the mark follows. The script writes `--motion-indicator-x`, `-y`, `-w`, `-h` and sets `data-indicator`. `--motion-indicator-duration` (default `380ms`). |

### Animated icons

For stroke icons from `@tupik/ui-icons`. Put the class on the `<svg class="icon">`. The animation plays once when the icon itself, or an interactive parent (`a`, `button`, `label`, `summary`, `[role="button"]` or any element with `.motion-icon-host`), is hovered or focused with the keyboard.

| Class | Effect |
| --- | --- |
| `.motion-icon-ring` | Swings like a bell. |
| `.motion-icon-spin` | One full turn (refresh, settings). |
| `.motion-icon-bounce` | Hops up twice. |
| `.motion-icon-nudge` | Nudges forward (arrows). |
| `.motion-icon-draw` | Draws the stroke from start to end. |
| `.motion-icon-host` | Marks a non interactive parent (a card, a list row) as the trigger. |

`.motion-icon-draw` is exact when the shapes are inline in the page: the script sets `pathLength="1"` on each shape. With the sprite (`<use href="icons.svg#i-name">`) the shapes live in another document, out of reach of the page's CSS and script. The draw still works through inherited `stroke-dasharray`, with an approximate length (`--motion-icon-dash`, default `48`), so short and long strokes finish at different moments. Prefer inline SVG for this one.

### Page transitions (opt-in)

| Class or variable | Effect |
| --- | --- |
| `@view-transition { navigation: auto; }` | Set in `view-transitions.css`. Cross-fade between pages of the same site. |
| `.motion-vt` with `--motion-vt: name` | Gives an element a shared name, so it moves between pages. Each name appears once per page. |
| `--motion-vt-duration` | Duration of the page transition. Default `360ms`. |

### Script

`motion.js` runs `init()` on load and can be called again for content added later:

```js
const handle = window.TupikMotion.init(document.querySelector('#new-section'));
handle.destroy(); // disconnects the observers, cancels pending counter frames (they show their final value), removes marquee copies and clears the listeners
```

`destroy()` leaves the content readable: entrances that never came into view are shown at once, word-split text goes back to plain text, and the elements are released, so a later `init()` on the same root sets them up again. The handle of the automatic `init()` is `TupikMotion.auto` (`null` until it runs), so a single page app can call `TupikMotion.auto.destroy()` on a route change.

`TupikMotion` also exposes `formatCount(value, locale, decimals, latin)` (`latin: true` forces the digits 0 to 9), `countAt`, `readNonNegative` (also as `readMs`), `splitWords`, `prepareStagger`, `magnetOffset`, and `odometerCells`, plus `use(plugin)`: the pointer and state effects are plugins that `init()` runs with its context (root, reduced motion, fine pointer, frame scheduler, viewport watcher).

## Layers

The CSS sits in `@layer tk.motion`, declared after `tk.components` and before `tk.utilities`. Utilities still win over motion when they set the same property. The file declares the full layer order, so it can load before or after `ui.css`.

## Accessibility

- With `prefers-reduced-motion: reduce`, movement, scale, blur, parallax, parallax columns, marquee, typewriter, floating, and pulse turn off. Pointer effects (spotlight, glow, focus cards, magnetic) and animated icons do nothing, the odometer shows its value without rolling, and the sliding indicator is not set up (the component's own selected style stays). Entrances become a plain fade, and the page transition keeps a cross-fade without moving elements.
- The reading progress bar stays, because it shows position rather than decorating the page.
- Marquee copies are `aria-hidden` and have their `id` removed. Under reduced motion they are hidden, and the row scrolls by hand.
- Counters show their final value from the HTML. The script only animates them when motion is allowed.
- Text reveal wraps each word in a span. Most screen readers read the sentence as usual, but some (VoiceOver in Safari) may announce it one word at a time. Keep it for short headlines.
- Movement is never the only signal: labels, colors, and text carry the meaning.
- The core reduced-motion rule in `@tupik/ui` also shortens transitions to almost zero, so entrances may appear without a visible fade in those browsers.

## Development

```bash
pnpm --filter @tupik/ui-motion build
pnpm --filter @tupik/ui-motion test
pnpm --filter @tupik/ui-motion typecheck
```

The CSS source is in `src/css/` (one file per topic). `src/view-transitions.css` is separate because `@view-transition` cannot sit inside a layer. The script is `src/motion.js` (core) followed by `src/motion-pointer.js`, `src/motion-state.js` and `src/motion-icons.js`, joined into `dist/motion.js` by the build. All are typed with `// @ts-check`.

## License

MIT
