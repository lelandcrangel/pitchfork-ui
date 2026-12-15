/**
 * pf-modal is tested in a real browser, all of it: `<dialog>.showModal()`, the
 * top layer, the native focus trap and the scroll lock are none of them things
 * the mock DOM has.
 *
 * Escape and overlay clicks go through `userEvent`, because light-dismiss and
 * the dialog's own Escape handling respond to trusted input only — measured.
 */
import { userEvent } from 'vitest/browser';
import { axNodesWithRole, clickAt } from '../../chromium.browser-helper';
import { afterEach, expect, test } from 'vitest';
import './pf-modal';
import '../pf-modal-header/pf-modal-header';
import '../pf-modal-body/pf-modal-body';
import '../pf-modal-footer/pf-modal-footer';

type Modal = HTMLElement & {
  open: boolean;
  dismissable: boolean;
  show(): Promise<void>;
  hide(): Promise<void>;
};

const FIXTURE = (attrs = '') => `
  <button type="button" id="outside">Outside</button>
  <pf-modal ${attrs}>
    <pf-modal-header><h2>Confirm</h2></pf-modal-header>
    <pf-modal-body>Are you sure?</pf-modal-body>
    <pf-modal-footer>
      <button type="button" id="cancel">Cancel</button>
      <button type="button" id="confirm">Confirm</button>
    </pf-modal-footer>
  </pf-modal>`;

const mount = async (html: string) => {
  document.body.innerHTML = html;
  await customElements.whenDefined('pf-modal');
  await customElements.whenDefined('pf-modal-header');
  await new Promise((resolve) => requestAnimationFrame(resolve));
  await new Promise((resolve) => requestAnimationFrame(resolve));
  return document.querySelector('pf-modal') as Modal;
};

