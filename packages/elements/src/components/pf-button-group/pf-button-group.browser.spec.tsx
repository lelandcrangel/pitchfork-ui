/**
 * All of this element, because it is form-associated: Stencil's mock DOM has
 * no `setFormValue` or `setValidity`, so it cannot be mounted in the fast
 * project at all. The joined borders and the field's layout are CSS, asserted
 * against a real build in `scripts/smoke-consumer.mjs`.
 *
 * Every button being an ordinary tab stop is worth measuring here too: a
 * group of toggle buttons is not a roving-tabindex pattern, unlike the tab
 * strip or the toolbar next door.
 */
import { page, userEvent } from 'vitest/browser';
import { afterEach, expect, test } from 'vitest';
import { axNodesWithRole } from '../../chromium.browser-helper';
import './pf-button-group';
import '../pf-button-group-item/pf-button-group-item';
import '../pf-icon/pf-icon';

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

const FIXTURE = (attrs = '') => `
  <pf-button-group ${attrs}>
    <pf-button-group-item value="day">Day</pf-button-group-item>
    <pf-button-group-item value="week">Week</pf-button-group-item>
    <pf-button-group-item value="month">Month</pf-button-group-item>
  </pf-button-group>`;

const mount = async (html: string) => {
  document.body.innerHTML = html;
  await customElements.whenDefined('pf-button-group');
  await customElements.whenDefined('pf-button-group-item');
  await frame();
  await frame();
  return document.querySelector('pf-button-group') as Group;
};

type Group = HTMLElement & {
  value: string;
  name?: string;
  multiple: boolean;
  disabled: boolean;
  label?: string;
  description?: string;
  error?: string;
  required: boolean;
  refresh(): Promise<void>;
  checkValidity(): Promise<boolean>;
  getValidationMessage(): Promise<string>;
};

