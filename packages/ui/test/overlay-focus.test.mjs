// Focus of the modals and errors of a form, run on the minified bundle that people load.
import { describe, expect, it } from 'vitest';
import { buildScript, minifyScript } from '../scripts/build.mjs';
import { runPage } from './mini-dom.mjs';

const script = await minifyScript(await buildScript());

/** A page with an opener, another button and a modal with the close button first, as in the docs. */
const modalPage = (children, attrs = {}) =>
  runPage(script, (h) => [
    h('button', { id: 'opener', 'data-open': 'dlg' }, 'Open'),
    h('button', { id: 'other' }, 'Other'),
    h('dialog', { class: 'modal', id: 'dlg', ...attrs }, h('button', { class: 'close', id: 'x', 'data-close': '', 'aria-label': 'Fechar' }), ...children(h)),
  ]);
const focused = (page) => page.document.activeElement.id || page.document.activeElement.tagName;

describe('modal: first focus', () => {
  it('goes to [data-autofocus]', () => {
    const page = modalPage((h) => [h('input', { id: 'name' }), h('input', { id: 'email', 'data-autofocus': '' })]);
    page.$('[id="opener"]').click();
    expect(focused(page)).toBe('email');
  });

  it('without it, goes to the first control that is not a way to close', () => {
    const page = modalPage((h) => [
      h('button', { id: 'cancel', 'data-close': '' }),
      h('button', { id: 'named', 'aria-label': 'Close panel' }),
      h('input', { id: 'off', disabled: '' }),
      h('div', { hidden: '' }, h('input', { id: 'unseen' })),
      h('h2', { id: 'heading', tabindex: '-1' }),
      h('input', { id: 'name' }),
    ]);
    page.$('[id="opener"]').click();
    expect(focused(page)).toBe('name');
  });

  it('with nothing else to focus, goes to the dialog itself', () => {
    const page = modalPage((h) => [h('p', {}, 'Saved')]);
    page.$('[id="opener"]').click();
    expect(focused(page)).toBe('dlg');
    expect(page.$('[id="dlg"]').getAttribute('tabindex')).toBe('-1');
  });

  it('is the same when the app calls showModal(), and a later focus() of the app stays', () => {
    const page = modalPage((h) => [h('input', { id: 'name' }), h('input', { id: 'email' })]);
    page.$('[id="other"]').focus();
    page.$('[id="dlg"]').showModal();
    expect(focused(page)).toBe('name');
    page.$('[id="email"]').focus();
    expect(focused(page)).toBe('email');
    page.$('[id="dlg"]').close();
    expect(focused(page)).toBe('other');
  });

  const confirmPage = (attrs, danger = {}, extra = () => []) =>
    modalPage((h) => [
      ...extra(h),
      h('button', { id: 'delete', class: 'btn btn-danger', 'data-close': 'delete', ...danger }),
      h('button', { id: 'cancel', class: 'btn', 'data-close': 'cancel' }),
    ], attrs);

  it('never starts on the destructive button of a confirmation: Cancel comes first, before the close button', () => {
    const onDialog = confirmPage({ 'data-confirm': '' });
    onDialog.$('[id="opener"]').click();
    expect(focused(onDialog)).toBe('cancel');

    const onButton = confirmPage({}, { 'data-confirm': '' });
    onButton.$('[id="opener"]').click();
    expect(focused(onButton)).toBe('cancel');

    const form = modalPage((h) => [h('form', { 'data-danger': '' }, h('button', { id: 'delete' }))]);
    form.$('[id="opener"]').click();
    expect(focused(form)).toBe('x');
  });

  it('lets a confirmation start on a field marked with [data-autofocus]', () => {
    const page = confirmPage({ 'data-confirm': '' }, {}, (h) => [h('input', { id: 'typed', 'data-autofocus': '' })]);
    page.$('[id="opener"]').click();
    expect(focused(page)).toBe('typed');
  });
});

