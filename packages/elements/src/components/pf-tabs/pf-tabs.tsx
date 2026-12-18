import {
  resolveListMove,
  resolveRovingKey,
  resolveSelectedTab,
  syncRovingTabIndex,
} from '@pitchfork-ui/core';
import {
  Component,
  Element,
  Event,
  EventEmitter,
  h,
  Host,
  Listen,
  Method,
  Prop,
  State,
  Watch,
} from '@stencil/core';
import { sameRecords } from '../../same-records';
import { isInStrip, TabOverflow, type TabOverflowMode } from '../../tab-overflow';

export type PfTabsVariant = 'underline' | 'pills';
export type PfTabsSize = 'sm' | 'md';

/** One `pf-tab`, read the way the group needs it. */
interface TabDescriptor {
  el: HTMLElement;
  index: number;
  value: string;
  disabled: boolean;
}

/** A tab in the More menu, as the menu draws it. */
interface MenuEntry {
  value: string;
  label: string;
  disabled: boolean;
}

/**
 * Distinguishes the ids this element generates. Not `useId`, which has no
 * equivalent here, and not a shadow-scoped literal either: these ids go on
 * *light-DOM* children, so they share the document's namespace with every
 * other tab set on the page.
 */
let instances = 0;

/**
 * The property if the element has been upgraded, the attribute if it has not.
 *
 * `componentWillLoad` runs before the children's own upgrade on a page that
 * parsed them as plain HTML, so the first sync can only read attributes; after
 * that the property is the truth, because the generated bindings set props as
 * properties and leave no attribute behind for an unreflected one.
 */
const readValue = (el: HTMLElement) =>
  (el as HTMLElement & { value?: string }).value ?? el.getAttribute('value') ?? '';

const readDisabled = (el: HTMLElement) =>
  (el as HTMLElement & { disabled?: boolean }).disabled ?? el.hasAttribute('disabled');

const ensureId = (el: HTMLElement, fallback: string) => {
  if (!el.id) el.id = fallback;
  return el.id;
};

/**
 * A tab set: a strip of `pf-tab` children over a stack of `pf-tab-panel`
 * children.
 *
 * Children rather than an `items` array, because
 * the React `TabsItem` carries a `label` and a `content` that are both
 * `ReactNode` — neither crosses the HTML boundary, so a consumer nests instead
 * and loops in their own template.
 *
 * A `pf-tab` puts itself in the `tab` slot, so the two kinds of child can be
 * written interleaved — one `pf-tab` and one `pf-tab-panel` per item, which is
 * what a loop over data wants — and still land in the right box.
 *
 * The group owns everything the children cannot see on their own: which one is
 * selected, the single tab stop, the id wiring in both directions, and the
 * sliding indicator. Each `pf-tab` only reports that it was chosen, as
 * `pf-radio-button` does to its group.
 *
 * With more tabs than fit, the strip scrolls sideways and keeps the selected
 * tab in view. `overflow="menu"` moves the tabs that do not fit into a More
 * menu at the end of the strip instead, and `max-visible` caps how many stay
 * in the strip in either mode. The selected tab always stays: if it would land
 * in the menu, it takes the last place in the strip. The menu sits outside the
 * `tablist`, which may hold only tabs, and choosing from it selects that tab
 * and returns focus to the More button, as a menu button does. The arrow keys
 * move through the tabs in the strip.
 *
 * @slot tab - the `pf-tab` children. They assign themselves to it.
 * @slot overflow - the tabs in the More menu. The group moves them here; it is
 *   never drawn.
 * @slot - the `pf-tab-panel` children.
 * @part strip - the row holding the tab strip and the More button. It draws
 *   the underline rule, or the pill track.
 * @part list - the tab strip, which is the `tablist`.
 * @part indicator - the bar or pill that slides to the selected tab.
 * @part more - the More button.
 * @part panels - the box the panels are slotted into.
 */
@Component({
  tag: 'pf-tabs',
  styleUrl: 'pf-tabs.css',
  shadow: true,
})
export class PfTabs {
  @Element() el!: HTMLElement;

  private uid = ++instances;
  private stripEl?: HTMLElement;
  private listEl?: HTMLElement;
  private moreEl?: HTMLElement;
  private indicatorEl?: HTMLElement;
  private fitter = new TabOverflow();

  /** The tabs in the More menu, read back from the last layout. */
  @State() menu: MenuEntry[] = [];
  private observer?: ResizeObserver;
  private observed: HTMLElement[] = [];

