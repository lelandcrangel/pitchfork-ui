/**
 * The tabs that do not fit, in a More menu. This needs layout, which only a
 * real browser has: which tabs stay is decided from measured widths.
 *
 * Neither test project applies `styleUrl` CSS, so the host is given a block
 * box and a width inline, and the tabs are their bare text. The assertions are
 * about which tabs moved and what the menu offers, never about pixels; the
 * painted button and the strip that does not scroll are the consumer smoke's.
 */
import { userEvent } from 'vitest/browser';
import { afterEach, expect, test } from 'vitest';
import { axNodesWithRole } from '../../chromium.browser-helper';
import './pf-tabs';
import '../pf-tab/pf-tab';
import '../pf-tab-panel/pf-tab-panel';
import '../pf-dropdown/pf-dropdown';
import '../pf-menu-item/pf-menu-item';
import '../pf-icon/pf-icon';

type Tabs = HTMLElement & { value: string; maxVisible?: number; overflow: string };

const NAMES = ['Overview', 'Grades', 'Attendance', 'Schedule', 'Documents', 'Notes'];

const fixture = (attrs: string, width: number) => `
  <pf-tabs ${attrs} style="display: block; width: ${width}px">
    ${NAMES.map(
      (name) => `
      <pf-tab value="${name.toLowerCase()}">${name}</pf-tab>
      <pf-tab-panel value="${name.toLowerCase()}">${name} content</pf-tab-panel>`,
    ).join('')}
  </pf-tabs>`;

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

