/**
 * Copy buttons of the code blocks: one listener for the page. The buttons are in the HTML of `content/render.ts` and use
 * the `data-copy` attribute of Tupik UI, so a site that loads `@tupik/ui/js` can delete this file. This theme does not
 * load it: search and copy are the only behaviors here, and the readers download about 12 kB (gzip) less.
 */
export function enableCopyButtons(root: Document = document): void {
  const status = root.createElement('p');
  status.className = 'sr-only';
  status.setAttribute('role', 'status');
  root.body.append(status);
  root.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-copy]') : null;
    const code = button?.closest('.code-block')?.querySelector('code')?.textContent;
    if (!button || !code) return;
    void navigator.clipboard?.writeText(code).then(
      () => {
        button.textContent = 'Copied';
        button.dataset['copied'] = '';
        status.textContent = 'Code copied';
        setTimeout(() => {
          button.textContent = 'Copy';
          delete button.dataset['copied'];
          status.textContent = '';
        }, 2000);
      },
      () => {
        button.textContent = 'Not allowed';
      },
    );
  });
}
