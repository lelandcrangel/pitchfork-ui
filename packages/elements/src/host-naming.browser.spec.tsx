/**
 * A consumer's `aria-label`, `aria-labelledby` and `aria-describedby` on a
 * form control's host, followed through to the control that takes focus.
 *
 * Every one of these elements renders its real control in its shadow root,
 * and the host is generic. So the host's naming attributes name nothing by
 * themselves: an `aria-label` has to be copied, and an `aria-labelledby` or
 * `aria-describedby` points at the consumer's own elements, which an IDREF
 * from inside the shadow root cannot reach. Each control is given the
 * elements by reference instead, and all of it has to follow the attributes
 * when they change after load and while the element is out of the document.
 *
 * Asserted in Chromium's own tree, never through `getByRole`, which does not
 * follow element references.
 */
import { expect, test } from 'vitest';
import { axNodesWithRole, type AxNode } from './chromium.browser-helper';
import './components/pf-button/pf-button';
import './components/pf-checkbox/pf-checkbox';
import './components/pf-checkbox-group/pf-checkbox-group';
import './components/pf-combobox/pf-combobox';
import './components/pf-date-picker/pf-date-picker';
import './components/pf-date-range-picker/pf-date-range-picker';
import './components/pf-file-uploader/pf-file-uploader';
import './components/pf-input/pf-input';
import './components/pf-multi-select/pf-multi-select';
import './components/pf-number-input/pf-number-input';
import './components/pf-option/pf-option';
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

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

const hydrated = () =>
  Array.from(document.body.querySelectorAll('*'))
    .filter((el) => el.tagName.startsWith('PF-'))
    .every((el) => el.classList.contains('hydrated'));

const mount = async (html: string, tag: string) => {
  document.body.innerHTML = html;
  const deadline = Date.now() + 3000;
  while (!hydrated()) {
    if (Date.now() > deadline) throw new Error('timed out waiting for hydration');
    await frame();
  }
  await frame();
  return document.querySelector(tag) as HTMLElement;
};

interface Case {
  tag: string;
  /** The role of the box that takes the name, as Chromium reports it. */
  role: string;
  /** The prop that draws a visible label, which wins over the host's. */
  label: 'label' | 'legend' | null;
  /** Whether the element draws a description of its own. */
  description: boolean;
  /** Whether it draws an error, and so describes itself with one. */
  error: boolean;
  children?: string;
}

const OPTIONS = '<pf-option value="a">Alpha</pf-option><pf-option value="b">Beta</pf-option>';

const CASES: Case[] = [
  { tag: 'pf-input', role: 'textbox', label: 'label', description: true, error: true },
  { tag: 'pf-textarea', role: 'textbox', label: 'label', description: true, error: true },
  { tag: 'pf-tag-input', role: 'textbox', label: 'label', description: true, error: true },
  { tag: 'pf-rich-text-editor', role: 'textbox', label: 'label', description: true, error: true },
  { tag: 'pf-number-input', role: 'spinbutton', label: 'label', description: true, error: true },
  { tag: 'pf-slider', role: 'slider', label: 'label', description: true, error: true },
  { tag: 'pf-checkbox', role: 'checkbox', label: 'label', description: false, error: true },
  { tag: 'pf-switch', role: 'switch', label: 'label', description: false, error: true },
  {
    tag: 'pf-select',
    role: 'combobox',
    label: 'label',
    description: true,
    error: true,
    children: OPTIONS,
  },
  {
    tag: 'pf-combobox',
    role: 'combobox',
    label: 'label',
    description: true,
    error: true,
    children: OPTIONS,
  },
  {
    tag: 'pf-multi-select',
    role: 'combobox',
    label: 'label',
    description: true,
    error: true,
    children: OPTIONS,
  },
  { tag: 'pf-date-picker', role: 'button', label: 'label', description: true, error: true },
  { tag: 'pf-date-range-picker', role: 'button', label: 'label', description: true, error: true },
  { tag: 'pf-time-picker', role: 'button', label: 'label', description: true, error: true },
  { tag: 'pf-file-uploader', role: 'button', label: 'label', description: true, error: true },
  {
    tag: 'pf-radio-group',
    role: 'radiogroup',
    label: 'legend',
    description: false,
    error: true,
    children:
      '<pf-radio-button value="a">Alpha</pf-radio-button><pf-radio-button value="b">Beta</pf-radio-button>',
  },
  {
    tag: 'pf-checkbox-group',
    role: 'group',
    label: 'legend',
    description: true,
    error: true,
    children: '<pf-checkbox value="a" label="Alpha"></pf-checkbox>',
  },
  { tag: 'pf-button', role: 'button', label: 'label', description: false, error: false },
  {
    tag: 'pf-utility-button',
    role: 'button',
    label: 'label',
    description: false,
    error: false,
  },
];