const until = async (predicate: () => boolean, label: string) => {
  const deadline = Date.now() + 2000;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${label}`);
    await frame();
  }
};

const mount = async (html: string) => {
  document.body.innerHTML = html;
  for (const tag of ['pf-tabs', 'pf-tab', 'pf-tab-panel', 'pf-dropdown', 'pf-menu-item']) {
    await customElements.whenDefined(tag);
  }
  await frame();
  await frame();
  return document.querySelector('pf-tabs') as Tabs;
};

const inStrip = (el: Tabs) =>
  Array.from(el.querySelectorAll('pf-tab'))
    .filter((tab) => tab.getAttribute('slot') === 'tab')
    .map((tab) => tab.textContent?.trim());
const inMenu = (el: Tabs) =>
  Array.from(el.querySelectorAll('pf-tab'))
    .filter((tab) => tab.getAttribute('slot') === 'overflow')
    .map((tab) => tab.textContent?.trim());
const menuItems = (el: Tabs) =>
  Array.from(el.shadowRoot!.querySelectorAll('pf-menu-item')).map((item) =>
    item.textContent?.trim(),
  );
const moreBox = (el: Tabs) => el.shadowRoot!.querySelector('.more') as HTMLElement;
const moreButton = (el: Tabs) => el.shadowRoot!.querySelector('[part="more"]') as HTMLElement;
const selectedName = (el: Tabs) =>
  el.querySelector('pf-tab[aria-selected="true"]')?.textContent?.trim() ?? null;

afterEach(() => {
  document.body.innerHTML = '';
});

test('scroll, the default, moves no tab into a menu however narrow the strip', async () => {
  const el = await mount(fixture('', 120));

  expect(inStrip(el)).toEqual(NAMES);
  expect(moreBox(el).hidden).toBe(true);
});

test('menu moves the tabs that do not fit into a More menu, in order', async () => {
  const el = await mount(fixture('overflow="menu"', 320));
  await until(() => inMenu(el).length > 0, 'the overflow');

  const strip = inStrip(el);
  expect(strip.length).toBeGreaterThan(0);
  expect([...strip, ...inMenu(el)]).toEqual(NAMES);
  expect(moreBox(el).hidden).toBe(false);
  await until(() => menuItems(el).length === inMenu(el).length, 'the menu items');
  expect(menuItems(el)).toEqual(inMenu(el));
});

test('menu brings the tabs back as the strip widens, and hides More', async () => {
  const el = await mount(fixture('overflow="menu"', 320));
  await until(() => inMenu(el).length > 0, 'the overflow');

  el.style.width = '2000px';
  await until(() => inMenu(el).length === 0, 'every tab back in the strip');
  expect(inStrip(el)).toEqual(NAMES);
  expect(moreBox(el).hidden).toBe(true);
});

test('max-visible caps the strip even when everything would fit', async () => {
  const el = await mount(fixture('max-visible="2"', 2000));
  await until(() => inMenu(el).length === 4, 'four tabs in the menu');

  expect(inStrip(el)).toEqual(['Overview', 'Grades']);
  await until(() => menuItems(el).length === 4, 'the menu items');
  expect(menuItems(el)).toEqual(['Attendance', 'Schedule', 'Documents', 'Notes']);
});

test('a selected tab that would be in the menu takes the last place in the strip', async () => {
  const el = await mount(fixture('max-visible="3" value="notes"', 2000));
  await until(() => inMenu(el).length === 3, 'three tabs in the menu');

  expect(inStrip(el)).toEqual(['Overview', 'Grades', 'Notes']);
  expect(selectedName(el)).toBe('Notes');

  el.value = 'schedule';
  await until(() => inStrip(el).includes('Schedule'), 'Schedule in the strip');
  expect(inStrip(el)).toEqual(['Overview', 'Grades', 'Schedule']);
  expect(inMenu(el)).toEqual(['Attendance', 'Documents', 'Notes']);
});

test('choosing from the menu selects the tab, brings it into the strip and returns focus to More', async () => {
  const el = await mount(fixture('max-visible="3"', 2000));
  const changes: string[] = [];
  el.addEventListener('pfTabChange', (event) =>
    changes.push((event as CustomEvent<{ value: string }>).detail.value),
  );
  await until(() => menuItems(el).length === 3, 'the menu items');

  await userEvent.click(moreButton(el));
  await until(() => moreButton(el).getAttribute('aria-expanded') === 'true', 'the menu to open');
  const documents = Array.from(el.shadowRoot!.querySelectorAll('pf-menu-item')).find(
    (item) => item.textContent?.trim() === 'Documents',
  ) as HTMLElement;
  await userEvent.click(documents);

  await until(() => selectedName(el) === 'Documents', 'Documents to be selected');
  expect(changes).toEqual(['documents']);
  expect(el.value).toBe('documents');
  expect(inStrip(el)).toEqual(['Overview', 'Grades', 'Documents']);
  expect(el.querySelector('pf-tab-panel[value="documents"]')?.hasAttribute('hidden') ?? true).toBe(
    false,
  );
  await until(() => el.shadowRoot!.activeElement === moreButton(el), 'focus on More');
});

test('the arrows move through the tabs in the strip only', async () => {
  const el = await mount(fixture('max-visible="3"', 2000));
  await until(() => inMenu(el).length === 3, 'three tabs in the menu');

  (el.querySelector('pf-tab[value="overview"]') as HTMLElement).focus();
  await userEvent.keyboard('{ArrowLeft}');
  await until(() => selectedName(el) === 'Attendance', 'the last tab in the strip');
  expect((document.activeElement as HTMLElement).getAttribute('value')).toBe('attendance');

  await userEvent.keyboard('{ArrowRight}');
  await until(() => selectedName(el) === 'Overview', 'a wrap back to the first');
});

test('a tab in the menu is out of the tab order and the accessibility tree, and the menu is outside the tablist', async () => {
  const el = await mount(fixture('max-visible="2"', 2000));
  await until(() => inMenu(el).length === 4, 'four tabs in the menu');

  expect((await axNodesWithRole('tab')).map((node) => node.name)).toEqual(['Overview', 'Grades']);
  const tablist = el.shadowRoot!.querySelector('[role="tablist"]')!;
  expect(tablist.contains(moreButton(el))).toBe(false);
  for (const tab of el.querySelectorAll<HTMLElement>('pf-tab[slot="overflow"]')) {
    expect(tab.tabIndex).toBe(-1);
  }
  expect((await axNodesWithRole('button')).map((node) => node.name)).toContain('More');
});

test('more-label names the button and its menu', async () => {
  const el = await mount(fixture('max-visible="2" more-label="Other sections"', 2000));
  await until(() => !moreBox(el).hidden, 'More to show');

  expect(moreButton(el).textContent?.trim()).toBe('Other sections');
  expect(el.shadowRoot!.querySelector('pf-dropdown')?.getAttribute('label') ?? '').toBe('');
  expect(
    (el.shadowRoot!.querySelector('pf-dropdown') as HTMLElement & { label: string }).label,
  ).toBe('Other sections');
});

test('switching back to scroll returns every tab to the strip', async () => {
  const el = await mount(fixture('overflow="menu"', 320));
  await until(() => inMenu(el).length > 0, 'the overflow');

  el.overflow = 'scroll';
  await until(() => inMenu(el).length === 0, 'every tab back');
  expect(inStrip(el)).toEqual(NAMES);
  expect(moreBox(el).hidden).toBe(true);
});
