/**
 * The order of the item's slots. Where they land is the stylesheet's, which
 * neither test project applies, so the geometry is checked against a real
 * build in `scripts/smoke-consumer.mjs`.
 */
import { describe, expect, it, render } from '@stencil/vitest';
import './pf-nav-item';

const slotNames = (root: HTMLElement) =>
  Array.from(root.shadowRoot!.querySelector('[part="link"]')!.children).map((child) =>
    child.tagName === 'SLOT' ? `slot:${child.getAttribute('name') ?? ''}` : child.className,
  );

describe('pf-nav-item', () => {
  it('puts the trailing slot last, after the label and the badge', async () => {
    const { root } = await render('<pf-nav-item href="/docs">Docs</pf-nav-item>');

    expect(slotNames(root)).toEqual(['slot:icon', 'label', 'slot:badge', 'slot:trailing']);
  });

  /*
   * No wrapper: an unassigned slot is `display: contents` and generates
   * nothing, so an item with no chevron spends no gap on one. A wrapper could
   * not be collapsed from CSS, because the slot is itself its child.
   */
  it('gives the trailing slot no box of its own', async () => {
    const { root } = await render('<pf-nav-item>Docs</pf-nav-item>');
    const trailing = root.shadowRoot!.querySelector('slot[name="trailing"]')!;

    expect(trailing.parentElement?.getAttribute('part')).toBe('link');
  });

  it('keeps the trailing slot when the item is disabled and renders no link', async () => {
    const { root } = await render('<pf-nav-item href="/billing" disabled>Billing</pf-nav-item>');

    expect(root.shadowRoot!.querySelector('a')).toBeNull();
    expect(slotNames(root)).toContain('slot:trailing');
  });
});