const until = async (predicate: () => boolean, label = 'pf-button-group') => {
  const deadline = Date.now() + 2000;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${label}`);
    await frame();
  }
};

const item = (el: HTMLElement, value: string) =>
  el.querySelector(`pf-button-group-item[value="${value}"]`) as HTMLElement;
const button = (host: Element) =>
  host.shadowRoot?.querySelector('[part="button"]') as HTMLButtonElement;
/* Direct children only, so a nested group's buttons are not counted here. */
const items = (root: HTMLElement) =>
  Array.from(root.querySelectorAll('pf-button-group-item')).filter(
    (node) => node.parentElement === root,
  );
const pressed = (root: HTMLElement) =>
  items(root)
    .filter((node) => button(node).getAttribute('aria-pressed') === 'true')
    .map((node) => node.getAttribute('value'));
const shadow = (el: HTMLElement, part: string) =>
  el.shadowRoot?.querySelector(`[part="${part}"]`) as HTMLElement | null;
const select = (el: HTMLElement, value: string) =>
  item(el, value).dispatchEvent(
    new CustomEvent('pfButtonGroupSelect', {
      detail: { value },
      bubbles: true,
      composed: true,
    }),
  );
const focusedValue = () => (document.activeElement as HTMLElement)?.getAttribute('value') ?? null;

afterEach(() => {
  document.body.innerHTML = '';
});

/*
 * Three buttons, three tab stops — and `activeElement` reports the item host,
 * because the button it holds is inside that item's shadow root.
 */
test('every enabled button is a tab stop', async () => {
  document.body.innerHTML = `<button id="before">before</button>${FIXTURE()}`;
  await customElements.whenDefined('pf-button-group-item');
  await frame();
  await frame();

  (document.getElementById('before') as HTMLButtonElement).focus();
  for (const value of ['day', 'week', 'month']) {
    await userEvent.keyboard('{Tab}');
    expect(focusedValue()).toBe(value);
  }
});

test('Enter and Space on a button choose it', async () => {
  const el = await mount(FIXTURE());

  button(item(el, 'week')).focus();
  await userEvent.keyboard('{Enter}');
  await until(() => el.value === 'week', 'Enter');

  button(item(el, 'month')).focus();
  await userEvent.keyboard(' ');
  await until(() => el.value === 'month', 'Space');
});

/* A disabled button is skipped by the browser, not by any code here. */
test('a disabled button is neither focusable nor clickable', async () => {
  const el = await mount(`
    <pf-button-group>
      <pf-button-group-item value="day">Day</pf-button-group-item>
      <pf-button-group-item value="week" disabled>Week</pf-button-group-item>
    </pf-button-group>`);

  button(item(el, 'day')).focus();
  await userEvent.keyboard('{Tab}');
  expect(focusedValue()).not.toBe('week');

  // Dispatched rather than clicked: Playwright refuses a disabled element, and
  // the point is that the element itself swallows it.
  button(item(el, 'week')).click();
  await frame();
  await frame();
  expect(el.value).toBe('');
});

test('counts a button appended after mount', async () => {
  const el = await mount(FIXTURE('value="year"'));
  expect(el.querySelectorAll('pf-button-group-item[selected]')).toHaveLength(0);

  const added = document.createElement('pf-button-group-item');
  added.setAttribute('value', 'year');
  added.textContent = 'Year';
  el.append(added);

  await until(() => added.hasAttribute('selected'), 'the added button being pressed');
});

/*
 * The group's disabled state and the button's own are separate props, so
 * enabling the group leaves a button the consumer disabled alone.
 */
test('enabling the group leaves a separately disabled button disabled', async () => {
  const el = await mount(`
    <pf-button-group disabled>
      <pf-button-group-item value="day">Day</pf-button-group-item>
      <pf-button-group-item value="week" disabled>Week</pf-button-group-item>
    </pf-button-group>`);
  await until(() => button(item(el, 'day')).disabled, 'the group disabling');

  el.removeAttribute('disabled');
  await until(() => !button(item(el, 'day')).disabled, 'the group enabling');
  expect(button(item(el, 'week')).disabled).toBe(true);
});

test('is a group of toggle buttons', async () => {
  const el = await mount(FIXTURE());

  /*
   * The role is on the outlined row in the shadow root, where the label and
   * the description are same-root references; on the host they resolved to
   * nothing.
   */
  expect(el.hasAttribute('role')).toBe(false);
  expect(shadow(el, 'group')?.getAttribute('role')).toBe('group');
  // `aria-pressed`, not `aria-checked`: these are toggle buttons, which is
  // also why each one is an ordinary tab stop.
  expect(items(el).every((node) => button(node).hasAttribute('aria-pressed'))).toBe(true);
});

test('presses the button named by value', async () => {
  const el = await mount(FIXTURE('value="week"'));
  await until(() => pressed(el).length === 1);
  expect(pressed(el)).toEqual(['week']);
});

test('moves the selection on a click, in single mode', async () => {
  const el = await mount(FIXTURE('value="day"'));
  const changes: Array<{ value: string; values: string[] }> = [];
  el.addEventListener('pfSelectionChange', (event) =>
    changes.push((event as CustomEvent<{ value: string; values: string[] }>).detail),
  );

  button(item(el, 'month')).click();
  await until(() => pressed(el).join() === 'month', 'month to be pressed');

  expect(changes).toEqual([{ value: 'month', values: ['month'] }]);
});

/* Core's toggle, the same call pf-multi-select makes. */
test('adds and removes in multiple mode, from one comma-separated string', async () => {
  const el = await mount(FIXTURE('multiple value="day,month"'));
  await until(() => pressed(el).join() === 'day,month', 'two pressed');

  button(item(el, 'week')).click();
  await until(() => pressed(el).join() === 'day,week,month', 'week added');

  button(item(el, 'day')).click();
  await until(() => pressed(el).join() === 'week,month', 'day removed');
  expect(el.value).toBe('month,week');
});

/*
 * The group's disabled state is kept apart from the item's own, so enabling
 * the group does not enable a button the consumer disabled by itself.
 */
test('disables every button without touching their own state', async () => {
  const el = await mount(`
    <pf-button-group disabled>
      <pf-button-group-item value="day">Day</pf-button-group-item>
      <pf-button-group-item value="week" disabled>Week</pf-button-group-item>
    </pf-button-group>`);
  await until(() => items(el).every((node) => button(node).disabled), 'every button disabled');

  expect(items(el).map((node) => node.hasAttribute('disabled'))).toEqual([false, true]);
  expect(items(el).every((node) => node.hasAttribute('group-disabled'))).toBe(true);
});

test('refuses a pick while the group is disabled, or the button is', async () => {
  const el = await mount(`
    <pf-button-group disabled>
      <pf-button-group-item value="day">Day</pf-button-group-item>
      <pf-button-group-item value="week" disabled>Week</pf-button-group-item>
    </pf-button-group>`);
  const changes: string[] = [];
  el.addEventListener('pfSelectionChange', () => changes.push('x'));

  select(el, 'day');
  await frame();
  expect(el.value).toBe('');

  el.disabled = false;
  select(el, 'week');
  await frame();
  expect(el.value).toBe('');
  expect(changes).toEqual([]);
});

test('renders an icon and a dot when asked', async () => {
  const el = await mount(`
    <pf-button-group>
      <pf-button-group-item value="a" icon="calendar">A</pf-button-group-item>
      <pf-button-group-item value="b" dot>B</pf-button-group-item>
      <pf-button-group-item value="c">C</pf-button-group-item>
    </pf-button-group>`);

  const part = (value: string, name: string) => shadow(item(el, value), name);
  expect(part('a', 'icon')?.getAttribute('aria-hidden')).toBe('true');
  expect(part('a', 'dot')).toBeNull();
  expect(part('b', 'dot')?.getAttribute('aria-hidden')).toBe('true');
  expect(part('c', 'icon')).toBeNull();
  expect(part('c', 'dot')).toBeNull();
});

test('re-reads the children on refresh()', async () => {
  const el = await mount(FIXTURE('value="day"'));
  await until(() => pressed(el).join() === 'day');

  (item(el, 'day') as HTMLElement & { value: string }).value = 'daily';
  await el.refresh();
  // Its value no longer matches the group's, so nothing is pressed.
  await until(() => pressed(el).length === 0, 'nothing pressed');
});

test('leaves a nested group its own buttons', async () => {
  const el = await mount(`
    <pf-button-group value="outer">
      <pf-button-group-item value="outer">Outer</pf-button-group-item>
      <div>
        <pf-button-group value="inner">
          <pf-button-group-item value="inner">Inner</pf-button-group-item>
        </pf-button-group>
      </div>
    </pf-button-group>`);
  const inner = el.querySelector('pf-button-group') as HTMLElement;
  await until(() => pressed(el).length === 1 && pressed(inner).length === 1);

  expect(pressed(el)).toEqual(['outer']);
  expect(pressed(inner)).toEqual(['inner']);
});

/* -- The field ----------------------------------------------------------- */

const FIELD = (attrs = '') => `
  <pf-button-group name="cycle" label="Billing cycle" ${attrs}>
    <pf-button-group-item value="monthly">Monthly</pf-button-group-item>
    <pf-button-group-item value="yearly">Yearly</pf-button-group-item>
  </pf-button-group>`;

/*
 * Chromium's own tree, not the attributes: an IDREF from the host into its
 * shadow root reads perfectly well as an attribute and resolves to nothing.
 */
test('the label names the group, and the description and error describe it', async () => {
  await mount(FIELD('description="Yearly saves two months." error="Pick a cycle."'));

  await expect
    .element(page.getByRole('group', { name: 'Billing cycle', exact: true }))
    .toBeInTheDocument();
  expect(await axNodesWithRole('group')).toEqual([
    {
      role: 'group',
      name: 'Billing cycle',
      description: 'Yearly saves two months. Pick a cycle.',
    },
  ]);
});

/*
 * `aria-required` is not allowed on a group, so "Required" is in the
 * description. The asterisk is aria-hidden, so it is not in the name.
 */
test('a required group says so in its description, not its name', async () => {
  const el = await mount(FIELD('required description="Billed on the first."'));

  expect(shadow(el, 'label')?.textContent).toBe('Billing cycle*');
  expect(await axNodesWithRole('group')).toEqual([
    { role: 'group', name: 'Billing cycle', description: 'Required Billed on the first.' },
  ]);
});

/* With no visible label, the host's aria-label is copied onto the group. */
test('an aria-label on the host names the group when there is no label', async () => {
  await mount(`
    <pf-button-group aria-label="View">
      <pf-button-group-item value="list">List</pf-button-group-item>
    </pf-button-group>`);

  expect(await axNodesWithRole('group')).toEqual([
    { role: 'group', name: 'View', description: '' },
  ]);
});

const groupNamed = async (name: string, description = '') => {
  const deadline = Date.now() + 3000;
  let nodes = await axNodesWithRole('group');
  while (JSON.stringify(nodes) !== JSON.stringify([{ role: 'group', name, description }])) {
    if (Date.now() > deadline) break;
    await frame();
    nodes = await axNodesWithRole('group');
  }
  expect(nodes).toEqual([{ role: 'group', name, description }]);
};

/*
 * The host used to be the group, so its own aria-label named it live. The
 * name is a copy now, and a copy has to follow the attribute: added, changed
 * and removed after load, and while the element was out of the document.
 */
test('the group follows an aria-label changed on the host after load', async () => {
  const el = await mount(FIXTURE());
  await groupNamed('');

  el.setAttribute('aria-label', 'View');
  await groupNamed('View');
  el.setAttribute('aria-label', 'Layout');
  await groupNamed('Layout');
  el.removeAttribute('aria-label');
  await groupNamed('');

  el.remove();
  el.setAttribute('aria-label', 'Range');
  document.body.append(el);
  await groupNamed('Range');
  el.setAttribute('aria-label', 'Period');
  await groupNamed('Period');
});

/*
 * A consumer's aria-labelledby and aria-describedby on the host point at their
 * own elements, which an IDREF from the shadow row could never reach. An
 * element reference can point out of a shadow root, so the row is given the
 * elements, and the external description joins the field's own.
 */
test('aria-labelledby and aria-describedby on the host reach the group', async () => {
  document.body.innerHTML = `
    <span id="plan-name">Plan</span>
    <span id="plan-note">Changes apply next month.</span>
    <pf-button-group aria-labelledby="plan-name" aria-describedby="plan-note"
      required description="Billed on the first.">
      <pf-button-group-item value="monthly">Monthly</pf-button-group-item>
    </pf-button-group>`;
  await customElements.whenDefined('pf-button-group');
  await frame();
  await frame();
  const el = document.querySelector('pf-button-group') as Group;

  await groupNamed('Plan', 'Required Billed on the first. Changes apply next month.');

  document.getElementById('plan-name')!.textContent = 'Billing plan';
  await groupNamed('Billing plan', 'Required Billed on the first. Changes apply next month.');

  el.removeAttribute('aria-describedby');
  await groupNamed('Billing plan', 'Required Billed on the first.');
  el.removeAttribute('aria-labelledby');
  await groupNamed('', 'Required Billed on the first.');
});

/* A visible label is the name, whatever the host points at. */
test('a label wins over aria-labelledby on the host', async () => {
  document.body.innerHTML = `
    <span id="other">Other</span>
    <pf-button-group label="Billing cycle" aria-labelledby="other">
      <pf-button-group-item value="monthly">Monthly</pf-button-group-item>
    </pf-button-group>`;
  await customElements.whenDefined('pf-button-group');
  await frame();
  await frame();

  await groupNamed('Billing cycle');
});

test('draws no label, description or error it was not given', async () => {
  const el = await mount(FIXTURE());

  for (const part of ['label', 'description', 'error']) expect(shadow(el, part)).toBeNull();
  expect(shadow(el, 'group')?.hasAttribute('aria-labelledby')).toBe(false);
  expect(shadow(el, 'group')?.hasAttribute('aria-describedby')).toBe(false);
});

test('an error marks the group, and goes again when cleared', async () => {
  const el = await mount(FIELD('error="Pick a cycle."'));
  expect(shadow(el, 'group')?.classList.contains('group--invalid')).toBe(true);
  expect(shadow(el, 'error')?.textContent).toBe('Pick a cycle.');

  el.error = undefined;
  await until(() => shadow(el, 'error') === null, 'the error to go');
  expect(shadow(el, 'group')?.classList.contains('group--invalid')).toBe(false);
});

/* -- The form ------------------------------------------------------------ */

const submitted = () => new FormData(document.querySelector('form')!);

test('submits the chosen value under its name, and nothing when none is chosen', async () => {
  const el = await mount(`<form>${FIELD()}</form>`);
  expect(submitted().has('cycle')).toBe(false);

  button(item(el, 'yearly')).click();
  await until(() => el.value === 'yearly');
  expect(submitted().getAll('cycle')).toEqual(['yearly']);
});

/* One entry per value, as a native `multiple` select submits. */
test('submits one entry per value in multiple mode', async () => {
  const el = await mount(`<form>${FIELD('multiple value="monthly,yearly"')}</form>`);
  expect(submitted().getAll('cycle')).toEqual(['monthly', 'yearly']);

  button(item(el, 'monthly')).click();
  await until(() => el.value === 'yearly');
  expect(submitted().getAll('cycle')).toEqual(['yearly']);
});

/*
 * A FormData carries its own keys and ignores the attribute, so a name given
 * after load reaches the submission only because `name` is watched. Set well
 * after load, so the assignment cannot land before componentWillLoad by luck.
 */
test('a name assigned after load reaches a multiple submission', async () => {
  await mount(`
    <form>
      <pf-button-group multiple value="a,b">
        <pf-button-group-item value="a">A</pf-button-group-item>
        <pf-button-group-item value="b">B</pf-button-group-item>
      </pf-button-group>
    </form>`);
  const el = document.querySelector('pf-button-group') as Group;
  await frame();
  expect(Array.from(submitted().keys())).toEqual([]);

  el.name = 'letters';
  await until(() => submitted().getAll('letters').length === 2, 'the renamed entries');
});

test('a reset restores the value it started with', async () => {
  const el = await mount(`<form>${FIELD('value="monthly"')}</form>`);

  button(item(el, 'yearly')).click();
  await until(() => el.value === 'yearly');

  document.querySelector('form')!.reset();
  await until(() => pressed(el).join() === 'monthly', 'monthly pressed again');
  expect(el.value).toBe('monthly');
  expect(submitted().get('cycle')).toBe('monthly');
});

/* error beats required, as src/form-validity.ts decides for every control. */
test('required fails with nothing chosen, and an error wins over it', async () => {
  const el = await mount(`<form>${FIELD('required')}</form>`);
  expect(await el.checkValidity()).toBe(false);
  expect(await el.getValidationMessage()).toBe('This field is required.');
  expect(document.querySelector('form')!.checkValidity()).toBe(false);

  button(item(el, 'monthly')).click();
  await until(() => el.value === 'monthly');
  expect(await el.checkValidity()).toBe(true);

  el.error = 'Monthly is not available on this plan.';
  await frame();
  expect(await el.checkValidity()).toBe(false);
  expect(await el.getValidationMessage()).toBe('Monthly is not available on this plan.');
});