  /**
   * The selected tab's value.
   *
   * Left exactly as the consumer set it, as the React component leaves its
   * state: a value no tab carries still *shows* the first enabled tab, but it
   * is not silently rewritten here, so a consumer holding `value` sees only
   * the changes they made.
   */
  @Prop({ mutable: true }) value = '';

  /** Underline or pills. Reflected, and pushed down onto every tab. */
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

  /** Fires when the selected tab changes, however it was chosen. */
  @Event({ bubbles: false }) pfTabChange!: EventEmitter<{ value: string }>;

  /**
   * The light DOM is readable here, so first paint already has the right tab
   * selected and the other panels hidden — the mock DOM never fires
   * `slotchange`, and a real one fires it after the first render.
   */
  componentWillLoad() {
    this.sync();
  }

  componentDidLoad() {
    this.sync();
  }

  /**
   * The indicator is placed from measurements, so it can only be done once the
   * shadow DOM and the slotted tabs have been laid out.
   */
  componentDidRender() {
    this.update();
    this.observe();
  }

  /**
   * Everything that depends on measurements, in the order it needs: which tabs
   * fit, then where the selected one is, then the strip's scroll.
   */
  private update() {
    this.layout();
    this.placeIndicator();
    if (this.listEl) this.fitter.reveal(this.listEl, this.selectedTab);
  }

  /** Moves the tabs between the strip and the More menu. */
  private layout() {
    const { stripEl: strip, listEl: list, moreEl: more } = this;
    if (!strip || !list || !more) return;

    const descriptors = this.descriptors;
    const selected = this.selectedValue;
    const overflowed = this.fitter.layout({
      tabs: descriptors.map((descriptor) => descriptor.el),
      strip,
      list,
      more,
      mode: this.overflowMode,
      maxVisible: this.maxVisibleCount,
      selected: descriptors.findIndex((descriptor) => descriptor.value === selected),
      stripSlot: 'tab',
    });

    const menu = descriptors
      .filter((descriptor) => overflowed.includes(descriptor.el))
      .map(({ el, value, disabled }) => ({
        value,
        label: el.textContent?.trim() ?? '',
        disabled,
      }));
    if (!sameRecords(menu, this.menu)) this.menu = menu;
    // A tab that moved changes which one holds the tab stop.
    this.syncTabIndex(descriptors, selected);
  }

  /** `menu` or `scroll`, whatever was written. */
  private get overflowMode(): TabOverflowMode {
    return this.overflow === 'menu' ? 'menu' : 'scroll';
  }

  /** `max-visible` as a number, whether it arrived as one or not. */
  private get maxVisibleCount(): number | undefined {
    const count = Number(this.maxVisible);
    return Number.isFinite(count) && count >= 1 ? count : undefined;
  }

  private get selectedTab(): HTMLElement | undefined {
    const selected = this.selectedValue;
    return this.descriptors.find((descriptor) => descriptor.value === selected)?.el;
  }

  private pendingFrame = 0;

  private scheduleUpdate() {
    if (this.pendingFrame) return;
    this.pendingFrame = requestAnimationFrame(() => {
      this.pendingFrame = 0;
      this.update();
    });
  }

  disconnectedCallback() {
    cancelAnimationFrame(this.pendingFrame);
    this.pendingFrame = 0;
    this.observer?.disconnect();
    this.observer = undefined;
    this.observed = [];
  }

  @Watch('value')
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
   * Re-reads the children.
   *
   * Needed because a consumer can change a tab through its *property* —
   * `tab.disabled = true` — which leaves no attribute, moves no node and so
   * fires neither `slotchange` nor any watcher here.
   */
  @Method()
  async refresh() {
    this.sync();
    this.update();
  }

  /** Direct children only: a nested tab set owns its own tabs. */
  private get tabs(): HTMLElement[] {
    return Array.from(this.el.querySelectorAll<HTMLElement>('pf-tab')).filter(
      (tab) => tab.parentElement === this.el,
    );
  }

  private get panels(): HTMLElement[] {
    return Array.from(this.el.querySelectorAll<HTMLElement>('pf-tab-panel')).filter(
      (panel) => panel.parentElement === this.el,
    );
  }

  private get descriptors(): TabDescriptor[] {
    return this.tabs.map((el, index) => ({
      el,
      index,
      value: readValue(el),
      disabled: readDisabled(el),
    }));
  }

