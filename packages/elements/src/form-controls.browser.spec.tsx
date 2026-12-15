/**
 * Behaviour every form-associated element shares, tested across all of them
 * at once so a sixteenth control cannot quietly miss it.
 *
 * Browser-only: ElementInternals, `<fieldset disabled>` and `requestSubmit()`
 * exist nowhere else.
 */
import { expect, test } from 'vitest';
import './components/pf-button/pf-button';
import './components/pf-button-group/pf-button-group';
import './components/pf-button-group-item/pf-button-group-item';
import './components/pf-checkbox/pf-checkbox';
import './components/pf-checkbox-group/pf-checkbox-group';
import './components/pf-combobox/pf-combobox';
import './components/pf-date-picker/pf-date-picker';
import './components/pf-date-range-picker/pf-date-range-picker';
import './components/pf-file-uploader/pf-file-uploader';
import './components/pf-input/pf-input';
import './components/pf-multi-select/pf-multi-select';
import './components/pf-number-input/pf-number-input';
import './components/pf-radio-button/pf-radio-button';
import './components/pf-radio-group/pf-radio-group';
import './components/pf-rich-text-editor/pf-rich-text-editor';
import './components/pf-select/pf-select';
import './components/pf-slider/pf-slider';
import './components/pf-switch/pf-switch';
import './components/pf-tag-input/pf-tag-input';
import './components/pf-textarea/pf-textarea';
import './components/pf-time-picker/pf-time-picker';
import './components/pf-utility-button/pf-utility-button';

const until = async (predicate: () => boolean, what: string) => {
  const deadline = Date.now() + 3000;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
};

const hydrated = () =>
  Array.from(document.body.querySelectorAll('*'))
    .filter((el) => el.tagName.startsWith('PF-'))
    .every((el) => el.classList.contains('hydrated'));

const mount = async (html: string) => {
  document.body.innerHTML = html;
  await until(hydrated, 'hydration');
  await new Promise((resolve) => requestAnimationFrame(resolve));
};

/** The native controls a person could type into or press, inside a host. */
const natives = (host: Element) =>
  Array.from(
    host.shadowRoot?.querySelectorAll<HTMLInputElement>('input, button, textarea, select') ?? [],
  ).filter((el) => !el.closest('[popover]'));

const editable = (host: Element) =>
  host.shadowRoot?.querySelector<HTMLElement>('[contenteditable]') ?? null;

const CONTROLS = [
  'pf-checkbox',
  'pf-combobox',
  'pf-date-picker',
  'pf-date-range-picker',
  'pf-file-uploader',
  'pf-input',
  'pf-multi-select',
  'pf-number-input',
  'pf-rich-text-editor',
  'pf-select',
  'pf-slider',
  'pf-switch',
  'pf-tag-input',
  'pf-textarea',
  'pf-time-picker',
];

/*
 * A native control honours `<fieldset disabled>`. Without
 * formDisabledCallback the host dropped out of the submission while the
 * control inside stayed usable, so whatever was typed was silently lost.
 */
test.each(CONTROLS)('%s is disabled by a disabled fieldset, and enabled again', async (tag) => {
  await mount(`<form><fieldset disabled><${tag} name="f" label="F"></${tag}></fieldset></form>`);
  const host = document.querySelector(tag)!;
  const fieldset = document.querySelector('fieldset')!;

  const inner = natives(host);
  const box = editable(host);
  expect(inner.length + (box ? 1 : 0)).toBeGreaterThan(0);
  for (const el of inner) expect(el.disabled, `${tag} ${el.tagName}`).toBe(true);
  if (box) expect(box.getAttribute('contenteditable')).toBe('false');

  fieldset.disabled = false;
  await until(
    () =>
      natives(host).some((el) => !el.disabled) ||
      editable(host)?.getAttribute('contenteditable') === 'true',
    `${tag} to enable`,
  );
});

test('pf-radio-group refuses a pick inside a disabled fieldset', async () => {
  await mount(`
    <form><fieldset disabled>
      <pf-radio-group name="plan" legend="Plan" value="free">
        <pf-radio-button value="free">Free</pf-radio-button>
        <pf-radio-button value="pro">Pro</pf-radio-button>
      </pf-radio-group>
    </fieldset></form>`);
  const group = document.querySelector('pf-radio-group') as HTMLElement & { value: string };
  const pro = document.querySelectorAll('pf-radio-button')[1];
  pro.shadowRoot?.querySelector('input')?.click();
  await new Promise((resolve) => requestAnimationFrame(resolve));

  expect(group.value).toBe('free');
});

