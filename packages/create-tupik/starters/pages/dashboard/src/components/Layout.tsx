import type { ComponentChildren } from 'preact';
import { Footer } from './Footer.js';
import { Icon } from './Icon.js';
import { Navbar } from './Navbar.js';
import { Topbar } from './Topbar.js';

/** The signed-in app shell: sidebar, top bar, content, and the same navigation in a drawer on small screens. */
export function Layout({ current, children }: { readonly current: string; readonly children: ComponentChildren }) {
  return (
    <>
      <a class="skip-link" href="#content">
        Skip to content
      </a>
      <div class="app-shell db-app">
        <aside class="sidebar" aria-label="App navigation">
          <Navbar current={current} />
        </aside>
        <div class="app-main">
          <Topbar />
          <main class="app-content" id="content">
            {children}
            <Footer />
          </main>
        </div>
      </div>
      <dialog id="mobile-nav" class="modal drawer" aria-label="App navigation">
        <div class="stack p-4">
          <button class="btn btn-ghost btn-icon ml-auto" type="button" data-close="" aria-label="Close menu">
            <Icon name="x" />
          </button>
          <Navbar current={current} />
        </div>
      </dialog>
    </>
  );
}
