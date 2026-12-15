import {
  Component,
  Element,
  Event,
  EventEmitter,
  h,
  Host,
  Prop,
  State,
  Watch,
} from '@stencil/core';

import type { PfTabsSize, PfTabsVariant } from '../pf-tabs/pf-tabs';

export type PfNavTabPlacement = 'start' | 'end';

/**
 * One link in a `pf-nav-tabs` strip.
 *
 * With an `href` it renders an anchor, marked `aria-current="page"` when the
 * group resolves it as the current page. Without one it renders a box, which
 * is how a framework's router is used: slot your router's own link in (an
 * `<a routerLink>`, or the anchor a `<Link>` renders). The tab then marks
 * that anchor `aria-current="page"` itself, and stretches it over the whole
 * tab, so the tab is one click target and one tab stop either way.
 *
 * `currentPage`, `variant`, `size` and `fullWidth` are the group's to set. A
 * consumer asks with `current`; the group resolves every tab with core's
 * rule and writes the answer to `currentPage`. The two are kept apart for the
 * reason `pf-nav-item` keeps them apart: a group that wrote its answer back
 * to `current` would leave the mark behind on a tab the consumer had not
 * marked.
 *
 * A disabled tab renders no anchor, because an anchor has no disabled state:
 * `aria-disabled` alone leaves it focusable and clickable. That covers an
 * `href` tab; a slotted router link is the consumer's own element, so leave
 * it out rather than disabling the tab around it.
 *
 * @slot - the tab's label, or your router's link holding it.
 * @part tab - the link, or the box standing in for one.
 * @part label - the label's box.
 * @part icon - the decorative icon, when `icon` is set.
 * @part count - the count badge, when `count` is set.
 */
@Component({
  tag: 'pf-nav-tab',
  styleUrl: 'pf-nav-tab.css',
  shadow: true,
})
export class PfNavTab {
  @Element() el!: HTMLElement;

  /** Where the tab goes. Reflected; a consumer's stylesheet reads it. */
  @Prop({ reflect: true }) href?: string;

  /** Opens elsewhere, as on a plain anchor. Ignored without an `href`. */
  @Prop() target?: string;

  /** Goes on the anchor as-is. Ignored without an `href`. */
  @Prop() rel?: string;

  /**
   * Set it on the tab for the page being shown. The asking half: the group
   * resolves it and writes the answer to `currentPage`, which is what renders
   * `aria-current`.
   */
  @Prop({ reflect: true }) current = false;

  /** Set by the group: the resolved current page. Reflected for the stylesheet. */
  @Prop({ mutable: true, reflect: true }) currentPage = false;

  /** Takes the tab out of the navigation without removing it. Renders no anchor. */
  @Prop({ reflect: true }) disabled = false;

  /** Set by the group from its own `variant`. Reflected for the stylesheet. */
  @Prop({ mutable: true, reflect: true }) variant: PfTabsVariant = 'underline';

  /** Set by the group from its own `size`. Reflected for the stylesheet. */
  @Prop({ mutable: true, reflect: true }) size: PfTabsSize = 'md';

  /** Set by the group from its own `fullWidth`. Reflected for the stylesheet. */
  @Prop({ mutable: true, reflect: true }) fullWidth = false;

  /** A decorative icon's name, from the same registry as `pf-icon`. */
  @Prop() icon?: string;

  /** Which side of the label the icon sits on. */
  @Prop() iconPlacement: PfNavTabPlacement = 'start';

  /**
   * A count rendered as a badge beside the label. It stays in the link's
   * accessible name, so a screen reader announces it. `0` shows a zero;
   * omitting the prop shows no badge.
   */
  @Prop() count?: number;

  /** Which side of the label the count badge sits on. */
  @Prop() badgePlacement: PfNavTabPlacement = 'end';

  /** Whether a router's anchor is slotted in, which changes who carries `aria-current`. */
  @State() routed = false;

  /**
   * Tells the group the ask changed, so it can resolve again.
   *
   * The generated bindings set `current` as a property, which makes no
   * attribute change and no `slotchange`, so without this a strip resolves
   * at load and its highlight never follows the router.
   */
  @Event() pfNavTabStructure!: EventEmitter<void>;

  @Watch('current')
  handleCurrentChange() {
    this.pfNavTabStructure.emit();
  }

  componentWillLoad() {
    this.routed = this.slottedLinks.length > 0;
  }

  /**
   * Marks a slotted router link, which is in the consumer's tree, so nothing
   * in this shadow root can do it by rendering. Only the attribute this tab
   * owns is touched, and only on anchors that are its direct children.
   */
  componentDidRender() {
    for (const link of this.slottedLinks) {
      if (this.currentPage && !this.disabled) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }

  /** Direct children only, read one by one: the mock DOM cannot parse `:scope`. */
  private get slottedLinks(): HTMLAnchorElement[] {
    return Array.from(this.el.children).filter(
      (child): child is HTMLAnchorElement => child.tagName === 'A' && !child.hasAttribute('slot'),
    );
  }

  private handleSlotChange = () => {
    this.routed = this.slottedLinks.length > 0;
    this.componentDidRender();
  };

  render() {
    const icon = this.icon ? (
      <pf-icon key="icon" class="icon" part="icon" name={this.icon} aria-hidden="true"></pf-icon>
    ) : null;
    const count =
      this.count === undefined ? null : (
        <pf-badge key="count" class="count" part="count" variant="neutral">
          {this.count}
        </pf-badge>
      );
    const content = [
      this.iconPlacement === 'start' ? icon : null,
      this.badgePlacement === 'start' ? count : null,
      <span class="label" part="label">
        <slot onSlotchange={this.handleSlotChange} />
      </span>,
      this.badgePlacement === 'end' ? count : null,
      this.iconPlacement === 'end' ? icon : null,
    ];

    const current = this.currentPage && !this.disabled;
    return (
      <Host role="listitem">
        {this.href && !this.disabled ? (
          <a
            class="tab"
            part="tab"
            href={this.href}
            target={this.target}
            rel={this.rel}
            aria-current={current ? 'page' : null}
          >
            {content}
          </a>
        ) : (
          <span
            class={{ tab: true, routed: this.routed }}
            part="tab"
            /*
              A routed tab's anchor carries the mark itself; the box would
              otherwise announce a second current page that is not a link.
            */
            aria-current={current && !this.routed ? 'page' : null}
            aria-disabled={this.disabled ? 'true' : null}
          >
            {content}
          </span>
        )}
      </Host>
    );
  }
}