/*
 * Not in CONTROLS: its buttons are in each item's shadow root, not its own,
 * so the loop above would find nothing to check.
 */
test('pf-button-group is disabled by a disabled fieldset, and refuses a pick', async () => {
  await mount(`
    <form><fieldset disabled>
      <pf-button-group name="cycle" label="Cycle" value="monthly">
        <pf-button-group-item value="monthly">Monthly</pf-button-group-item>
        <pf-button-group-item value="yearly">Yearly</pf-button-group-item>
      </pf-button-group>
    </fieldset></form>`);
  const group = document.querySelector('pf-button-group') as HTMLElement & { value: string };
  const buttons = () =>
    Array.from(document.querySelectorAll('pf-button-group-item')).map((item) =>
      item.shadowRoot!.querySelector('button')!,
    );
  await until(() => buttons().every((el) => el.disabled), 'the fieldset to disable the buttons');

  // Dispatched: a disabled button takes no click, and the group must refuse too.
  document.querySelectorAll('pf-button-group-item')[1].dispatchEvent(
    new CustomEvent('pfButtonGroupSelect', {
      detail: { value: 'yearly' },
      bubbles: true,
      composed: true,
    }),
  );
  await new Promise((resolve) => requestAnimationFrame(resolve));
  expect(group.value).toBe('monthly');

  document.querySelector('fieldset')!.disabled = false;
  await until(() => buttons().every((el) => !el.disabled), 'the fieldset to enable');
  buttons()[1].click();
  await until(() => group.value === 'yearly', 'the pick to take');
});

/*
 * Where focus lands when a form refuses to submit. A form-associated host is
 * not focusable unless its shadow root delegates focus, so without a
 * validation anchor twelve of these blocked the submit and said nothing:
 * focus stayed put and no message appeared. Each anchor is the node a person
 * acts on, so the browser's message points at it too.
 *
 * `deep` follows `activeElement` down through each shadow root, because the
 * document only ever reports the outermost host.
 */
const deep = () => {
  const path: string[] = [];
  let node: Element | null = document.activeElement;
  while (node) {
    path.push(node.localName + (node.id ? `#${node.id}` : ''));
    node = node.shadowRoot?.activeElement ?? null;
  }
  return path.join(' > ');
};

const refuse = async (html: string) => {
  await mount(`<button id="before">before</button><form>${html}</form>`);
  (document.getElementById('before') as HTMLButtonElement).focus();
  const form = document.querySelector('form')!;
  let submitted = false;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submitted = true;
  });
  form.requestSubmit();
  await new Promise((resolve) => requestAnimationFrame(resolve));
  return submitted;
};

const ANCHORS: Array<[string, string, string]> = [
  ['pf-checkbox', '', 'pf-checkbox > input#input'],
  ['pf-combobox', '', 'pf-combobox > input#input'],
  ['pf-date-picker', '', 'pf-date-picker > button#trigger'],
  ['pf-date-range-picker', '', 'pf-date-range-picker > button#trigger'],
  ['pf-file-uploader', '', 'pf-file-uploader > button#dropzone'],
  ['pf-input', '', 'pf-input > input#input'],
  ['pf-multi-select', '', 'pf-multi-select > button#trigger'],
  // Delegated focus alone landed on the decrement button, the first in order.
  ['pf-number-input', '', 'pf-number-input > input#input'],
  ['pf-rich-text-editor', '', 'pf-rich-text-editor > div#editor'],
  ['pf-select', '', 'pf-select > button#trigger'],
  // Never empty, so it is refused for an error rather than for `required`.
  ['pf-slider', 'error="Too high."', 'pf-slider > input#input'],
  ['pf-switch', '', 'pf-switch > input#input'],
  ['pf-tag-input', '', 'pf-tag-input > input#input'],
  ['pf-textarea', '', 'pf-textarea > textarea#input'],
  ['pf-time-picker', '', 'pf-time-picker > button#trigger'],
  [
    'pf-radio-group',
    '<pf-radio-button value="a">A</pf-radio-button>',
    'pf-radio-button > input#input',
  ],
  [
    'pf-checkbox-group',
    '<pf-checkbox value="a" label="A"></pf-checkbox>',
    'pf-checkbox > input#input',
  ],
  [
    'pf-button-group',
    '<pf-button-group-item value="a">A</pf-button-group-item>',
    'pf-button-group-item > button',
  ],
];

