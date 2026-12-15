/**
 * What the fast project cannot see: Chromium's accessibility tree, real focus
 * order, `slotchange`, a `current` changed through the property (which is how
 * every framework binding sets it), and layout for the indicator.
 *
 * Neither project applies `styleUrl` CSS, so the painted indicator and the
 * stretched click target of a slotted router link are asserted in
 * `scripts/smoke-consumer.mjs` against a real build.
 */
import { userEvent } from 'vitest/browser';
import { afterEach, expect, test } from 'vitest';
import { axNodesWithRole } from '../../chromium.browser-helper';
import './pf-nav-tabs';
import '../pf-nav-tab/pf-nav-tab';
import '../pf-icon/pf-icon';
import '../pf-badge/pf-badge';

type NavTabs = HTMLElement & { refresh(): Promise<void> };
type NavTab = HTMLElement & { current: boolean; disabled: boolean };

const FIXTURE = `
  <button id="before">Before</button>
  <pf-nav-tabs label="Student sections">
    <pf-nav-tab href="#overview">Overview</pf-nav-tab>
    <pf-nav-tab href="#grades" current>Grades</pf-nav-tab>
    <pf-nav-tab href="#attendance">Attendance</pf-nav-tab>
  </pf-nav-tabs>
  <button id="after">After</button>`;

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

const mount = async (html: string) => {
  document.body.innerHTML = html;
  await customElements.whenDefined('pf-nav-tabs');
  await customElements.whenDefined('pf-nav-tab');
  await frame();
  await frame();
  return document.querySelector('pf-nav-tabs') as NavTabs;
};