describe('modal: focus goes back', () => {
  const page = () => modalPage((h) => [h('input', { id: 'name' })]);

  it.each([
    ['data-close', (p) => p.$('[id="x"]').click()],
    ['Escape', (p) => p.key('Escape')],
    ['close()', (p) => p.$('[id="dlg"]').close()],
    ['the backdrop', (p) => {
      p.$('[id="dlg"]').rect = { left: 100, top: 100, width: 200, height: 200 };
      p.fire(p.$('[id="dlg"]'), 'pointerdown', { bubbles: true, clientX: 1, clientY: 1 });
      p.fire(p.$('[id="dlg"]'), 'click', { bubbles: true, clientX: 1, clientY: 1 });
    }],
  ])('to the opener, closed by %s, every time', (_name, close) => {
    const p = page();
    for (let i = 0; i < 2; i++) {
      p.$('[id="opener"]').click();
      expect(focused(p)).toBe('name');
      close(p);
      expect(p.$('[id="dlg"]').open).toBe(false);
      expect(focused(p)).toBe('opener');
    }
  });

  it('not to an opener that left the page', () => {
    const p = page();
    p.$('[id="opener"]').click();
    p.$('[id="opener"]').remove();
    p.$('[id="dlg"]').close();
    expect(p.document.activeElement).toBe(p.document.body);
  });

  it('not when the app already moved it, or opened another modal', () => {
    const p = page();
    p.$('[id="opener"]').click();
    p.$('[id="other"]').focus();
    p.$('[id="dlg"]').close();
    expect(focused(p)).toBe('other');

    const two = runPage(script, (h) => [
      h('button', { id: 'opener', 'data-open': 'one' }),
      h('dialog', { class: 'modal', id: 'one' }, h('button', { id: 'next', 'data-open': 'two', 'data-close': '' })),
      h('dialog', { class: 'modal', id: 'two' }, h('input', { id: 'field' })),
    ]);
    two.$('[id="opener"]').click();
    two.$('[id="next"]').click();
    expect(two.$('[id="one"]').open).toBe(false);
    expect(focused(two)).toBe('field');
    // The button that opened the second one closed with the first: focus goes back to where the first came from.
    two.$('[id="two"]').close();
    expect(focused(two)).toBe('opener');
  });

  it('to the button of the menu when the opener was an item of it', () => {
    const p = runPage(script, (h) => [
      h('div', { 'data-menu': '' }, h('button', { id: 'more', 'data-menu-button': '' }), h('div', { role: 'menu' }, h('button', { id: 'item', role: 'menuitem', 'data-open': 'dlg' }))),
      h('dialog', { class: 'modal', id: 'dlg' }, h('input', { id: 'name' })),
    ]);
    p.$('[id="more"]').click();
    p.$('[id="item"]').click();
    p.$('[id="name"]').focus();
    p.$('[id="dlg"]').close();
    expect(focused(p)).toBe('more');
  });
});

describe('modal: name, description and Escape', () => {
  const titled = (attrs) => modalPage((h) => [h('h2', { class: 'modal-title' }, 'Invite'), h('p', { class: 'modal-description', id: 'about' }, 'By email')], attrs);

  it('links the title and the description, creating the id that is missing', () => {
    const p = titled({});
    p.$('[id="opener"]').click();
    const title = p.$('.modal-title');
    expect(title.id).not.toBe('');
    expect(p.$('[id="dlg"]').getAttribute('aria-labelledby')).toBe(title.id);
    expect(p.$('[id="dlg"]').getAttribute('aria-describedby')).toBe('about');
  });

  it('keeps what the author wrote', () => {
    const p = titled({ 'aria-labelledby': 'mine', 'aria-describedby': 'also-mine' });
    p.$('[id="opener"]').click();
    expect(p.$('[id="dlg"]').getAttribute('aria-labelledby')).toBe('mine');
    expect(p.$('[id="dlg"]').getAttribute('aria-describedby')).toBe('also-mine');
    const named = titled({ 'aria-label': 'Invite a person' });
    named.$('[id="opener"]').click();
    expect(named.$('[id="dlg"]').hasAttribute('aria-labelledby')).toBe(false);
  });

  const withMenu = () =>
    runPage(script, (h) => [
      h('details', { class: 'dropdown', open: '' }, h('summary', {})),
      h('dialog', { class: 'modal', id: 'dlg' }, h('input', { id: 'name' }), h('div', { 'data-menu': '' }, h('button', { id: 'more', 'data-menu-button': '' }), h('div', { role: 'menu' }, h('button', { role: 'menuitem' })))),
    ]);

  it('Escape closes one layer: the menu inside first, then the modal, and nothing behind it', () => {
    const p = withMenu();
    p.$('[id="dlg"]').showModal();
    p.$('[id="more"]').click();
    expect(p.$('[id="more"]').getAttribute('aria-expanded')).toBe('true');
    p.key('Escape');
    expect(p.$('[id="more"]').getAttribute('aria-expanded')).toBe('false');
    expect(p.$('[id="dlg"]').open).toBe(true);
    p.key('Escape');
    expect(p.$('[id="dlg"]').open).toBe(false);
    expect(p.$('details').hasAttribute('open')).toBe(true);
  });

  it('closing resets the menus inside, for the next opening', () => {
    const p = withMenu();
    p.$('[id="dlg"]').showModal();
    p.$('[id="more"]').click();
    p.$('[id="dlg"]').close();
    expect(p.$('[id="more"]').getAttribute('aria-expanded')).toBe('false');
  });
});

