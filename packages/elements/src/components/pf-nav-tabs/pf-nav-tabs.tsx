import { resolveCurrentNavItem } from '@pitchfork-ui/core';
import { Component, Element, h, Host, Listen, Method, Prop, Watch } from '@stencil/core';

import type { PfTabsSize, PfTabsVariant } from '../pf-tabs/pf-tabs';

/**
 * Section navigation that looks like a tab strip: one `pf-nav-tab` link per
 * page, with the current page marked.
 *
 * Use it where each tab is its own page: a landing page's peer views, or a
 * record's sections, each with its own URL. Where the tabs switch panels on
 * one page, use `pf-tabs` instead. The two look the same and behave
 * differently, which is why they are two elements rather than a mode: a
 * `tablist` takes one tab stop and moves between tabs with the arrow keys,
 * and announces "tab, 2 of 4, selected"; a navigation is a list of links,
 * every one a tab stop, announced as "link, current page". A mode would leave
 * half of either element's API meaning nothing in the other state.
 *
 * The host renders a `<nav>` landmark named by `label`, so give each one on a
 * page a different name. The group owns the one thing a tab cannot know,
 * which of them is the current page: a consumer marks one with `current` and
 * the group resolves it with core's rule, as the header and sidebar
 * navigations do, so no strip ever claims two.
 *
 * There is no event for a change of page. The links navigate; a single-page
 * app listens for `click` on a `pf-nav-tab` and routes, or slots its router's
 * own link into the tab.
 *
 * @slot - the `pf-nav-tab` children.
 * @part nav - the navigation landmark.
 * @part list - the strip, which is the list of links.
 * @part indicator - the bar or pill under the current tab.
 */
@Component({
  tag: 'pf-nav-tabs',
  styleUrl: 'pf-nav-tabs.css',
  shadow: true,
})
export class PfNavTabs {
  @Element() el!: HTMLElement;

  private listEl?: HTMLElement;
  private indicatorEl?: HTMLElement;
  private observer?: ResizeObserver;
  private observed: HTMLElement[] = [];

  /**
   * The navigation's accessible name. Give each navigation on a page its own,
   * because a reader lists landmarks by name.
   */
  @Prop() label = 'Sections';

  /** Underline or pills, as on `pf-tabs`. Reflected, and pushed down onto every tab. */
  @Prop({ reflect: true }) variant: PfTabsVariant = 'underline';

  /** Tab padding and type scale. Reflected, and pushed down onto every tab. */
  @Prop({ reflect: true }) size: PfTabsSize = 'md';

  /** Stretch the tabs to fill the strip. Reflected, and pushed down. */
  @Prop({ reflect: true }) fullWidth = false;

  /**
   * The light DOM is readable here, so first paint already marks the current
   * page; the mock DOM never fires `slotchange`, and a real one fires it after
   * the first render.
   */
  componentWillLoad() {
    this.sync();
  }

  componentDidLoad() {
    this.sync();
  }

  /** The indicator is placed from measurements, so only after layout. */
  componentDidRender() {
    this.placeIndicator();
    this.observe();
  }

  disconnectedCallback() {
    this.observer?.disconnect();
    this.observer = undefined;
    this.observed = [];
  }

  @Watch('variant')
  @Watch('size')
  @Watch('fullWidth')
  handleStateChange() {
    this.sync();
    this.placeIndicator();
  }

  /**
   * A tab's `current` changed. The tabs are this element's own light-DOM
   * children, so nothing is retargeted and a host listener is safe.
   */
  @Listen('pfNavTabStructure')
  handleStructureChange(event: CustomEvent<void>) {
    event.stopPropagation();
    this.sync();
    this.placeIndicator();
  }

  /**
   * Re-reads the tabs, for a consumer who changed something the group reads
   * and has no event for, such as a tab's `disabled` set as a property.
   */
  @Method()
  async refresh() {
    this.sync();
    this.placeIndicator();
  }