/* Stencil's queue is async, so a re-render lands some frames after the event. */
const until = async (predicate: () => boolean, label = 'pf-nav-tabs') => {
  const deadline = Date.now() + 2000;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${label}`);
    await frame();
  }
};

const tabs = (el: NavTabs) => Array.from(el.querySelectorAll<NavTab>('pf-nav-tab'));
const anchor = (tab: Element) => tab.shadowRoot!.querySelector('[part="tab"]') as HTMLElement;
const part = (el: NavTabs, name: string) =>
  el.shadowRoot!.querySelector(`[part="${name}"]`) as HTMLElement;
const currentLabels = (el: NavTabs) =>
  tabs(el)
    .filter((tab) => anchor(tab).getAttribute('aria-current') === 'page')
    .map((tab) => tab.textContent?.trim());
/** The element focus is really on, through every shadow root on the way. */
const deepActive = () => {
  let node = document.activeElement;
  while (node?.shadowRoot?.activeElement) node = node.shadowRoot.activeElement;
  return node as HTMLElement | null;
};
/**
 * The label of the tab focus is on. Read off the tab, not the anchor: the
 * anchor holds a `<slot>`, and a slot's own `textContent` is its fallback,
 * which is empty, not what was slotted into it.
 */
const focusedLabel = () =>
  ((deepActive()?.getRootNode() as ShadowRoot | Document) instanceof ShadowRoot
    ? ((deepActive()!.getRootNode() as ShadowRoot).host.textContent ?? '')
    : (deepActive()?.textContent ?? '')
  ).trim();

afterEach(() => {
  document.body.innerHTML = '';
});

test('Chromium reads a named navigation of links, and no tabs', async () => {
  await mount(FIXTURE);

  expect((await axNodesWithRole('navigation')).map((node) => node.name)).toEqual([
    'Student sections',
  ]);
  expect((await axNodesWithRole('link')).map((node) => node.name)).toEqual([
    'Overview',
    'Grades',
    'Attendance',
  ]);
  expect(await axNodesWithRole('listitem')).toHaveLength(3);
  expect(await axNodesWithRole('tab')).toEqual([]);
  expect(await axNodesWithRole('tablist')).toEqual([]);
});

/*
 * The point of a navigation over a tablist: every link is its own tab stop,
 * and the arrow keys belong to the page, not to a roving focus.
 */
test('Tab visits every link in order, and the arrows move nothing', async () => {
  const el = await mount(FIXTURE);
  (document.getElementById('before') as HTMLElement).focus();

  const visited: string[] = [];
  for (let i = 0; i < 3; i++) {
    await userEvent.keyboard('{Tab}');
    visited.push(focusedLabel());
  }
  expect(visited).toEqual(['Overview', 'Grades', 'Attendance']);
  expect(deepActive()).toBe(anchor(tabs(el)[2]));

  await userEvent.keyboard('{ArrowLeft}');
  expect(deepActive()).toBe(anchor(tabs(el)[2]));

  await userEvent.keyboard('{Tab}');
  expect(document.activeElement?.id).toBe('after');
});

test('a disabled tab is not a tab stop', async () => {
  await mount(`
    <button id="before">Before</button>
    <pf-nav-tabs>
      <pf-nav-tab href="#a">A</pf-nav-tab>
      <pf-nav-tab href="#b" disabled>B</pf-nav-tab>
      <pf-nav-tab href="#c">C</pf-nav-tab>
    </pf-nav-tabs>`);
  (document.getElementById('before') as HTMLElement).focus();

  await userEvent.keyboard('{Tab}');
  expect(focusedLabel()).toBe('A');
  await userEvent.keyboard('{Tab}');
  expect(focusedLabel()).toBe('C');
});

test('a tab is a real link: clicking it navigates', async () => {
  const el = await mount(FIXTURE);

  await userEvent.click(anchor(tabs(el)[2]));
  expect(location.hash).toBe('#attendance');
  history.replaceState(null, '', location.pathname + location.search);
});

/*
 * The bindings set `current` as a property: no attribute changes and nothing
 * fires `slotchange`, so the tab has to tell the group itself. Without that
 * the highlight stays on the first page while the router moves on.
 */
test('moving current through the property moves the mark and the indicator', async () => {
  const el = await mount(FIXTURE);
  const [, grades, attendance] = tabs(el);

  expect(currentLabels(el)).toEqual(['Grades']);

  grades.current = false;
  attendance.current = true;
  await until(() => currentLabels(el)[0] === 'Attendance', 'the mark to move');
  expect(currentLabels(el)).toEqual(['Attendance']);

  const list = part(el, 'list');
  const indicator = part(el, 'indicator');
  await until(
    () =>
      Math.abs(
        parseFloat(indicator.style.left) -
          (attendance.getBoundingClientRect().left -
            list.getBoundingClientRect().left +
            list.scrollLeft),
      ) < 1,
    'the indicator to follow',
  );
  expect(parseFloat(indicator.style.width)).toBeCloseTo(
    attendance.getBoundingClientRect().width,
    0,
  );
});

test('a slotted router link carries the mark, and it moves between links', async () => {
  const el = await mount(`
    <pf-nav-tabs>
      <pf-nav-tab current><a href="#overview">Overview</a></pf-nav-tab>
      <pf-nav-tab><a href="#grades">Grades</a></pf-nav-tab>
    </pf-nav-tabs>`);
  const [overview, grades] = tabs(el);
  const marked = () =>
    tabs(el)
      .filter((tab) => tab.querySelector('a')?.getAttribute('aria-current') === 'page')
      .map((tab) => tab.textContent?.trim());

  expect(marked()).toEqual(['Overview']);
  // The box around the link is not a second current page.
  expect(anchor(overview).hasAttribute('aria-current')).toBe(false);

  overview.current = false;
  grades.current = true;
  await until(() => marked()[0] === 'Grades', 'the router link mark to move');
  expect(marked()).toEqual(['Grades']);
  expect((await axNodesWithRole('link')).map((node) => node.name)).toEqual(['Overview', 'Grades']);
});

test('a tab appended later is resolved with the rest', async () => {
  const el = await mount(FIXTURE);

  const added = document.createElement('pf-nav-tab');
  added.setAttribute('href', '#notes');
  added.textContent = 'Notes';
  el.appendChild(added);

  await until(() => added.getAttribute('variant') === 'underline', 'the new tab');
  expect(currentLabels(el)).toEqual(['Grades']);
});

/*
 * The group writes its answer to `currentPage`, never back to `current`, so
 * removing the marked tab leaves nothing marked, and hides the indicator.
 */
test('removing the current tab leaves nothing marked', async () => {
  const el = await mount(FIXTURE);

  tabs(el)[1].remove();
  await until(() => currentLabels(el).length === 0, 'the mark to go');
  await until(() => part(el, 'indicator').hasAttribute('hidden'), 'the indicator to hide');
});
