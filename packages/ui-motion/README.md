# @tupik/ui-motion

Optional motion for [Tupik UI](https://tupik.org/ui/). Entrances, stagger, scroll-driven effects, marquee, counters, text reveal, hover, and page transitions, written as attributes and classes so people and AI agents can use them without writing animation code.

- Pure CSS (about 9 KB unminified) plus one small script with no dependencies.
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
| `data-motion-text` | Splits the text into `.motion-word` spans and reveals them one by one. Plain text only: inner markup is replaced. |
| `--motion-word-step` | Delay between words. Default `60ms`. |

### Scroll-driven (no script needed)

Uses `animation-timeline: view()`. Browsers without support show the content in its normal state.

| Class | Effect |
| --- | --- |
| `.motion-progress` | Reading progress bar fixed at the top of the page. Color: `--motion-progress-color`. |
| `.motion-scroll-reveal` | Fades and rises while the element enters the view. |
| `.motion-scroll-scale` | Scales up while the element enters the view. |
| `.motion-parallax` | Moves at a different speed than the scroll. `--motion-speed` (default `0.2`), range `--motion-parallax-range`. |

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

`TupikMotion` also exposes `formatCount(value, locale, decimals)`, `countAt`, `readMs`, `splitWords`, and `prepareStagger`.

## Layers

The CSS sits in `@layer tk.motion`, declared after `tk.components` and before `tk.utilities`. Utilities still win over motion when they set the same property. The file declares the full layer order, so it can load before or after `ui.css`.

## Accessibility

- With `prefers-reduced-motion: reduce`, movement, scale, blur, parallax, marquee, typewriter, floating, and pulse turn off. Entrances become a plain fade, and the page transition keeps a cross-fade without moving elements.
- The reading progress bar stays, because it shows position rather than decorating the page.
- Marquee copies are `aria-hidden` and have their `id` removed. Under reduced motion they are hidden, and the row scrolls by hand.
- Counters show their final value from the HTML. The script only animates them when motion is allowed.
- Text reveal splits words into spans, so the text stays readable by screen readers as normal text.
- Movement is never the only signal: labels, colors, and text carry the meaning.
- The core reduced-motion rule in `@tupik/ui` also shortens transitions to almost zero, so entrances may appear without a visible fade in those browsers.

## Development

```bash
pnpm --filter @tupik/ui-motion build
pnpm --filter @tupik/ui-motion test
pnpm --filter @tupik/ui-motion typecheck
```

The CSS source is in `src/css/` (one file per topic). `src/view-transitions.css` is separate because `@view-transition` cannot sit inside a layer. `src/motion.js` is typed with `// @ts-check`.

## License

MIT