  /**
   * The value actually on show: core's rule, so the React `Tabs` falls back to
   * the same tab for a value no tab carries or one that is disabled.
   */
  private get selectedValue(): string {
    return resolveSelectedTab(this.descriptors, this.value)?.value ?? '';
  }

  /**
   * Pushes the group's state down onto the children: which tab is selected,
   * which panel is shown, the id wiring between the two, and one tab stop.
   *
   * The ids go on light-DOM children, which is why they can be referenced at
   * all: tab and panel share the consumer's tree, so `aria-controls` and
   * `aria-labelledby` resolve. The pair an overlay cannot have — a trigger
   * outside pointing at a panel in a shadow root — is the opposite case, and
   * is why `pf-tooltip` copies its text instead.
   */
  private sync() {
    const descriptors = this.descriptors;
    const panels = this.panels;
    const selected = this.selectedValue;

    for (const { el, index, value, disabled } of descriptors) {
      const tabId = ensureId(el, `pf-tabs-${this.uid}-tab-${index}`);
      const panel = panels.find((candidate) => readValue(candidate) === value);
      if (panel) {
        const panelId = ensureId(panel, `pf-tabs-${this.uid}-panel-${index}`);
        el.setAttribute('aria-controls', panelId);
        panel.setAttribute('aria-labelledby', tabId);
      }

      const tab = el as HTMLElement & {
        selected: boolean;
        variant: PfTabsVariant;
        size: PfTabsSize;
        fullWidth: boolean;
      };
      tab.selected = value === selected && !disabled;
      /*
       * Pushed down rather than selected on from above: `:host-context()` is
       * the only selector that would let a tab see its group's variant, and it
       * is in neither Firefox nor Safari. Same reason `pf-toolbar` writes its
       * orientation onto its separators.
       */
      tab.variant = this.variant;
      tab.size = this.size;
      tab.fullWidth = this.fullWidth;
    }

    for (const panel of panels) {
      (panel as HTMLElement & { active: boolean }).active = readValue(panel) === selected;
    }

    this.syncTabIndex(descriptors, selected);
  }

  /**
   * One tab stop for the whole strip, on the selected tab.
   *
   * The ARIA tabs pattern puts it there rather than on whichever tab was
   * focused last, so tabbing in lands on the panel being shown. The React
   * `Tabs` instead leaves every tab tabbable, which is a gap recorded in
   * `todo.md` — the arrows already move selection in both.
   */
  private syncTabIndex(descriptors: TabDescriptor[], selected: string) {
    for (const { el } of descriptors) if (!isInStrip(el)) el.tabIndex = -1;
    const enabled = descriptors.filter(
      (descriptor) => !descriptor.disabled && isInStrip(descriptor.el),
    );
    if (enabled.length === 0) return;

    const current = enabled.find((descriptor) => descriptor.value === selected);
    syncRovingTabIndex(
      enabled.map((descriptor) => descriptor.el),
      (current ?? enabled[0]).el,
    );
    for (const { el, disabled } of descriptors) {
      if (disabled) el.tabIndex = -1;
    }
  }