describe('TupikUI.setErrors and clearErrors', () => {
  const formPage = (summary = false) => {
    const page = runPage(script, (h) =>
      h('form', {},
        ...(summary ? [h('div', { 'data-error-summary': '', hidden: '' }, h('p', {}, 'Check the form'))] : []),
        h('input', { id: 'name', name: 'name' }),
        h('input', { id: 'email', name: 'email', 'aria-describedby': 'hint' }),
        h('p', { id: 'hint' }, 'Work email'),
        h('p', { 'data-error-for': 'email' })));
    return { ...page, form: page.$('form'), ui: page.window.TupikUI };
  };

  it('marks each field, links its message and focuses the first one', () => {
    const p = formPage();
    p.ui.setErrors(p.form, { email: 'Use a work email', name: 'Write your name' });
    const slot = p.$('[data-error-for="email"]');
    expect(slot.textContent).toBe('Use a work email');
    expect(p.$('[id="email"]').getAttribute('aria-invalid')).toBe('true');
    expect(p.$('[id="email"]').getAttribute('aria-describedby')).toBe(`hint ${slot.id}`);
    const created = p.$('[data-field-error]');
    expect(p.form.children[p.form.children.indexOf(p.$('[id="name"]')) + 1]).toBe(created);
    expect(created.textContent).toBe('Write your name');
    expect(p.$('[id="name"]').getAttribute('aria-describedby')).toBe(created.id);
    expect(focused(p)).toBe('email');
  });

  it('clearErrors puts everything back', () => {
    const p = formPage(true);
    p.$('[id="name"]').setAttribute('aria-invalid', 'false');
    p.ui.setErrors(p.form, { email: 'Use a work email', name: 'Write your name' });
    p.ui.clearErrors(p.form);
    expect(p.$('[id="email"]').hasAttribute('aria-invalid')).toBe(false);
    expect(p.$('[id="email"]').getAttribute('aria-describedby')).toBe('hint');
    expect(p.$('[id="name"]').getAttribute('aria-invalid')).toBe('false');
    expect(p.$('[id="name"]').hasAttribute('aria-describedby')).toBe(false);
    expect(p.$('[data-error-for="email"]').textContent).toBe('');
    expect(p.$('[data-field-error]')).toBeNull();
    const summary = p.$('[data-error-summary]');
    expect([summary.hidden, summary.getAttribute('role'), summary.textContent]).toEqual([true, null, 'Check the form']);
    expect(() => p.ui.clearErrors(p.form)).not.toThrow();
  });

  it('a new call replaces the errors, and an empty one clears them', () => {
    const p = formPage();
    p.ui.setErrors(p.form, { email: 'A', name: 'B' });
    p.ui.setErrors(p.form, { name: 'C' });
    expect(p.$('[id="email"]').hasAttribute('aria-invalid')).toBe(false);
    expect(p.$$('[data-field-error]').map((el) => el.textContent)).toEqual(['C']);
    p.ui.setErrors(p.form, {});
    expect(p.$$('[aria-invalid]')).toEqual([]);
    expect(p.$$('[data-field-error]')).toEqual([]);
  });

  it('writes the summary as text, announces it and gives it the focus', () => {
    const p = formPage(true);
    p.ui.setErrors(p.form, { name: '<img src=x onerror=alert(1)>', unknown: 'The plan has ended' });
    const summary = p.$('[data-error-summary]');
    expect(p.document.activeElement).toBe(summary);
    expect([summary.hidden, summary.getAttribute('role'), summary.getAttribute('tabindex')]).toEqual([false, 'alert', '-1']);
    expect(summary.querySelectorAll('li').map((li) => li.textContent)).toEqual(['<img src=x onerror=alert(1)>', 'The plan has ended']);
    expect(p.$('img')).toBeNull();
  });

  it.each([['with CSS.escape', true], ['without it', false]])('finds a field whose name needs escaping, %s', (_name, native) => {
    const name = '<script>"a\\b"</script>';
    const page = runPage(script, (h) => h('form', {}, h('input', { id: 'odd', name })));
    if (native) page.window.CSS = { escape: (text) => text.replace(/[^\w-]/g, (c) => `\\${c.charCodeAt(0).toString(16)} `) };
    page.window.TupikUI.setErrors(page.$('form'), { [name]: name });
    expect(focused(page)).toBe('odd');
    expect(page.$('[data-field-error]').textContent).toBe(name);
    expect(page.$('script')).toBeNull();
  });
});