const markup = (c: Case, attributes = '') =>
  `<${c.tag} ${attributes}>${c.children ?? (c.tag === 'pf-button' ? 'Save' : '')}</${c.tag}>`;

/** Polls Chromium's tree until `check` holds of the nodes with `role`. */
const settle = async (role: string, check: (nodes: AxNode[]) => void) => {
  const deadline = Date.now() + 3000;
  for (;;) {
    const nodes = await axNodesWithRole(role);
    try {
      check(nodes);
      return;
    } catch (error) {
      if (Date.now() > deadline) throw error;
      await frame();
    }
  }
};

const has = (c: Case, name: string, description?: string) =>
  settle(c.role, (nodes) =>
    expect(nodes, `${c.tag}: a ${c.role} named "${name}"`).toContainEqual(
      description === undefined
        ? expect.objectContaining({ role: c.role, name })
        : { role: c.role, name, description },
    ),
  );

const hasNo = (c: Case, name: string) =>
  settle(c.role, (nodes) =>
    expect(
      nodes.map((node) => node.name),
      `${c.tag}: no ${c.role} named "${name}"`,
    ).not.toContain(name),
  );

/*
 * The name used to be read from the host once, at render, so it went stale
 * the moment a consumer's framework changed the attribute.
 */
test.each(CASES)('$tag follows an aria-label on its host', async (c) => {
  const el = await mount(markup(c), c.tag);

  el.setAttribute('aria-label', 'Alpha name');
  await has(c, 'Alpha name');
  el.setAttribute('aria-label', 'Beta name');
  await has(c, 'Beta name');
  el.removeAttribute('aria-label');
  await hasNo(c, 'Beta name');

  // Out of the document, no observer is listening.
  el.remove();
  el.setAttribute('aria-label', 'Gamma name');
  document.body.append(el);
  await has(c, 'Gamma name');
  el.setAttribute('aria-label', 'Delta name');
  await has(c, 'Delta name');
});

/*
 * The host's IDREFs point at the consumer's own nodes, which no IDREF inside
 * the shadow root can reach. They reached nothing at all.
 */
test.each(CASES)('$tag is named and described by its host’s IDREFs', async (c) => {
  const el = await mount(
    `<span id="ext-name">Outside name</span><span id="ext-note">Outside note.</span>
     ${markup(c, 'aria-labelledby="ext-name" aria-describedby="ext-note"')}`,
    c.tag,
  );

  await has(c, 'Outside name', 'Outside note.');

  // References, not copies: an edit to the text is followed too.
  document.getElementById('ext-name')!.textContent = 'Edited name';
  await has(c, 'Edited name', 'Outside note.');

  el.setAttribute('aria-describedby', 'ext-name ext-note');
  await has(c, 'Edited name', 'Edited name Outside note.');

  el.removeAttribute('aria-describedby');
  await has(c, 'Edited name', '');
  el.removeAttribute('aria-labelledby');
  await hasNo(c, 'Edited name');

  el.remove();
  el.setAttribute('aria-labelledby', 'ext-note');
  document.body.append(el);
  await has(c, 'Outside note.');
});

/*
 * The host's description joins the element's own, between its hint and its
 * error, which is where `pf-button-group` puts it.
 */
test.each(CASES.filter((c) => c.description || c.error))(
  '$tag keeps its own description and error beside the host’s',
  async (c) => {
    const own = [c.description && 'description="Own hint."', c.error && 'error="Own error."']
      .filter(Boolean)
      .join(' ');
    const el = await mount(
      `<span id="ext-note">Outside note.</span>
       ${markup(c, `${own} aria-label="Field" aria-describedby="ext-note"`)}`,
      c.tag,
    );
    const expected = (outside: boolean) =>
      [c.description && 'Own hint.', outside && 'Outside note.', c.error && 'Own error.']
        .filter(Boolean)
        .join(' ');

    await has(c, 'Field', expected(true));
    el.removeAttribute('aria-describedby');
    await has(c, 'Field', expected(false));
  },
);

/* A visible label is the name, whatever the host points at. */
test.each(CASES.filter((c) => c.label))('$tag: a visible label wins', async (c) => {
  await mount(
    `<span id="ext-name">Outside name</span>
     ${markup(c, `${c.label}="Visible" aria-labelledby="ext-name" aria-label="Hidden"`)}`,
    c.tag,
  );

  await has(c, 'Visible');
  await hasNo(c, 'Outside name');
  await hasNo(c, 'Hidden');
});
