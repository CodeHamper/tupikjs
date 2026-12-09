import { SITE } from '../config.js';

/** Quiet footer under the page content: the copyright and a link to the component reference. */
export function Footer() {
  return (
    <footer class="cluster cluster-between mt-12 text-sm text-subtle">
      <span>
        © {new Date().getFullYear()} {SITE.name}
      </span>
      <a href="/components">Components</a>
    </footer>
  );
}
