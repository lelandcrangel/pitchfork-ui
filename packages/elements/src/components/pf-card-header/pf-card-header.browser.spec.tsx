/**
 * `slotchange`, which the mock DOM never fires: a heading, a description or
 * other content slotted after mount has to open its box.
 */
import { afterEach, expect, test } from 'vitest';
import './pf-card-header';

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

const mount = async (html: string) => {
  document.body.innerHTML = html;
  await customElements.whenDefined('pf-card-header');
  await frame();
  await frame();
  return document.querySelector('pf-card-header') as HTMLElement;
};

const until = async (predicate: () => boolean, label = 'pf-card-header') => {
  const deadline = Date.now() + 2000;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${label}`);
    await frame();
  }
};

const part = (el: HTMLElement, name: string) =>
  el.shadowRoot!.querySelector(`[part='${name}']`) as HTMLElement;
const empty = (el: HTMLElement, name: string) => part(el, name).classList.contains('empty');

afterEach(() => {
  document.body.innerHTML = '';
});

test('a description slotted later opens its box, and removing it closes it', async () => {
  const el = await mount('<pf-card-header heading="Monthly report"></pf-card-header>');
  expect(empty(el, 'description')).toBe(true);

  const line = document.createElement('span');
  line.slot = 'description';
  line.textContent = 'Updated an hour ago';
  el.appendChild(line);

  await until(() => !empty(el, 'description'), 'the description box to open');
  line.remove();
  await until(() => empty(el, 'description'), 'the description box to close');
});

test('content added to the default slot later sets the title apart from it', async () => {
  const el = await mount('<pf-card-header heading="Monthly report"></pf-card-header>');
  expect(part(el, 'text').classList.contains('before-body')).toBe(false);

  const extra = document.createElement('span');
  extra.textContent = 'Draft';
  el.appendChild(extra);

  await until(() => part(el, 'text').classList.contains('before-body'), 'the body gap');
});

test('a heading slotted into an empty header opens the title block', async () => {
  const el = await mount('<pf-card-header></pf-card-header>');
  expect(empty(el, 'text')).toBe(true);

  const title = document.createElement('span');
  title.slot = 'heading';
  title.textContent = 'Monthly report';
  el.appendChild(title);

  await until(() => !empty(el, 'text') && !empty(el, 'heading'), 'the title block');
});