  /**
   * Puts the indicator under (or behind) the selected tab.
   *
   * Measured with rects rather than `offsetLeft`, which the React component
   * can use and this one cannot: a slotted element's `offsetParent` is
   * resolved in its *own* node tree, so it is the nearest positioned ancestor
   * in the consumer's document and never the shadow box the element is
   * actually laid out in. Measured twice. Inside a `position: relative`
   * wrapper the selected tab reported `offsetParent: #wrapper` and
   * `offsetLeft: 196` where its offset within the strip was 186 — the
   * wrapper's own padding folded in. And with this placed from `offsetLeft`
   * in a real build, the indicator painted at 64 against a tab starting at
   * 32, which is what `scripts/smoke-consumer.mjs` now catches.
   *
   * Adding back `scrollLeft` is what makes the result scroll-invariant: the
   * indicator is a child of the scrolling strip, so it has to be placed in the
   * strip's scroll coordinates, and both rects move together when it scrolls.
   */
  private placeIndicator() {
    const list = this.listEl;
    const indicator = this.indicatorEl;
    if (!list || !indicator) return;

    const tab = this.selectedTab;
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
      // The underline's own box comes from the stylesheet; an inline value set
      // by the pills variant would outrank it for good.
      indicator.style.top = '';
      indicator.style.height = '';
    }
  }

  /**
   * Re-measures when the strip or the selected tab changes size.
   *
   * `document.fonts.ready` as well, because a web font loading can change a
   * *sibling* tab's width and so move the selected one without resizing it —
   * which a ResizeObserver on the two of them alone would miss.
   */
  private observe() {
    if (typeof ResizeObserver === 'undefined') return;

    const tab = this.selectedTab;
    const next = [this.stripEl, this.listEl, tab].filter((node): node is HTMLElement =>
      Boolean(node),
    );
    const unchanged =
      next.length === this.observed.length && next.every((node, i) => node === this.observed[i]);
    if (this.observer && unchanged) return;

    this.observer?.disconnect();
    /*
     * A frame later, not in the callback: moving tabs between the strip and
     * the menu resizes what is observed, and a change made inside the callback
     * is reported as "ResizeObserver loop completed with undelivered
     * notifications" -- an error event a consumer's error tracker would see.
     */
    this.observer = new ResizeObserver(() => this.scheduleUpdate());
    for (const node of next) this.observer.observe(node);
    this.observed = next;

    document.fonts?.ready.then(() => this.update());
  }

  private select(next: string, { focus = false } = {}) {
    const descriptor = this.descriptors.find((candidate) => candidate.value === next);
    if (!descriptor || descriptor.disabled) return;

    /*
     * Against the tab actually on show, not against `value`: with `value`
     * unset the first enabled tab is already selected, and clicking it would
     * otherwise report a change from '' to its value — a `pfChange` for a
     * selection that never moved. `value` is still written, so a consumer
     * reading it back sees what the user picked.
     *
     * The React `Tabs` has no such guard and calls `onValueChange` for a
     * re-click of the selected tab; recorded in `todo.md`.
     */
    const changed = next !== this.selectedValue;
    this.value = next;
    this.sync();
    this.update();
    if (focus) descriptor.el.focus();
    if (changed) this.pfTabChange.emit({ value: next });
  }

  /**
   * A tab asking to be selected — by click, or by Enter or Space on itself.
   * The group decides, exactly as `pf-radio-group` does for its radios.
   */
  @Listen('pfTabSelect')
  handleTabSelect(event: CustomEvent<{ value: string }>) {
    event.stopPropagation();
    this.select(event.detail.value);
  }

  /**
   * The arrows move *and* select, which the ARIA tabs pattern calls automatic
   * activation and allows when the panels are already rendered. Home and End
   * jump to the first and last enabled tab; a disabled tab is skipped rather
   * than focused, because unlike a calendar's blocked day there is nothing
   * behind it to reach.
   */
  @Listen('keydown')
  handleKeyDown(event: KeyboardEvent) {
    if (event.defaultPrevented) return;

    const action = resolveRovingKey(event.key, 'horizontal');
    if (!action) return;

    const enabled = this.descriptors.filter(
      (descriptor) => !descriptor.disabled && isInStrip(descriptor.el),
    );
    if (enabled.length === 0) return;

    // `activeElement` reports the shallowest host, which is the tab itself.
    const currentIndex = enabled.findIndex(
      (descriptor) => descriptor.el === (document.activeElement as HTMLElement),
    );
    if (currentIndex === -1) return;

    const nextIndex = resolveListMove(
      action,
      enabled.map((_, index) => index),
      currentIndex,
    );
    if (nextIndex < 0) return;

    event.preventDefault();
    this.select(enabled[nextIndex].value, { focus: true });
  }

  /**
   * A tab chosen from the More menu. The menu returns focus to its button
   * itself, which is where the menu button pattern leaves it.
   */
  private onMenuSelect = (event: CustomEvent<{ value: string }>) => {
    event.stopPropagation();
    this.select(event.detail.value);
  };

  render() {
    return (
      <Host>
        <div class="strip" part="strip" ref={(el) => (this.stripEl = el)}>
          <div
            class="list"
            part="list"
            role="tablist"
            aria-orientation="horizontal"
            ref={(el) => (this.listEl = el)}
          >
            <span
              class="indicator"
              part="indicator"
              aria-hidden="true"
              ref={(el) => (this.indicatorEl = el)}
            />
            <slot name="tab" onSlotchange={() => this.refresh()} />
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
        <div class="panels" part="panels">
          <slot onSlotchange={() => this.refresh()} />
        </div>
      </Host>
    );
  }
}
