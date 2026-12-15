/**
 * The More menu on the link tabs. The fitting itself is the same code as
 * `pf-tabs`' and is covered there; what is particular here is that a page
 * chosen from the menu is reached by following that tab's own link, which for
 * a router is the link the router slotted in.
 */
import { userEvent } from 'vitest/browser';
import { afterEach, expect, test } from 'vitest';
import { axNodesWithRole } from '../../chromium.browser-helper';
import './pf-nav-tabs';
import '../pf-nav-tab/pf-nav-tab';
import '../pf-dropdown/pf-dropdown';
import '../pf-menu-item/pf-menu-item';
import '../pf-icon/pf-icon';

type NavTabs = HTMLElement & { maxVisible?: number };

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
  for (const tag of ['pf-nav-tabs', 'pf-nav-tab', 'pf-dropdown', 'pf-menu-item']) {
    await customElements.whenDefined(tag);
  }
  await frame();
  await frame();
  return document.querySelector('pf-nav-tabs') as NavTabs;
};

const FIXTURE = (attrs: string, width = 2000) => `
  <pf-nav-tabs label="Record" ${attrs} style="display: block; width: ${width}px">
    <pf-nav-tab href="#overview">Overview</pf-nav-tab>
    <pf-nav-tab href="#grades">Grades</pf-nav-tab>
    <pf-nav-tab href="#attendance">Attendance</pf-nav-tab>
    <pf-nav-tab href="#documents" current>Documents</pf-nav-tab>
    <pf-nav-tab><a href="#notes">Notes</a></pf-nav-tab>
  </pf-nav-tabs>`;

const names = (tabs: Iterable<Element>) =>
  Array.from(tabs).map((tab) => tab.textContent?.trim() ?? '');
const inStrip = (el: NavTabs) =>
  names(Array.from(el.querySelectorAll('pf-nav-tab')).filter((tab) => !tab.hasAttribute('slot')));
const inMenu = (el: NavTabs) => names(el.querySelectorAll('pf-nav-tab[slot="overflow"]'));
const menuItems = (el: NavTabs) => names(el.shadowRoot!.querySelectorAll('pf-menu-item'));
const moreButton = (el: NavTabs) => el.shadowRoot!.querySelector('[part="more"]') as HTMLElement;

const choose = async (el: NavTabs, name: string) => {
  await userEvent.click(moreButton(el));
  await until(() => moreButton(el).getAttribute('aria-expanded') === 'true', 'the menu to open');
  const item = Array.from(el.shadowRoot!.querySelectorAll('pf-menu-item')).find(
    (candidate) => candidate.textContent?.trim() === name,
  ) as HTMLElement;
  await userEvent.click(item);
};

afterEach(() => {
  document.body.innerHTML = '';
  history.replaceState(null, '', location.pathname + location.search);
});

test('max-visible keeps the current page in the strip and lists the rest in More', async () => {
  const el = await mount(FIXTURE('max-visible="3"'));
  await until(() => menuItems(el).length === 2, 'the menu items');

  expect(inStrip(el)).toEqual(['Overview', 'Grades', 'Documents']);
  expect(inMenu(el)).toEqual(['Attendance', 'Notes']);
  expect(menuItems(el)).toEqual(['Attendance', 'Notes']);
  // Only the strip's links are in the navigation's list.
  expect((await axNodesWithRole('link')).map((node) => node.name)).toEqual([
    'Overview',
    'Grades',
    'Documents',
  ]);
  expect((await axNodesWithRole('listitem')).length).toBe(3);
});

test('a page chosen from the menu is reached through the tab’s own link', async () => {
  const el = await mount(FIXTURE('max-visible="3"'));
  await until(() => menuItems(el).length === 2, 'the menu items');

  await choose(el, 'Attendance');
  await until(() => location.hash === '#attendance', 'the hash to change');
});

test('a routed tab chosen from the menu clicks the router’s link, which can cancel the navigation', async () => {
  const el = await mount(FIXTURE('max-visible="3"'));
  await until(() => menuItems(el).length === 2, 'the menu items');

  const routed: string[] = [];
  const link = el.querySelector('a[href="#notes"]') as HTMLAnchorElement;
  link.addEventListener('click', (event) => {
    event.preventDefault();
    routed.push(link.getAttribute('href') ?? '');
  });

  await choose(el, 'Notes');
  await until(() => routed.length === 1, 'the router link to be clicked');
  expect(routed).toEqual(['#notes']);
  expect(location.hash).toBe('');
});

test('menu fits the strip to its width and brings tabs back as it widens', async () => {
  const el = await mount(FIXTURE('overflow="menu"', 260));
  await until(() => inMenu(el).length > 0, 'the overflow');

  expect(inStrip(el)).toContain('Documents');
  expect([...inStrip(el), ...inMenu(el)].sort()).toEqual(
    ['Attendance', 'Documents', 'Grades', 'Notes', 'Overview'].sort(),
  );

  el.style.width = '2000px';
  await until(() => inMenu(el).length === 0, 'every tab back in the strip');
  expect((el.shadowRoot!.querySelector('.more') as HTMLElement).hidden).toBe(true);
});

test('moving current to a tab in the menu brings it into the strip', async () => {
  const el = await mount(FIXTURE('max-visible="3"'));
  await until(() => menuItems(el).length === 2, 'the menu items');

  const documents = el.querySelector('pf-nav-tab[href="#documents"]') as HTMLElement & {
    current: boolean;
  };
  const attendance = el.querySelector('pf-nav-tab[href="#attendance"]') as HTMLElement & {
    current: boolean;
  };
  documents.current = false;
  attendance.current = true;

  await until(() => inStrip(el).includes('Attendance'), 'Attendance in the strip');
  expect(inStrip(el)).toEqual(['Overview', 'Grades', 'Attendance']);
  expect(inMenu(el)).toEqual(['Documents', 'Notes']);
});
