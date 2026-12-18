/**
 * The overflow behaviour `pf-tabs` and `pf-nav-tabs` share: which tabs stay in
 * the strip and which move into the trailing More menu, and keeping the
 * selected one in view when the strip scrolls instead.
 *
 * A tab that does not fit is moved to a hidden `overflow` slot rather than
 * hidden with CSS. A slot assignment changes layout at once and needs no
 * stylesheet, so the measuring below works in a test project that applies no
 * `styleUrl` CSS, and the hidden box takes the tab out of the accessibility
 * tree and the tab order with it. The menu stands in for it there.
 */

/** How a strip handles more tabs than fit: scroll sideways, or a More menu. */
export type TabOverflowMode = 'scroll' | 'menu';

/** The slot a tab is moved into when it does not fit. */
export const OVERFLOW_SLOT = 'overflow';

export interface FitTabsInput {
  /** Each tab's width, in order. */
  widths: readonly number[];
  /** The width the tabs may take, or `Infinity` when the strip scrolls. */
  available: number;
  /** The More button's width, with the space in front of it. */
  moreWidth: number;
  /** The space between two tabs. */
  gap: number;
  /** The most tabs to show, or anything below 1 for no limit. */
  maxVisible?: number;
  /** The selected tab's index, or -1. It is always one of those shown. */
  selected: number;
}

/**
 * The indices of the tabs that stay in the strip, in order.
 *
 * Everything stays when everything fits. Otherwise the More button takes its
 * width first and the leading tabs fill what is left. A selected tab that
 * would land in the menu takes the last place instead, so the strip always
 * shows where you are -- which is how a strip with a More menu usually
 * behaves, and what keeps the indicator under a tab rather than under the
 * button. At least one tab always stays, so a strip narrower than its first
 * tab still shows something.
 */
export function fitTabs({
  widths,
  available,
  moreWidth,
  gap,
  maxVisible,
  selected,
}: FitTabsInput): number[] {
  const count = widths.length;
  const cap = maxVisible !== undefined && maxVisible >= 1 ? Math.floor(maxVisible) : count;
  const span = (indices: readonly number[]) =>
    indices.reduce((sum, index) => sum + widths[index], 0) + gap * Math.max(indices.length - 1, 0);
  const all = widths.map((_, index) => index);

  if (cap >= count && span(all) <= available) return all;

  const room = available - moreWidth;
  const lead: number[] = [];
  while (lead.length < Math.min(cap, count) && span([...lead, lead.length]) <= room) {
    lead.push(lead.length);
  }
  if (selected < 0 || selected >= count || lead.includes(selected)) {
    return lead.length > 0 ? lead : [0];
  }

  // The selected tab takes the last place, and the lead gives up as many
  // places as its width needs.
  const withSelected = [...lead];
  while (withSelected.length > 0 && span([...withSelected, selected]) > room) withSelected.pop();
  if (withSelected.length >= cap) withSelected.length = Math.max(cap - 1, 0);
  return [...withSelected, selected];
}

/** Whether a tab is currently in the strip rather than the More menu. */
export const isInStrip = (tab: HTMLElement) => tab.getAttribute('slot') !== OVERFLOW_SLOT;

