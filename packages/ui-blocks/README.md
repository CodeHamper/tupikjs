# @tupik/ui-blocks

Ready-made pages and sections for [Tupik UI](https://tupik.org/ui/), in plain HTML. There are eight complete templates, in English and Portuguese, and 50 blocks (heroes, pricing, footers, sign-in and verification screens, account menus, inboxes, boards, file browsers, dashboard widgets and more) that you copy into your own page.

Everything here uses only classes from `@tupik/ui`, `@tupik/ui-motion`, `@tupik/ui-charts` and this package's own patterns: marketing (`src/blocks.css`: hero, pricing, footer and friends) and app pieces (`src/app.css`: kanban board, chat, notification list, activity feed, inbox list, hold to confirm, undo timer), both generated into `dist/blocks.css`. Load `blocks.css` after `ui.css`. Colors come from design tokens, so each page follows the light and dark themes with no changes.

## Contents

| Folder | What is inside |
| --- | --- |
| `templates/` | Eight full pages in English: `landing.html`, `dashboard.html`, `login.html`, `verify.html`, `settings.html`, `account.html`, `inbox.html`, `blog-post.html`. |
| `templates/pt-BR/` | The same eight pages in Portuguese, with the same file names. |
| `blocks/<category>/` | One HTML file per block, a section with no `<html>` shell. |
| `blocks/index.json` | The list of blocks: `{ id, category, title: { en, pt }, description: { en, pt }, file, height }`. `height` is the suggested preview height in pixels. |

## Blocks

| Category | Blocks |
| --- | --- |
| `heroes` | `hero-split`, `hero-center`, `hero-product` |
| `features`, `bento`, `logos`, `stats` | `features-icons`, `features-cards`, `features-list`, `bento-grid`, `logo-cloud`, `stats-band` |
| `pricing`, `testimonials`, `faq`, `cta` | `pricing-tiers`, `pricing-single`, `testimonials-grid`, `testimonials-carousel`, `testimonial-featured`, `faq-accordion`, `cta-band`, `cta-split` |
| `navbars`, `footers` | `navbar-links`, `navbar-search`, `footer-columns`, `footer-simple` |
| `auth` | `auth-split`, `auth-card` (sign up), `auth-verify-code`, `auth-forgot-password`, `auth-check-email`, `auth-two-factor` |
| `account` | `account-menu`, `account-sessions`, `org-switcher` |
| `dashboard`, `settings` | `dashboard-stats`, `dashboard-chart`, `dashboard-table`, `dashboard-activity`, `settings-profile`, `settings-notifications`, `settings-danger` |
| `activity` | `activity-feed`, `chat-thread`, `notification-center` |
| `data` | `kanban-board`, `table-filters`, `file-browser` |
| `interactions` | `hold-to-confirm`, `undo-toast`, `file-upload` |
| `states` | `empty-state`, `empty-search`, `refreshing`, `not-found` |

The verification, sign-up and account blocks use the form fields of `@tupik/ui` (`.otp`, `.password`, `.chip`, `.dropzone`); `ui.js` draws the code slots and the password toggle. Blocks that need app logic say so in a comment at the top: `hold-to-confirm` runs its action on `animationend` and sets `data-holding` while Enter is held (`:active` only covers mouse, touch and Space), `undo-toast` restores the item when Undo is pressed, and `file-upload` fills the list with each upload's progress.

## Use a template

Templates load the stylesheets and scripts from `/ui/assets/`:

```html
<link rel="stylesheet" href="/ui/assets/ui.css">
<link rel="stylesheet" href="/ui/assets/blocks.css">
<script src="/ui/assets/ui.js" defer></script>
```

The landing template also loads `motion.css` and `motion.js` (`@tupik/ui-motion`), and the dashboard loads `charts.css` and `charts.js` (`@tupik/ui-charts`). Copy those lines too when you use those templates.

On tupik.org (and on any copy served from `/ui/templates/`) those paths work as they are. In your own project, change them to one of:

- the CDN: `https://tupik.org/ui/assets/ui.css`, `https://tupik.org/ui/assets/blocks.css`, `https://tupik.org/ui/assets/ui.js`, and for those templates `https://tupik.org/ui/assets/motion.css`, `https://tupik.org/ui/assets/motion.js`, `https://tupik.org/ui/assets/charts.css` and `https://tupik.org/ui/assets/charts.js`;
- the installed package: `node_modules/@tupik/ui/dist/ui.css`, `node_modules/@tupik/ui-blocks/dist/blocks.css` and `node_modules/@tupik/ui/dist/ui.js`, relative to the HTML file, with `node_modules/@tupik/ui-motion/dist/motion.css` and so on for the other packages.

Install the packages with:

```bash
pnpm add @tupik/ui @tupik/ui-blocks
```

Add `@tupik/ui-motion` and `@tupik/ui-charts` when you use the landing or dashboard template, or the `dashboard-chart` block. They are not dependencies of this package.

Then open a template in any browser, replace the text and the images, and keep the classes.

## Use a block

Open the file in `blocks/`, copy the markup into the `<main>` of your page, and make sure the Tupik UI stylesheet and this package's `blocks.css` are loaded before it. Blocks have no JavaScript of their own: menus, tabs, dialogs, the command palette, calendars, trees, code fields and password toggles come from `ui.js` of `@tupik/ui`. The `dashboard-chart` block draws a `<tk-chart>` from `@tupik/ui-charts`, so it needs that package loaded; its data sits in a JSON `<script>` inside the element, which is not executed. No block has an entrance effect: add `data-motion` from `@tupik/ui-motion` where you want one.

```html
<section class="section">
  <div class="container">
    <div class="section-header section-header-center">
      <span class="eyebrow">Pricing</span>
      <h2 class="headline">Pay for the size of your business</h2>
    </div>
  </div>
</section>
```

Block text is in English. Replace it before you publish.

## Check and test

```bash
pnpm --filter @tupik/ui-blocks build     # validates templates and blocks
pnpm --filter @tupik/ui-blocks test      # runs the same validation, plus checks of the validator
pnpm --filter @tupik/ui-blocks typecheck
```

The validation fails when:

- a class does not exist in `@tupik/ui` (`dist/classes.txt`), `@tupik/ui-motion`, `@tupik/ui-charts` or this package's patterns (`src/blocks.css`, `src/app.css`);
- an `id` repeats in the same file, or a `<label for>` points to no field;
- a color is written as hex, `rgb()`, `hsl()`, `oklch()` or a color name in a `style` or a color attribute;
- a file has an em dash or an en dash anywhere in its HTML, comments included;
- a page has a `<style>` element (the CSS lives in the package), an `aria-label` sits on a `div` or `span` without a `role`, or an `href="#…"` points to no `id`;
- `index.json` and the files disagree (missing file, file outside `blocks/index.json`, wrong category folder, missing title or description);
- a template has no version in the other language.

## License

MIT
