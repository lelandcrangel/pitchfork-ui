/**
 * Which boxes render and which collapse. Slotted content arriving after
 * mount needs `slotchange`, which the mock DOM never fires, so that is in
 * the browser spec.
 */
import { describe, expect, it, render } from '@stencil/vitest';
import './pf-card-header';

const part = (root: HTMLElement, name: string) =>
  root.shadowRoot!.querySelector(`[part="${name}"]`) as HTMLElement;
const empty = (root: HTMLElement, name: string) => part(root, name).classList.contains('empty');

describe('pf-card-header', () => {
  it('draws the heading and the description from their attributes', async () => {
    const { root } = await render(
      '<pf-card-header heading="Monthly report" description="Updated an hour ago"></pf-card-header>',
    );

    expect(part(root, 'heading').tagName).toBe('H3');
    expect(part(root, 'heading').textContent).toBe('Monthly report');
    expect(part(root, 'description').textContent).toBe('Updated an hour ago');
    expect(empty(root, 'text')).toBe(false);
    expect(empty(root, 'heading')).toBe(false);
    expect(empty(root, 'description')).toBe(false);
  });

  it('collapses the description when there is only a heading', async () => {
    const { root } = await render('<pf-card-header heading="Monthly report"></pf-card-header>');

    expect(empty(root, 'heading')).toBe(false);
    expect(empty(root, 'description')).toBe(true);
  });

  /*
   * A header written before the two attributes existed has only its default
   * slot, and has to lay out as it did: no title box, and nothing to set it
   * apart from.
   */
  it('leaves a default-slot-only header as it was', async () => {
    const { root } = await render('<pf-card-header><strong>Heading</strong></pf-card-header>');

    expect(empty(root, 'text')).toBe(true);
    // The default slot has no box of its own: it sits straight in the shadow root.
    expect(root.shadowRoot!.querySelector('slot:not([name])')?.parentNode).toBe(root.shadowRoot);
  });

  it('sets the title apart only when the default slot has something in it', async () => {
    const plain = await render('<pf-card-header heading="Title"> </pf-card-header>');
    const withBody = await render(
      '<pf-card-header heading="Title"><span>Extra</span></pf-card-header>',
    );

    expect(part(plain.root, 'text').classList.contains('before-body')).toBe(false);
    expect(part(withBody.root, 'text').classList.contains('before-body')).toBe(true);
  });

  it('uses slotted content instead of the attributes', async () => {
    const { root } = await render(`<pf-card-header heading="Ignored" description="Ignored">
      <span slot="heading">Rich <em>title</em></span>
      <span slot="description">Rich line</span>
    </pf-card-header>`);

    expect(empty(root, 'heading')).toBe(false);
    expect(empty(root, 'description')).toBe(false);
    // Slotted heading and description are not body content.
    expect(part(root, 'text').classList.contains('before-body')).toBe(false);
    expect(part(root, 'heading').querySelector('slot[name="heading"]')).toBeTruthy();
    expect(part(root, 'description').querySelector('slot[name="description"]')).toBeTruthy();
  });

  it('takes its heading level from heading-level, as a number', async () => {
    const { root } = await render(
      '<pf-card-header heading="Report" heading-level="2"></pf-card-header>',
    );

    expect(part(root, 'heading').tagName).toBe('H2');
  });

  it('falls back to level 3 for a level it cannot use', async () => {
    const { root } = await render(
      '<pf-card-header heading="Report" heading-level="9"></pf-card-header>',
    );

    expect(part(root, 'heading').tagName).toBe('H3');
  });
});