const horizontalPadding = (el: Element) => {
  const style = getComputedStyle(el);
  return (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
};

const columnGap = (el: Element) => parseFloat(getComputedStyle(el).columnGap) || 0;

export interface TabOverflowLayout {
  tabs: readonly HTMLElement[];
  /** The row holding the list and the More button. */
  strip: HTMLElement;
  /** The box the tabs are laid out in. */
  list: HTMLElement;
  /** The box around the More button, hidden while nothing overflows. */
  more: HTMLElement;
  mode: TabOverflowMode;
  maxVisible?: number;
  selected: number;
  /**
   * The slot a tab goes back to: `tab` for `pf-tabs`, none for `pf-nav-tabs`.
   * Only tabs in it or in the overflow slot are moved.
   */
  stripSlot: string | null;
}

/**
 * Measures and moves the tabs. One per strip, because it remembers each tab's
 * width: a tab in the menu has no box to measure, so the width it had when it
 * was last in the strip is the one used to decide whether it fits again.
 */
export class TabOverflow {
  private widths = new WeakMap<HTMLElement, number>();
  private moreWidth = 0;
  private revealedTab?: HTMLElement;
  private revealedGeometry = '';

  /**
   * Puts each tab where it belongs and returns the ones in the menu. Moves a
   * tab only when its place changes, because every move fires `slotchange`
   * and the elements re-read their children on it.
   */
  layout({
    tabs: children,
    strip,
    list,
    more,
    mode,
    maxVisible,
    selected,
    stripSlot,
  }: TabOverflowLayout): HTMLElement[] {
    // A tab the consumer put in some other slot is theirs to place.
    const tabs = children.filter((tab) => {
      const slot = tab.getAttribute('slot');
      return slot === stripSlot || slot === OVERFLOW_SLOT;
    });
    const selectedTab = children[selected];

    const limited = maxVisible !== undefined && maxVisible >= 1;
    if (mode !== 'menu' && !limited) {
      for (const tab of tabs) this.place(tab, true, stripSlot);
      more.hidden = true;
      return [];
    }

    for (const tab of tabs) {
      if (!isInStrip(tab)) continue;
      const width = tab.getBoundingClientRect().width;
      if (width > 0) this.widths.set(tab, width);
    }

    // The button's own width, measured with it shown. Nothing paints between
    // the two assignments, so showing it to measure it cannot flash.
    const wasHidden = more.hidden;
    more.hidden = false;
    const measured = more.getBoundingClientRect().width;
    if (measured > 0) this.moreWidth = measured + columnGap(strip);
    more.hidden = wasHidden;

    const available =
      mode === 'menu'
        ? strip.getBoundingClientRect().width - horizontalPadding(strip) - horizontalPadding(list)
        : Infinity;
    const visible = new Set(
      fitTabs({
        widths: tabs.map((tab) => this.widths.get(tab) ?? 0),
        available,
        moreWidth: this.moreWidth,
        gap: columnGap(list),
        maxVisible,
        selected: selectedTab ? tabs.indexOf(selectedTab) : -1,
      }),
    );

    const overflowed: HTMLElement[] = [];
    tabs.forEach((tab, index) => {
      const inStrip = visible.has(index);
      this.place(tab, inStrip, stripSlot);
      if (!inStrip) overflowed.push(tab);
    });
    more.hidden = overflowed.length === 0;
    return overflowed;
  }

  /**
   * Scrolls the strip, and only the strip, by as little as brings the selected
   * tab into view. `scrollIntoView` would scroll the page as well.
   *
   * Only when the selected tab or the strip's size has changed since the last
   * time. Once per selection was not enough: the first layout comes before the
   * fonts and the stylesheet have settled, when everything may still fit, and
   * the strip then never scrolled at all. Every layout was too much: a reader
   * who had scrolled the strip was pulled back by any refresh.
   */
  reveal(list: HTMLElement, tab: HTMLElement | undefined) {
    if (!tab || !isInStrip(tab)) return;
    const listRect = list.getBoundingClientRect();
    const tabRect = tab.getBoundingClientRect();
    if (listRect.width === 0) return;
    const geometry = `${list.clientWidth}/${list.scrollWidth}`;
    if (tab === this.revealedTab && geometry === this.revealedGeometry) return;
    this.revealedTab = tab;
    this.revealedGeometry = geometry;
    if (tabRect.left < listRect.left) list.scrollLeft -= listRect.left - tabRect.left;
    else if (tabRect.right > listRect.right) list.scrollLeft += tabRect.right - listRect.right;
  }

  private place(tab: HTMLElement, inStrip: boolean, stripSlot: string | null) {
    const next = inStrip ? stripSlot : OVERFLOW_SLOT;
    if (tab.getAttribute('slot') === next) return;
    if (next === null) tab.removeAttribute('slot');
    else tab.setAttribute('slot', next);
  }
}
