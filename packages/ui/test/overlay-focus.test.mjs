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
    // tabindex is not allowed on <dialog>, and the browser focuses it without one.
    expect(page.$('[id="dlg"]').hasAttribute('tabindex')).toBe(false);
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

  it.each([
    ['btn-primary', { class: 'btn btn-primary' }],
    ['its own data-confirm', { class: 'btn', 'data-confirm': '' }],
  ])('skips a destructive data-close button marked by %s', (_name, danger) => {
    const page = confirmPage({ 'data-confirm': '' }, danger);
    page.$('[id="opener"]').click();
    expect(focused(page)).toBe('cancel');
  });

  it('starts on the checked radio of a group, and on the first one when none is checked', () => {
    const radios = (checked) => {
      const page = modalPage((h) => ['a', 'b', 'c'].map((id) => h('input', { id, type: 'radio', name: 'plan' })));
      if (checked) page.$(`[id="${checked}"]`).checked = true;
      page.$('[id="opener"]').click();
      return focused(page);
    };
    expect(radios('b')).toBe('b');
    expect(radios(null)).toBe('a');
    // A checked one that is disabled cannot take the focus: the group is entered by the first one that can.
    const off = modalPage((h) => [h('input', { id: 'a', type: 'radio', name: 'plan' }), h('input', { id: 'b', type: 'radio', name: 'plan', disabled: '' })]);
    off.$('[id="b"]').checked = true;
    off.$('[id="opener"]').click();
    expect(focused(off)).toBe('a');
    // A checked control of another group does not count.
    const other = modalPage((h) => [h('input', { id: 'a', type: 'radio', name: 'plan' }), h('input', { id: 'z', type: 'checkbox', name: 'terms' })]);
    other.$('[id="z"]').checked = true;
    other.$('[id="opener"]').click();
    expect(focused(other)).toBe('a');
  });

  /** A modal the app opened, with the focus already on its second field, before the script loaded. */
  const openBefore = (focus, attrs = {}) =>
    runPage(script, (h) => [
      h('button', { id: 'other' }),
      h('dialog', { class: 'modal', id: 'dlg', ...attrs }, h('h2', { class: 'modal-title' }, 'Invite'), h('input', { id: 'name' }), h('input', { id: 'email' }), h('button', { id: 'cancel', 'data-close': '' })),
    ], {
      before: (document) => {
        document.getElementById('dlg').showModal();
        if (focus) document.getElementById(focus).focus();
        else document.activeElement = document.body;
      },
    });

  it.each([['with the focus in a field', 'name'], ['with the focus nowhere', null]])('a modal open before the script loads keeps the focus where the person puts it, %s', (_name, start) => {
    for (const attrs of [{}, { 'data-confirm': '' }]) {
      const page = openBefore(start, attrs);
      expect(focused(page)).toBe(start ?? 'BODY');
      page.$('[id="email"]').focus();
      expect(focused(page)).toBe('email');
      expect(page.$('[id="dlg"]').getAttribute('aria-labelledby')).toBe(page.$('.modal-title').id);
    }
  });

  it('a modal open before the script loads gets the first focus the next time it opens', () => {
    const page = openBefore('email', { 'data-confirm': '' });
    page.$('[id="dlg"]').close();
    page.$('[id="dlg"]').showModal();
    expect(focused(page)).toBe('cancel');
  });

  it('every showModal() places the focus again, also with nothing focused before', () => {
    const page = modalPage((h) => [h('input', { id: 'name' })]);
    for (let i = 0; i < 2; i++) {
      expect(focused(page)).toBe('BODY');
      page.$('[id="dlg"]').showModal();
      expect(focused(page)).toBe('name');
      page.$('[id="dlg"]').close();
    }
  });

  it('close() and showModal() in the same task: the focus is placed again before the late close event', () => {
    const page = modalPage((h) => [h('input', { id: 'name' }), h('input', { id: 'email' })]);
    const dialog = page.$('[id="dlg"]');
    // In the browser the close event comes in a later task, and close() gives the focus back by itself.
    const late = [];
    const { dispatchEvent } = dialog;
    dialog.dispatchEvent = (event) => (event.type === 'close' ? late.push(event) : dispatchEvent.call(dialog, event));
    page.$('[id="other"]').focus();
    dialog.showModal();
    page.$('[id="email"]').focus();
    dialog.close();
    page.$('[id="other"]').focus();
    dialog.showModal();
    expect(focused(page)).toBe('name');
    dispatchEvent.call(dialog, late[0]);
    expect(focused(page)).toBe('name');
    dialog.close();
    dispatchEvent.call(dialog, late[1]);
    expect(focused(page)).toBe('other');
  });

  it('coming back from a modal on top does not place the focus again', () => {
    const page = runPage(script, (h) => [
      h('dialog', { class: 'modal', id: 'one' }, h('input', { id: 'name' }), h('button', { id: 'next', 'data-open': 'two' })),
      h('dialog', { class: 'modal', id: 'two' }, h('input', { id: 'field' })),
    ]);
    page.$('[id="one"]').showModal();
    page.$('[id="next"]').click();
    expect(focused(page)).toBe('field');
    // The browser gives the focus back while the closed one still has it.
    page.$('[id="next"]').focus();
    expect(focused(page)).toBe('next');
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

  it('clearErrors puts back the elements that were in the message, not only their text', () => {
    const page = runPage(script, (h) => h('form', {}, h('input', { name: 'email' }), h('p', { 'data-error-for': 'email' }, h('b', {}, '!'), ' ', h('a', { href: '/h' }, 'help'))));
    const slot = page.$('p');
    const before = [...slot.childNodes];
    page.window.TupikUI.setErrors(page.$('form'), { email: 'A' });
    page.window.TupikUI.setErrors(page.$('form'), { email: 'B' });
    expect(slot.childNodes).toEqual(['B']);
    page.window.TupikUI.clearErrors(page.$('form'));
    expect(slot.childNodes.length).toBe(3);
    slot.childNodes.forEach((node, i) => expect(node).toBe(before[i]));
    expect(slot.children.every((el) => el.parentElement === slot)).toBe(true);
    // The id made for the link leaves too; one written by the author stays (see the hint above).
    expect(slot.hasAttribute('id')).toBe(false);
  });

  it('does not repeat an id already in aria-describedby', () => {
    const page = runPage(script, (h) => h('form', {}, h('input', { name: 'email', 'aria-describedby': 'hint email-error' }), h('p', { id: 'email-error', 'data-error-for': 'email' })));
    page.window.TupikUI.setErrors(page.$('form'), { email: 'A' });
    expect(page.$('input').getAttribute('aria-describedby')).toBe('hint email-error');
    page.window.TupikUI.clearErrors(page.$('form'));
    expect(page.$('input').getAttribute('aria-describedby')).toBe('hint email-error');
    expect(page.$('p').id).toBe('email-error');
  });

  it('skips a hidden input with the same name and finds a control outside linked by form="id"', () => {
    const page = runPage(script, (h) => [
      h('form', { id: 'f' }, h('input', { type: 'hidden', name: 'terms', id: 'h' }), h('input', { type: 'checkbox', name: 'terms', id: 'terms' })),
      h('input', { name: 'coupon', id: 'coupon', form: 'f' }),
      h('input', { name: 'coupon', id: 'stranger' }),
    ]);
    page.window.TupikUI.setErrors(page.$('form'), { terms: 'Accept the terms', coupon: 'Expired' });
    expect(page.$$('[aria-invalid]').map((el) => el.id)).toEqual(['terms', 'coupon']);
    expect(focused(page)).toBe('terms');
    page.window.TupikUI.clearErrors(page.$('form'));
    expect(page.$$('[aria-invalid], [data-field-error]')).toEqual([]);
  });

  it('a name with no field still fills its [data-error-for]', () => {
    const page = runPage(script, (h) => h('form', {}, h('p', { 'data-error-for': 'plan' })));
    page.window.TupikUI.setErrors(page.$('form'), { plan: 'The plan has ended' });
    expect(page.$('p').textContent).toBe('The plan has ended');
    page.window.TupikUI.clearErrors(page.$('form'));
    expect(page.$('p').textContent).toBe('');
  });

  it.each([
    ['an object', { name: ['Too short', 'Only letters'], email: 'A' }],
    ['a Map', new Map([['name', ['Too short', 'Only letters']], ['email', 'A']])],
    ['pairs', [['name', ['Too short', 'Only letters']], ['email', 'A']]],
  ])('takes %s, with one message or a list per field', (_name, errors) => {
    const p = formPage();
    p.ui.setErrors(p.form, errors);
    expect(p.$('[data-field-error]').textContent).toBe('Too short Only letters');
    expect(p.$('[data-error-for="email"]').textContent).toBe('A');
  });

  it('two pairs of the same name leave nothing behind', () => {
    const p = formPage();
    p.ui.setErrors(p.form, [['email', 'A'], ['email', 'B']]);
    p.ui.clearErrors(p.form);
    expect(p.$('[data-error-for="email"]').textContent).toBe('');
    expect(p.$('[id="email"]').getAttribute('aria-describedby')).toBe('hint');
    expect(p.$('[id="email"]').hasAttribute('aria-invalid')).toBe(false);
  });

  it.each([['undefined', undefined], ['null', null], ['no message in it', { name: undefined, email: null }], ['empty lists', { name: [], email: '' }]])('with %s, clears the errors and does not throw', (_name, errors) => {
    const p = formPage(true);
    p.ui.setErrors(p.form, { name: 'A' });
    p.ui.setErrors(p.form, errors);
    expect(p.$$('[aria-invalid], [data-field-error]')).toEqual([]);
    expect(p.$('[data-error-summary]').hidden).toBe(true);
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

  it('finds a field whose name has quotes, brackets and backslashes', () => {
    const name = '<script>"a\\b"</script>';
    const page = runPage(script, (h) => h('form', {}, h('input', { id: 'odd', name })));
    page.window.TupikUI.setErrors(page.$('form'), { [name]: name });
    expect(focused(page)).toBe('odd');
    expect(page.$('[data-field-error]').textContent).toBe(name);
    expect(page.$('script')).toBeNull();
  });
});
