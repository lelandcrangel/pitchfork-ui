/**
 * The landmark, the list of links, the one-current rule and the look pushed
 * down onto the tabs. `slotchange`, focus order and anything a router changes
 * through a property are in the browser spec.
 */
import { describe, expect, it, render } from '@stencil/vitest';
import './pf-nav-tabs';
import '../pf-nav-tab/pf-nav-tab';

const FIXTURE = (attrs = '', second = '') => `
  <pf-nav-tabs ${attrs}>
    <pf-nav-tab href="/overview">Overview</pf-nav-tab>
    <pf-nav-tab href="/grades" ${second}>Grades</pf-nav-tab>
    <pf-nav-tab href="/attendance">Attendance</pf-nav-tab>
  </pf-nav-tabs>`;

const tabs = (root: HTMLElement) => Array.from(root.querySelectorAll('pf-nav-tab'));
const link = (tab: Element) => tab.shadowRoot?.querySelector('[part="tab"]') as HTMLElement;
const part = (root: HTMLElement, name: string) =>
  root.shadowRoot?.querySelector(`[part="${name}"]`) as HTMLElement;
const currentLabels = (root: HTMLElement) =>
  tabs(root)
    .filter((tab) => link(tab)?.getAttribute('aria-current') === 'page')
    .map((tab) => tab.textContent?.trim());

describe('pf-nav-tabs', () => {
  it('renders a named navigation landmark, and no tablist anywhere', async () => {
    const { root } = await render(FIXTURE());

    const nav = part(root, 'nav');
    expect(nav.tagName.toLowerCase()).toBe('nav');
    expect(nav.getAttribute('aria-label')).toBe('Sections');
    expect(root.getAttribute('role')).toBeNull();
    expect(root.shadowRoot?.querySelector('[role="tablist"]')).toBeNull();
    expect(tabs(root).some((tab) => tab.getAttribute('role') === 'tab')).toBe(false);
  });

  it('takes a name of its own', async () => {
    const { root } = await render(FIXTURE('label="Student sections"'));
    expect(part(root, 'nav').getAttribute('aria-label')).toBe('Student sections');
  });

  it('is a list whose items are the tabs', async () => {
    const { root } = await render(FIXTURE());

    expect(part(root, 'list').getAttribute('role')).toBe('list');
    expect(tabs(root).every((tab) => tab.getAttribute('role') === 'listitem')).toBe(true);
    // The indicator sits inside the list, so it must not be an item of it.
    expect(part(root, 'indicator').getAttribute('aria-hidden')).toBe('true');
  });

  it('renders a real link for a tab with an href', async () => {
    const { root } = await render(FIXTURE());
    const first = link(tabs(root)[0]);

    expect(first.tagName.toLowerCase()).toBe('a');
    expect(first.getAttribute('href')).toBe('/overview');
    expect(first.hasAttribute('tabindex')).toBe(false);
  });

  it('passes target and rel to the anchor', async () => {
    const { root } = await render(
      '<pf-nav-tabs><pf-nav-tab href="/x" target="_blank" rel="noopener">X</pf-nav-tab></pf-nav-tabs>',
    );
    const anchor = link(tabs(root)[0]);

    expect(anchor.getAttribute('target')).toBe('_blank');
    expect(anchor.getAttribute('rel')).toBe('noopener');
  });

  it('marks nothing current until a tab says so', async () => {
    const { root } = await render(FIXTURE());

    expect(currentLabels(root)).toEqual([]);
    expect(part(root, 'indicator').hasAttribute('hidden')).toBe(true);
  });

  it('marks the tab that says it is current as the current page', async () => {
    const { root } = await render(FIXTURE('', 'current'));

    expect(currentLabels(root)).toEqual(['Grades']);
    expect(tabs(root)[1].hasAttribute('current-page')).toBe(true);
  });

  it('marks one current page however many tabs ask', async () => {
    const { root } = await render(`
      <pf-nav-tabs>
        <pf-nav-tab href="/a" current>A</pf-nav-tab>
        <pf-nav-tab href="/b" current>B</pf-nav-tab>
      </pf-nav-tabs>`);

    expect(currentLabels(root)).toEqual(['A']);
    // The ask is left alone; only the answer is one tab.
    expect(tabs(root).every((tab) => tab.hasAttribute('current'))).toBe(true);
  });

  it('pushes the variant, size and full width down onto every tab', async () => {
    const { root } = await render(FIXTURE('variant="pills" size="sm" full-width'));

    for (const tab of tabs(root)) {
      expect(tab.getAttribute('variant')).toBe('pills');
      expect(tab.getAttribute('size')).toBe('sm');
      expect(tab.hasAttribute('full-width')).toBe(true);
    }
  });

  /*
   * An anchor has no disabled state, so a disabled tab renders a box instead,
   * and claims no current page even when it asks.
   */
  it('renders no anchor for a disabled tab', async () => {
    const { root } = await render(
      '<pf-nav-tabs><pf-nav-tab href="/x" disabled current>X</pf-nav-tab></pf-nav-tabs>',
    );
    const box = link(tabs(root)[0]);

    expect(box.tagName.toLowerCase()).toBe('span');
    expect(box.getAttribute('aria-disabled')).toBe('true');
    expect(box.hasAttribute('aria-current')).toBe(false);
  });

  /*
   * A router's own link is slotted in with no `href` on the tab. The anchor
   * carries the mark, and the box does not, or a reader would hear a second
   * current page that is not a link.
   */
  it('marks a slotted router link rather than the box around it', async () => {
    const { root } = await render(`
      <pf-nav-tabs>
        <pf-nav-tab><a href="/overview">Overview</a></pf-nav-tab>
        <pf-nav-tab current><a href="/grades">Grades</a></pf-nav-tab>
      </pf-nav-tabs>`);
    const [first, second] = tabs(root);

    expect(link(second).tagName.toLowerCase()).toBe('span');
    expect(link(second).hasAttribute('aria-current')).toBe(false);
    expect(second.querySelector('a')?.getAttribute('aria-current')).toBe('page');
    expect(first.querySelector('a')?.hasAttribute('aria-current')).toBe(false);
  });

  it('renders the icon and the count as parts', async () => {
    const { root } = await render(
      '<pf-nav-tabs><pf-nav-tab href="/x" icon="users" count="12">Students</pf-nav-tab></pf-nav-tabs>',
    );
    const tab = tabs(root)[0];

    expect(tab.shadowRoot?.querySelector('[part="icon"]')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
    expect(tab.shadowRoot?.querySelector('[part="count"]')?.textContent).toBe('12');
  });
});
