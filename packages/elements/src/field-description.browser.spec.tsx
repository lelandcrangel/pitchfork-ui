/**
 * `description-placement` on every field, tested across all of them at once
 * so a new field cannot quietly ignore it.
 *
 * What is asserted is DOM order, which is reading order: the description has
 * to be before the control when it is above, not just drawn there.
 */
import { expect, test } from 'vitest';
import { axNodesWithRole } from './chromium.browser-helper';
import './components/pf-button-group/pf-button-group';
import './components/pf-checkbox-group/pf-checkbox-group';
import './components/pf-combobox/pf-combobox';
import './components/pf-date-picker/pf-date-picker';
import './components/pf-date-range-picker/pf-date-range-picker';
import './components/pf-file-uploader/pf-file-uploader';
import './components/pf-input/pf-input';
import './components/pf-multi-select/pf-multi-select';
import './components/pf-number-input/pf-number-input';
import './components/pf-radio-group/pf-radio-group';
import './components/pf-rich-text-editor/pf-rich-text-editor';
import './components/pf-select/pf-select';
import './components/pf-slider/pf-slider';
import './components/pf-tag-input/pf-tag-input';
import './components/pf-textarea/pf-textarea';
import './components/pf-time-picker/pf-time-picker';

const until = async (predicate: () => boolean, what: string) => {
  const deadline = Date.now() + 3000;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`);
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
};

const mount = async (html: string) => {
  document.body.innerHTML = html;
  const host = document.body.firstElementChild as HTMLElement;
  await until(() => host.classList.contains('hydrated'), 'hydration');
  await new Promise((resolve) => requestAnimationFrame(resolve));
  return host;
};

/** Each field, with the attribute its label goes in and where it puts the description by default. */
const FIELDS: { tag: string; labelAttr: string; fallback: 'above' | 'below' }[] = [
  { tag: 'pf-button-group', labelAttr: 'label', fallback: 'below' },
  { tag: 'pf-checkbox-group', labelAttr: 'legend', fallback: 'above' },
  { tag: 'pf-combobox', labelAttr: 'label', fallback: 'below' },
  { tag: 'pf-date-picker', labelAttr: 'label', fallback: 'below' },
  { tag: 'pf-date-range-picker', labelAttr: 'label', fallback: 'below' },
  { tag: 'pf-file-uploader', labelAttr: 'label', fallback: 'below' },
  { tag: 'pf-input', labelAttr: 'label', fallback: 'below' },
  { tag: 'pf-multi-select', labelAttr: 'label', fallback: 'below' },
  { tag: 'pf-number-input', labelAttr: 'label', fallback: 'below' },
  { tag: 'pf-radio-group', labelAttr: 'legend', fallback: 'above' },
  { tag: 'pf-rich-text-editor', labelAttr: 'label', fallback: 'below' },
  { tag: 'pf-select', labelAttr: 'label', fallback: 'below' },
  { tag: 'pf-slider', labelAttr: 'label', fallback: 'below' },
  { tag: 'pf-tag-input', labelAttr: 'label', fallback: 'below' },
  { tag: 'pf-textarea', labelAttr: 'label', fallback: 'below' },
  { tag: 'pf-time-picker', labelAttr: 'label', fallback: 'below' },
];

const field = (tag: string, labelAttr: string, placement?: string) =>
  `<${tag} ${labelAttr}="Field" description="Hint" error="Wrong"${
    placement === undefined ? '' : ` description-placement="${placement}"`
  }></${tag}>`;

const follows = (a: Node, b: Node) =>
  Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

/**
 * The parts of the field a person operates: its native controls, an editable
 * box, or for a group the slot its choices arrive through. Anything in a
 * popover is left out, because a panel is not where the field is.
 */
const controls = (root: ShadowRoot) =>
  Array.from(
    root.querySelectorAll<HTMLElement>(
      'input, button, textarea, select, [contenteditable], slot:not([name])',
    ),
  ).filter((el) => !el.closest('[popover]'));

/** Where the description sits: `above` the control, `below` it, or `missing`. */
const placementOf = (host: HTMLElement) => {
  const root = host.shadowRoot!;
  const description = root.querySelector('#description');
  if (!description) return 'missing';
  const label = root.querySelector('[part="label"], [part="legend"]')!;
  const error = root.querySelector('#error')!;
  const all = controls(root);
  expect(all.length, `${host.tagName} has a control to measure against`).toBeGreaterThan(0);
  expect(follows(label, description), `${host.tagName}: the label comes first`).toBe(true);
  expect(follows(description, error), `${host.tagName}: the error comes last`).toBe(true);
  if (all.every((control) => follows(description, control))) return 'above';
  if (all.every((control) => follows(control, description))) return 'below';
  return 'among the controls';
};

for (const { tag, labelAttr, fallback } of FIELDS) {
  test(`${tag}: the description is ${fallback} the control by default`, async () => {
    const host = await mount(field(tag, labelAttr));
    expect(placementOf(host)).toBe(fallback);
    expect(host.getAttribute('description-placement')).toBe(fallback);
  });

  test(`${tag}: description-placement puts it above or below the control`, async () => {
    const host = await mount(field(tag, labelAttr, 'above'));
    expect(placementOf(host)).toBe('above');

    (host as HTMLElement & { descriptionPlacement: string }).descriptionPlacement = 'below';
    await until(() => placementOf(host) === 'below', 'the description to move below');
    expect(host.shadowRoot!.querySelectorAll('#description')).toHaveLength(1);
  });

  test(`${tag}: a value it does not know leaves the description where it was`, async () => {
    const host = await mount(field(tag, labelAttr, 'top'));
    expect(placementOf(host)).toBe(fallback);
  });
}

/* Moving the paragraph must not cost the control its description. */
test('a description above the control is still its accessible description', async () => {
  await mount(field('pf-input', 'label', 'above'));
  const [textbox] = await axNodesWithRole('textbox');
  expect(textbox).toMatchObject({ name: 'Field', description: 'Hint Wrong' });
});
