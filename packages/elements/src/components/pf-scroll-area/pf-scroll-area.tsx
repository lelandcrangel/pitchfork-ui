import { Component, Element, h, Host, Prop } from '@stencil/core';

export type PfScrollAreaOrientation = 'vertical' | 'horizontal' | 'both';

/**
 * A scrollable region with a styled, non-overlaying scrollbar.
 *
 * It takes no size of its own, and no size props: whatever sets its height
 * is what it scrolls within. That can be a `height` or `max-height` on it, as
 * in the example, or a flex or grid parent it fills. With nothing setting a
 * height it grows to fit its content and has nothing to scroll.
 *
 * @slot - the content to scroll.
 */
@Component({
  tag: 'pf-scroll-area',
  styleUrl: 'pf-scroll-area.css',
  shadow: true,
})
export class PfScrollArea {
  @Element() el!: HTMLElement;

  /** Which axis scrolls. Reflected so the stylesheet can select on it. */
  @Prop({ reflect: true }) orientation: PfScrollAreaOrientation = 'vertical';

  /**
   * Make the region keyboard-focusable so it can be scrolled with the arrow
   * keys (WCAG 2.1.1). Set false when a focusable child already provides
   * keyboard access.
   */
  @Prop() focusable = true;

  /**
   * The host scrolls, so the host is what has to be focusable — there is no
   * inner element to put the tabindex on, which is why this is set here rather
   * than rendered.
   *
   * A consumer's own `tabindex` wins: read before the first render and never
   * overwritten, so `tabindex="-1"` is respected instead of being silently
   * reset to 0.
   */
  componentWillLoad() {
    if (this.focusable && !this.el.hasAttribute('tabindex')) {
      this.el.setAttribute('tabindex', '0');
    }
  }

  render() {
    return (
      <Host>
        <slot />
      </Host>
    );
  }
}