test.each(ANCHORS)('a refused submit focuses %s at its own control', async (tag, extra, path) => {
  const children = extra.startsWith('<') ? extra : '';
  const attrs = extra.startsWith('<') ? 'required' : extra || 'required';
  const submitted = await refuse(
    `<${tag} name="f" label="F" legend="F" ${attrs}>${children}</${tag}>`,
  );

  expect(submitted).toBe(false);
  expect(deep()).toBe(path);
});

/*
 * A group anchors on the choice Tab would land on: the chosen one, else the
 * first enabled one, never a disabled one the browser could not focus.
 */
test.each([
  ['pf-radio-group', 'pf-radio-button', 'value="b"', 'b'],
  ['pf-radio-group', 'pf-radio-button', '', 'b'],
  ['pf-button-group', 'pf-button-group-item', 'value="b"', 'b'],
  ['pf-button-group', 'pf-button-group-item', '', 'b'],
])('%s anchors on the right child (%s, %s)', async (tag, child, value, expected) => {
  // `value` set means invalid for its error; unset, for `required`, and the
  // first child is disabled so the anchor must skip it.
  const first = value ? '' : 'disabled';
  await refuse(`
    <${tag} name="f" legend="F" label="F" required ${value} ${value ? 'error="No."' : ''}>
      <${child} value="a" ${first}>A</${child}>
      <${child} value="b">B</${child}>
      <${child} value="c">C</${child}>
    </${tag}>`);

  expect((document.activeElement as HTMLElement).getAttribute('value')).toBe(expected);
});

/*
 * The anchor is re-applied by copying what is already set rather than by
 * recomputing it, so the message of a rule a control applies itself survives
 * every render. (The flags are copied too, but a host exposes no `validity`,
 * so only the message can be observed from here.)
 */
test("re-anchoring keeps pf-input's own type-mismatch message", async () => {
  const submitted = await refuse(`<pf-input name="e" type="email" value="foo"></pf-input>`);
  const el = document.querySelector('pf-input') as HTMLElement & {
    getValidationMessage(): Promise<string>;
  };

  expect(submitted).toBe(false);
  expect(deep()).toBe('pf-input > input#input');
  const message = await el.getValidationMessage();
  expect(message).not.toBe('');
  expect(message).not.toBe('This field is required.');
});

/*
 * `anchorValidity` skips a control that will not validate (disabled, or
 * read-only). Re-anchoring one is pointless, since a refused submit never
 * focuses it. It was also reported to throw, from a barred control whose
 * `validationMessage` reads empty. Chromium returns the stored message there,
 * as the spec's ElementInternals getter does, so these two pass with or
 * without the guard in this project. They pin what matters on either side:
 * nothing is logged and the starting value survives, and a control enabled
 * after mounting still re-anchors once its next render lands.
 */
const quietly = async (run: () => Promise<void>) => {
  const errors: unknown[] = [];
  const original = console.error;
  console.error = (...args: unknown[]) => errors.push(args);
  try {
    await run();
  } finally {
    console.error = original;
  }
  return errors;
};

test.each([
  ['disabled', 'pf-textarea', 'textarea'],
  ['readonly', 'pf-textarea', 'textarea'],
  ['disabled', 'pf-input', 'input'],
  ['readonly', 'pf-input', 'input'],
])('a %s, invalid %s keeps its starting value', async (state, tag, inner) => {
  const errors = await quietly(() =>
    mount(
      `<form><${tag} name="f" label="F" ${state} error="Too short." value="Start"></${tag}></form>`,
    ),
  );
  const control = document.querySelector(tag)!.shadowRoot!.querySelector(inner) as
    HTMLInputElement | HTMLTextAreaElement;
  expect(errors).toEqual([]);
  expect(control.value).toBe('Start');
});