  /** Direct children only: a nested strip owns its own tabs. */
  private get tabs(): HTMLElement[] {
    return Array.from(this.el.querySelectorAll<HTMLElement>('pf-nav-tab')).filter(
      (tab) => tab.parentElement === this.el,
    );
  }

  /**
   * The property if the tab has upgraded, the attribute if it has not:
   * `componentWillLoad` can run before a child parsed from HTML upgrades.
   */
  private isCurrent(tab: HTMLElement) {
    return (tab as HTMLElement & { current?: boolean }).current ?? tab.hasAttribute('current');
  }

  private get currentTab(): HTMLElement | undefined {
    const tabs = this.tabs;
    return tabs[resolveCurrentNavItem(tabs.map((tab) => ({ current: this.isCurrent(tab) })))];
  }

  /**
   * Pushes the group's answer down: which tab is the current page, and the
   * look. Pushed rather than selected on from above, because
   * `:host-context()` is the only selector that would let a tab see its
   * group, and it is in neither Firefox nor Safari.
   */
  private sync() {
    const current = this.currentTab;
    for (const tab of this.tabs) {
      const node = tab as HTMLElement & {
        currentPage: boolean;
        variant: PfTabsVariant;
        size: PfTabsSize;
        fullWidth: boolean;
      };
      node.currentPage = tab === current;
      node.variant = this.variant;
      node.size = this.size;
      node.fullWidth = this.fullWidth;
    }
  }

  /**
   * Puts the indicator under (or behind) the current tab, measured with rects
   * plus the strip's `scrollLeft`, for the reason `pf-tabs` gives: a slotted
   * element's `offsetLeft` is measured against an ancestor in the consumer's
   * document, never against the strip it is laid out in.
   */
  private placeIndicator() {
    const list = this.listEl;
    const indicator = this.indicatorEl;
    if (!list || !indicator) return;

    const tab = this.currentTab;
    if (!tab) {
      indicator.setAttribute('hidden', '');
      return;
    }
    indicator.removeAttribute('hidden');

    const listRect = list.getBoundingClientRect();
    const tabRect = tab.getBoundingClientRect();
    indicator.style.left = `${tabRect.left - listRect.left + list.scrollLeft}px`;
    indicator.style.width = `${tabRect.width}px`;

    if (this.variant === 'pills') {
      indicator.style.top = `${tabRect.top - listRect.top + list.scrollTop}px`;
      indicator.style.height = `${tabRect.height}px`;
    } else {
      indicator.style.top = '';
      indicator.style.height = '';
    }
  }

  /**
   * Re-measures when the strip or the current tab changes size, and once the
   * fonts are in, since a web font can move the current tab by widening a
   * sibling without resizing either observed box.
   */
  private observe() {
    if (typeof ResizeObserver === 'undefined') return;

    const next = [this.listEl, this.currentTab].filter((node): node is HTMLElement =>
      Boolean(node),
    );
    const unchanged =
      next.length === this.observed.length && next.every((node, i) => node === this.observed[i]);
    if (this.observer && unchanged) return;

    this.observer?.disconnect();
    this.observer = new ResizeObserver(() => this.placeIndicator());
    for (const node of next) this.observer.observe(node);
    this.observed = next;

    document.fonts?.ready.then(() => this.placeIndicator());
  }

  render() {
    return (
      <Host>
        <nav class="nav" part="nav" aria-label={this.label}>
          {/*
            A `div` with the list role rather than a `ul`, because the
            indicator is a sibling of the tabs inside the strip and a `ul`
            may only hold list items. The indicator is hidden from the tree,
            so the list's items are exactly the tabs.
          */}
          <div class="list" part="list" role="list" ref={(el) => (this.listEl = el)}>
            <span
              class="indicator"
              part="indicator"
              aria-hidden="true"
              ref={(el) => (this.indicatorEl = el)}
            />
            <slot onSlotchange={() => this.refresh()} />
          </div>
        </nav>
      </Host>
    );
  }
}
