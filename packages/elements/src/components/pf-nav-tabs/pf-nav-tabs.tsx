import { resolveCurrentNavItem } from '@pitchfork-ui/core';
import { Component, Element, h, Host, Listen, Method, Prop, State, Watch } from '@stencil/core';

import { sameRecords } from '../../same-records';
import { isInStrip, TabOverflow, type TabOverflowMode } from '../../tab-overflow';
import type { PfTabsSize, PfTabsVariant } from '../pf-tabs/pf-tabs';

/** A tab in the More menu, as the menu draws it. */
interface MenuEntry {
  value: string;
  label: string;
  disabled: boolean;
}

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
 * Overflow works as on `pf-tabs`: the strip scrolls and keeps the current tab
 * in view, or `overflow="menu"` and `max-visible` move tabs into a More menu,
 * always keeping the current page in the strip. Choosing a page from the menu
 * follows that tab's own link, so a router link routes and a plain one
 * navigates. The menu cannot offer "open in a new tab", which only a real link
 * can; a page people often open that way belongs in the strip.
 *
 * @slot - the `pf-nav-tab` children.
 * @slot overflow - the tabs in the More menu. The group moves them here; it is
 *   never drawn.
 * @part nav - the navigation landmark.
 * @part strip - the row holding the list and the More button. It draws the
 *   underline rule, or the pill track.
 * @part list - the strip, which is the list of links.
 * @part indicator - the bar or pill under the current tab.
 * @part more - the More button.
 */
@Component({
  tag: 'pf-nav-tabs',
  styleUrl: 'pf-nav-tabs.css',
  shadow: true,
})
export class PfNavTabs {
  @Element() el!: HTMLElement;

  private stripEl?: HTMLElement;
  private listEl?: HTMLElement;
  private moreEl?: HTMLElement;
  private indicatorEl?: HTMLElement;
  private observer?: ResizeObserver;
  private observed: HTMLElement[] = [];
  private fitter = new TabOverflow();
  private pendingFrame = 0;

  /** The tabs in the More menu, read back from the last layout. */
  @State() menu: MenuEntry[] = [];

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
   * What happens when the tabs do not fit: `scroll` moves the strip sideways,
   * `menu` puts the ones that do not fit in a More menu. Reflected.
   */
  @Prop({ reflect: true }) overflow: TabOverflowMode = 'scroll';

  /**
   * The most tabs to show in the strip; the rest go in the More menu. In
   * `menu` mode the strip may show fewer, when fewer fit.
   */
  @Prop() maxVisible?: number;

  /** The More button's text, and the name of its menu. */
  @Prop() moreLabel = 'More';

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
    this.update();
    this.observe();
  }

  /** Which tabs fit, then where the current one is, then the strip's scroll. */
  private update() {
    this.layout();
    this.placeIndicator();
    if (this.listEl) this.fitter.reveal(this.listEl, this.currentTab);
  }

  /** As `pf-tabs` does, a frame after a resize rather than inside it. */
  private scheduleUpdate() {
    if (this.pendingFrame) return;
    this.pendingFrame = requestAnimationFrame(() => {
      this.pendingFrame = 0;
      this.update();
    });
  }

  private layout() {
    const { stripEl: strip, listEl: list, moreEl: more } = this;
    if (!strip || !list || !more) return;

    const tabs = this.tabs;
    const current = this.currentTab;
    const overflowed = this.fitter.layout({
      tabs,
      strip,
      list,
      more,
      mode: this.overflow === 'menu' ? 'menu' : 'scroll',
      maxVisible: this.maxVisibleCount,
      selected: current ? tabs.indexOf(current) : -1,
      stripSlot: null,
    });

    const menu = tabs
      .map((tab, index) => ({ tab, index }))
      .filter(({ tab }) => overflowed.includes(tab))
      .map(({ tab, index }) => ({
        value: String(index),
        label: tab.textContent?.trim() ?? '',
        disabled:
          (tab as HTMLElement & { disabled?: boolean }).disabled ?? tab.hasAttribute('disabled'),
      }));
    if (!sameRecords(menu, this.menu)) this.menu = menu;
  }

  /** `max-visible` as a number, whether it arrived as one or not. */
  private get maxVisibleCount(): number | undefined {
    const count = Number(this.maxVisible);
    return Number.isFinite(count) && count >= 1 ? count : undefined;
  }

  /**
   * A page chosen from the More menu: the tab's own link is followed, the
   * router's if one is slotted, so routing and navigation work as they do
   * from the strip.
   */
  private onMenuSelect = (event: CustomEvent<{ value: string }>) => {
    event.stopPropagation();
    const tab = this.tabs[Number(event.detail.value)];
    if (!tab) return;
    const routed = Array.from(tab.children).find(
      (child) => child.tagName === 'A' && !child.getAttribute('slot'),
    );
    const link = (routed ?? tab.shadowRoot?.querySelector('a')) as HTMLElement | null;
    link?.click();
  };

  disconnectedCallback() {
    cancelAnimationFrame(this.pendingFrame);
    this.pendingFrame = 0;
    this.observer?.disconnect();
    this.observer = undefined;
    this.observed = [];
  }

  @Watch('variant')
  @Watch('size')
  @Watch('fullWidth')
  @Watch('overflow')
  @Watch('maxVisible')
  handleStateChange() {
    this.sync();
    this.update();
  }

  /**
   * A tab's `current` changed. The tabs are this element's own light-DOM
   * children, so nothing is retargeted and a host listener is safe.
   */
  @Listen('pfNavTabStructure')
  handleStructureChange(event: CustomEvent<void>) {
    event.stopPropagation();
    this.sync();
    this.update();
  }

  /**
   * Re-reads the tabs, for a consumer who changed something the group reads
   * and has no event for, such as a tab's `disabled` set as a property.
   */
  @Method()
  async refresh() {
    this.sync();
    this.update();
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
    if (!tab || !isInStrip(tab)) {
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

    const next = [this.stripEl, this.listEl, this.currentTab].filter((node): node is HTMLElement =>
      Boolean(node),
    );
    const unchanged =
      next.length === this.observed.length && next.every((node, i) => node === this.observed[i]);
    if (this.observer && unchanged) return;

    this.observer?.disconnect();
    this.observer = new ResizeObserver(() => this.scheduleUpdate());
    for (const node of next) this.observer.observe(node);
    this.observed = next;

    document.fonts?.ready.then(() => this.update());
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
          <div class="strip" part="strip" ref={(el) => (this.stripEl = el)}>
            <div class="list" part="list" role="list" ref={(el) => (this.listEl = el)}>
              <span
                class="indicator"
                part="indicator"
                aria-hidden="true"
                ref={(el) => (this.indicatorEl = el)}
              />
              <slot onSlotchange={() => this.refresh()} />
            </div>
            <div class="more" hidden ref={(el) => (this.moreEl = el)}>
              <pf-dropdown align="end" label={this.moreLabel} onPfSelect={this.onMenuSelect}>
                <button type="button" class="more-button" part="more">
                  {this.moreLabel}
                  <pf-icon name="chevron-down" aria-hidden="true" />
                </button>
                {this.menu.map((entry) => (
                  <pf-menu-item slot="menu" value={entry.value} disabled={entry.disabled}>
                    {entry.label}
                  </pf-menu-item>
                ))}
              </pf-dropdown>
            </div>
          </div>
          <div class="overflow" hidden>
            <slot name="overflow" onSlotchange={() => this.refresh()} />
          </div>
        </nav>
      </Host>
    );
  }
}