const until = async (predicate: () => boolean, label = 'pf-modal') => {
  const deadline = Date.now() + 2000;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${label}`);
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
};

/** Opened, with the re-render that follows the open given time to land. */
const openAndSettle = async (el: Modal) => {
  await el.show();
  await until(() => dialog(el).open);
  for (let i = 0; i < 6; i += 1) await new Promise((resolve) => requestAnimationFrame(resolve));
};

const dialog = (el: Modal) => el.shadowRoot?.querySelector('dialog') as HTMLDialogElement;
const closeButton = (el: Modal) =>
  el.shadowRoot?.querySelector('[part="close"]') as HTMLButtonElement;

afterEach(() => {
  // A leaked scroll lock would silently break every later test.
  document.documentElement.style.overflow = '';
});

test('is closed to begin with, and its dialog is a real dialog', async () => {
  const el = await mount(FIXTURE());

  expect(dialog(el).tagName).toBe('DIALOG');
  expect(dialog(el).open).toBe(false);
});

test('show() opens it as a modal dialog', async () => {
  const el = await mount(FIXTURE());

  await el.show();
  await until(() => dialog(el).open);
  expect(el.open).toBe(true);
});

test('names itself from the label prop', async () => {
  const el = await mount(FIXTURE('label="Delete account"'));

  expect(dialog(el).getAttribute('aria-label')).toBe('Delete account');
});

/*
 * `aria-labelledby` is not available: the heading is in the light DOM and the
 * dialog is in the shadow root, and an IDREF does not cross that. An element
 * reference does, so the dialog is named by its header with no copy at all --
 * read from Chromium's tree, because the attribute is not where the name is.
 * This used to read `aria-label` and passed on a copy the first render wrote
 * before it could ask about reflection.
 */
test('is named by its header when it has no label', async () => {
  const el = await mount(FIXTURE());
  await openAndSettle(el);

  expect(dialog(el).hasAttribute('aria-label')).toBe(false);
  expect(await axNodesWithRole('dialog')).toEqual([
    { role: 'dialog', name: 'Confirm', description: '' },
  ]);
});

/* Measured: showModal() moves focus inside and will not give it up. */
test('traps focus natively — the page cannot take it back', async () => {
  const el = await mount(FIXTURE());
  await el.show();
  await until(() => dialog(el).open);

  const before = el.shadowRoot?.activeElement;
  expect(before).not.toBeNull();

  (document.getElementById('outside') as HTMLElement).focus();

  expect(document.activeElement).not.toBe(document.getElementById('outside'));
  expect(el.shadowRoot?.activeElement).toBe(before);
});

/*
 * showModal() does not lock page scroll — measured, a real wheel scrolled the
 * page behind an open modal — so the element does it, as React's does.
 */
test('locks page scroll while open and restores it on close', async () => {
  const el = await mount(FIXTURE());
  document.documentElement.style.overflow = 'auto';

  await el.show();
  await until(() => dialog(el).open);
  expect(document.documentElement.style.overflow).toBe('hidden');

  await el.hide();
  await until(() => !dialog(el).open);
  expect(document.documentElement.style.overflow).toBe('auto');
});

test('does not leave the page locked when removed while open', async () => {
  const el = await mount(FIXTURE());
  await el.show();
  await until(() => dialog(el).open);
  expect(document.documentElement.style.overflow).toBe('hidden');

  el.remove();
  await new Promise((resolve) => requestAnimationFrame(resolve));

  expect(document.documentElement.style.overflow).not.toBe('hidden');
});

test('the close button closes it', async () => {
  const el = await mount(FIXTURE());
  await el.show();
  await until(() => dialog(el).open);

  await userEvent.click(closeButton(el));
  await until(() => !el.open);
});

test('omits the close button on request', async () => {
  const el = await mount(FIXTURE('show-close-button="false"'));

  expect(closeButton(el)).toBeNull();
});

/* The dialog's own Escape handling, which fires `cancel` then `close`. */
test('a real Escape closes it', async () => {
  const el = await mount(FIXTURE());
  await el.show();
  await until(() => dialog(el).open);

  await userEvent.keyboard('{Escape}');
  await until(() => !el.open, 'the modal to close on Escape');
});

/* Blocking `cancel` is how a non-dismissable modal refuses Escape. */
test('a non-dismissable modal ignores Escape', async () => {
  const el = await mount(FIXTURE('dismissable="false"'));
  await el.show();
  await until(() => dialog(el).open);

  await userEvent.keyboard('{Escape}');
  await new Promise((resolve) => setTimeout(resolve, 150));

  expect(el.open).toBe(true);
  expect(dialog(el).open).toBe(true);
});

/*
 * The dialog element fills the viewport and centres an inner panel, so a click
 * that lands on the dialog rather than the panel is an overlay click.
 */
test('a click on the overlay closes it', async () => {
  const el = await mount(FIXTURE());
  await el.show();
  await until(() => dialog(el).open);

  // The very corner of the dialog box: outside the centred panel.
  const box = dialog(el).getBoundingClientRect();
  await clickAt(dialog(el), 2, 2);
  void box;
  await until(() => !el.open, 'the modal to close on an overlay click');
});

test('a click inside the panel does not close it', async () => {
  const el = await mount(FIXTURE());
  await el.show();
  await until(() => dialog(el).open);

  await userEvent.click(document.getElementById('cancel') as HTMLElement);
  await new Promise((resolve) => setTimeout(resolve, 150));

  expect(el.open).toBe(true);
});

test('a non-dismissable modal ignores an overlay click', async () => {
  const el = await mount(FIXTURE('dismissable="false"'));
  await el.show();
  await until(() => dialog(el).open);

  await clickAt(dialog(el), 2, 2);
  await new Promise((resolve) => setTimeout(resolve, 150));

  expect(el.open).toBe(true);
});

/* Every close path has to reach the consumer, not just the ones they drove. */
test('reports each state change once through pfOpenChange', async () => {
  const el = await mount(FIXTURE());
  const seen: boolean[] = [];
  el.addEventListener('pfOpenChange', (e) =>
    seen.push((e as CustomEvent<{ open: boolean }>).detail.open),
  );

  await el.show();
  await until(() => dialog(el).open);
  await userEvent.keyboard('{Escape}');
  await until(() => !el.open);

  expect(seen).toEqual([true, false]);
});

test('reflects open and size for the stylesheet', async () => {
  const el = await mount(FIXTURE('size="lg"'));
  expect(el.getAttribute('size')).toBe('lg');
  expect(el.hasAttribute('open')).toBe(false);

  await el.show();
  await until(() => el.hasAttribute('open'));
});

test('renders its three sections as separate elements', async () => {
  const el = await mount(FIXTURE());

  expect(el.querySelector('pf-modal-header')?.shadowRoot).not.toBeNull();
  expect(el.querySelector('pf-modal-body')?.shadowRoot).not.toBeNull();
  expect(el.querySelector('pf-modal-footer')?.shadowRoot).not.toBeNull();
});

/*
 * An alert dialog is named by its header and described by its body, so a
 * reader hears the question and what it means before the buttons. Read from
 * Chromium's tree: both are element references, which the locator cannot see.
 */
test('alert is an alertdialog, named by its header and described by its body', async () => {
  const el = await mount(FIXTURE('alert'));
  await el.show();
  await until(() => dialog(el).open);
  for (let i = 0; i < 6; i += 1) await new Promise((resolve) => requestAnimationFrame(resolve));

  expect(await axNodesWithRole('alertdialog')).toEqual([
    { role: 'alertdialog', name: 'Confirm', description: 'Are you sure?' },
  ]);
  expect(await axNodesWithRole('dialog')).toEqual([]);
});

/* A stray click should not answer the question. */
test('alert ignores an overlay click, and Escape still cancels', async () => {
  const el = await mount(FIXTURE('alert'));
  await el.show();
  await until(() => dialog(el).open);

  await clickAt(dialog(el), 2, 2);
  await new Promise((resolve) => setTimeout(resolve, 150));
  expect(el.open).toBe(true);

  await userEvent.keyboard('{Escape}');
  await until(() => !el.open, 'Escape to close it');
});

/*
 * The header's heading names the dialog and its description describes it.
 * Pointing at the whole header would put the description into the name too
 * -- measured -- so the modal reads the two apart.
 *
 * Every assertion here reads Chromium's own tree. An attribute's text is drawn
 * in the header's shadow root, which no reference from the dialog can reach
 * (measured: it reads back empty and the dialog is unnamed), so it is copied;
 * slotted content is in the light DOM, which a reference can reach.
 */
const HEADED = (modalAttrs: string, header: string) => `
  <pf-modal ${modalAttrs}>
    ${header}
    <pf-modal-body>Everything in it goes with it.</pf-modal-body>
    <pf-modal-footer><button type="button">Cancel</button></pf-modal-footer>
  </pf-modal>`;

const settleTree = async () => {
  for (let i = 0; i < 6; i += 1) await new Promise((resolve) => requestAnimationFrame(resolve));
};

test('a heading and a description given as attributes name and describe the dialog', async () => {
  const el = await mount(
    HEADED(
      '',
      '<pf-modal-header heading="Rename the project" description="Links to the old name stop working."></pf-modal-header>',
    ),
  );
  await openAndSettle(el);

  expect(await axNodesWithRole('dialog')).toEqual([
    {
      role: 'dialog',
      name: 'Rename the project',
      description: 'Links to the old name stop working.',
    },
  ]);
});

test('a slotted heading and description are referenced, and stay current', async () => {
  const el = await mount(
    HEADED(
      '',
      `<pf-modal-header>
        <span slot="heading" id="heading">Rename the <em>project</em></span>
        <span slot="description" id="description">Links stop working.</span>
      </pf-modal-header>`,
    ),
  );
  await openAndSettle(el);

  expect(await axNodesWithRole('dialog')).toEqual([
    { role: 'dialog', name: 'Rename the project', description: 'Links stop working.' },
  ]);

  // An edit inside slotted text fires no `slotchange`; a reference needs none.
  document.getElementById('heading')!.textContent = 'Rename the workspace';
  document.getElementById('description')!.textContent = 'Every link stops working.';
  await settleTree();

  expect(await axNodesWithRole('dialog')).toEqual([
    { role: 'dialog', name: 'Rename the workspace', description: 'Every link stops working.' },
  ]);
});

/*
 * A framework sets `heading` as a property, which makes no attribute change
 * the modal could see; the header announces it instead.
 */
test('a heading and a description set as properties later reach the dialog', async () => {
  const el = await mount(HEADED('', '<pf-modal-header heading="Before"></pf-modal-header>'));
  await openAndSettle(el);
  const header = el.querySelector('pf-modal-header') as HTMLElement & {
    heading: string;
    description: string;
  };

  header.heading = 'After';
  header.description = 'And a line below it.';
  await settleTree();

  expect(await axNodesWithRole('dialog')).toEqual([
    { role: 'dialog', name: 'After', description: 'And a line below it.' },
  ]);
});

/*
 * Chromium uses `aria-describedby` instead of `aria-description` when both are
 * present -- measured -- so an alert whose header description is an attribute
 * copies its body alongside it rather than losing one of the two.
 */
test('an alert dialog is described by the header description and its body together', async () => {
  const el = await mount(
    HEADED(
      'alert',
      '<pf-modal-header heading="Delete the workspace" description="This cannot be undone."></pf-modal-header>',
    ),
  );
  await openAndSettle(el);

  expect(await axNodesWithRole('alertdialog')).toEqual([
    {
      role: 'alertdialog',
      name: 'Delete the workspace',
      description: 'This cannot be undone. Everything in it goes with it.',
    },
  ]);
});

test('an alert dialog with a slotted description references it and the body', async () => {
  const el = await mount(
    HEADED(
      'alert',
      `<pf-modal-header heading="Delete the workspace">
        <span slot="description">This cannot be undone.</span>
      </pf-modal-header>`,
    ),
  );
  await openAndSettle(el);

  expect(await axNodesWithRole('alertdialog')).toEqual([
    {
      role: 'alertdialog',
      name: 'Delete the workspace',
      description: 'This cannot be undone. Everything in it goes with it.',
    },
  ]);
});

/* A label still wins, and the description is still the header's. */
test('a label names the dialog over the heading', async () => {
  const el = await mount(
    HEADED(
      'label="Rename"',
      '<pf-modal-header heading="Rename the project" description="Links stop working."></pf-modal-header>',
    ),
  );
  await openAndSettle(el);

  expect(await axNodesWithRole('dialog')).toEqual([
    { role: 'dialog', name: 'Rename', description: 'Links stop working.' },
  ]);
});

/*
 * A named slot can hold several children, and the header draws them all, so
 * the dialog has to be named and described by all of them, in order.
 */
test('a heading and a description split across several slotted children use all of them', async () => {
  const el = await mount(
    HEADED(
      '',
      `<pf-modal-header>
        <span slot="heading">Rename the</span>
        <span slot="heading">project</span>
        <span slot="description">Links stop working.</span>
        <span slot="description">Bookmarks too.</span>
      </pf-modal-header>`,
    ),
  );
  await openAndSettle(el);

  expect(await axNodesWithRole('dialog')).toEqual([
    {
      role: 'dialog',
      name: 'Rename the project',
      description: 'Links stop working. Bookmarks too.',
    },
  ]);
});

/*
 * Neither prop reflects, so the attribute a header was loaded with stays put
 * after a framework clears the property. The property is the answer once the
 * header has upgraded.
 */
test('clearing an attribute-given heading or description through its property clears it from the dialog', async () => {
  const el = await mount(
    HEADED(
      '',
      '<pf-modal-header heading="Rename the project" description="Old"></pf-modal-header>',
    ),
  );
  await openAndSettle(el);
  const header = el.querySelector('pf-modal-header') as HTMLElement & {
    heading?: string;
    description?: string;
  };

  header.description = undefined;
  await settleTree();

  expect(await axNodesWithRole('dialog')).toEqual([
    { role: 'dialog', name: 'Rename the project', description: '' },
  ]);
});

/*
 * An alert whose header description is an attribute copies its body's text,
 * and an edit inside the body fires no `slotchange` and no header event.
 */
test('an alert dialog follows an edit to its body while the description is copied', async () => {
  const el = await mount(
    HEADED(
      'alert',
      '<pf-modal-header heading="Delete the workspace" description="This cannot be undone."></pf-modal-header>',
    ),
  );
  await openAndSettle(el);

  el.querySelector('pf-modal-body')!.textContent = 'Its three projects go with it.';
  await settleTree();

  expect(await axNodesWithRole('alertdialog')).toEqual([
    {
      role: 'alertdialog',
      name: 'Delete the workspace',
      description: 'This cannot be undone. Its three projects go with it.',
    },
  ]);
});

test('removing an attribute-given header while open takes its copies off the dialog', async () => {
  const el = await mount(
    HEADED(
      '',
      '<pf-modal-header heading="Rename the project" description="Links stop working."></pf-modal-header>',
    ),
  );
  await openAndSettle(el);

  el.querySelector('pf-modal-header')!.remove();
  await settleTree();

  expect(await axNodesWithRole('dialog')).toEqual([{ role: 'dialog', name: '', description: '' }]);
  expect(dialog(el).hasAttribute('aria-label')).toBe(false);
  expect(dialog(el).hasAttribute('aria-description')).toBe(false);
});