test.each(ANCHORS)('%s mounted disabled re-anchors once enabled', async (tag, extra, path) => {
  const children = extra.startsWith('<') ? extra : '';
  const attrs = extra.startsWith('<') ? 'required' : extra || 'required';
  await mount(
    `<button id="before">before</button><form><fieldset disabled><${tag} name="f" label="F" legend="F" ${attrs}>${children}</${tag}></fieldset></form>`,
  );
  document.querySelector('fieldset')!.disabled = false;
  await until(() => !document.querySelector(tag)!.matches(':disabled'), 'enabling');
  for (let i = 0; i < 3; i += 1) await new Promise((resolve) => requestAnimationFrame(resolve));
  (document.getElementById('before') as HTMLButtonElement).focus();
  const form = document.querySelector('form')!;
  let submitted = false;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submitted = true;
  });
  form.requestSubmit();
  await new Promise((resolve) => requestAnimationFrame(resolve));

  expect(submitted).toBe(false);
  expect(deep()).toBe(path);
});

test.each(['pf-button', 'pf-utility-button'])(
  '%s type="submit" submits the form around it, and type="reset" resets it',
  async (tag) => {
    await mount(`
      <form>
        <pf-input name="q" value="first"></pf-input>
        <${tag} type="submit" label="Go">Go</${tag}>
        <${tag} type="reset" label="Reset">Reset</${tag}>
      </form>`);
    const form = document.querySelector('form')!;
    let submitted: FormData | null = null;
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      submitted = new FormData(form);
    });
    const [submit, reset] = Array.from(document.querySelectorAll(tag));

    submit.shadowRoot?.querySelector('button')?.click();
    expect(submitted).not.toBeNull();
    expect(submitted!.get('q')).toBe('first');

    const input = document.querySelector('pf-input') as HTMLElement & { value: string };
    input.value = 'changed';
    reset.shadowRoot?.querySelector('button')?.click();
    expect(input.value).toBe('first');
  },
);

test('a disabled submit button does not submit', async () => {
  await mount(`<form><pf-button type="submit" disabled>Go</pf-button></form>`);
  let count = 0;
  document.querySelector('form')!.addEventListener('submit', (event) => {
    event.preventDefault();
    count += 1;
  });
  document.querySelector('pf-button')!.shadowRoot?.querySelector('button')?.click();
  expect(count).toBe(0);
});

test('Enter in a pf-input submits its form, as in a native text field', async () => {
  await mount(`<form><pf-input name="q" value="cats"></pf-input></form>`);
  let count = 0;
  document.querySelector('form')!.addEventListener('submit', (event) => {
    event.preventDefault();
    count += 1;
  });
  const input = document.querySelector('pf-input')!.shadowRoot!.querySelector('input')!;
  input.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true, cancelable: true }),
  );
  expect(count).toBe(1);
});

test('pf-input checks its type as a native input would', async () => {
  await mount(`<pf-input type="email" value="foo"></pf-input>`);
  const el = document.querySelector('pf-input') as HTMLElement & {
    value: string;
    checkValidity(): Promise<boolean>;
  };
  expect(await el.checkValidity()).toBe(false);

  el.value = 'ada@example.com';
  expect(await el.checkValidity()).toBe(true);
});

// The platform bars a read-only form-associated element from validation; this
// pins that pf-input keeps the attribute on the host, where the rule reads it.
test('a read-only pf-input is not validated, as a native one is not', async () => {
  await mount(`<pf-input required readonly></pf-input>`);
  const el = document.querySelector('pf-input') as HTMLElement & {
    checkValidity(): Promise<boolean>;
  };
  expect(await el.checkValidity()).toBe(true);
});

test('pf-button copies ARIA state a wrapper sets on the host onto its own button', async () => {
  await mount(`<pf-button>Menu</pf-button>`);
  const host = document.querySelector('pf-button')!;
  host.setAttribute('aria-expanded', 'true');
  host.setAttribute('aria-haspopup', 'menu');

  const inner = () => host.shadowRoot!.querySelector('button')!;
  await until(
    () => inner().getAttribute('aria-expanded') === 'true',
    'aria-expanded to reach the button',
  );
  expect(inner().getAttribute('aria-haspopup')).toBe('menu');

  host.removeAttribute('aria-expanded');
  await until(() => !inner().hasAttribute('aria-expanded'), 'aria-expanded to be removed');
});
