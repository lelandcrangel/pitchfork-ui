import { Component, Element, h, Host, Prop, State } from '@stencil/core';

/**
 * The top section of a `pf-card`, separated from what follows by a rule.
 *
 * Most card headers are a title and a muted line under it, so the element
 * draws both: `heading` and `description` as attributes for plain text, or
 * the `heading` and `description` slots when the text needs markup, such as
 * a link or an icon. A slot wins over its attribute. Anything else goes in
 * the default slot, below the two, exactly as it did before they existed.
 *
 * The heading is a real heading, at level 3 unless `heading-level` says
 * otherwise, so a reader can move between cards by heading. Slot phrasing
 * content into the `heading` slot, not another heading: it is already inside
 * one.
 *
 * The heading and description take no room when they are empty, and the
 * default slot has no box of its own, so a header written before they
 * existed lays out exactly as it did.
 *
 * @slot - anything else, below the heading and description.
 * @slot heading - the title, used instead of the `heading` attribute.
 * @slot description - the line below the title, used instead of the `description` attribute.
 * @part text - the box holding the heading and the description.
 * @part heading - the heading.
 * @part description - the description's box.
 */
@Component({
  tag: 'pf-card-header',
  styleUrl: 'pf-card-header.css',
  shadow: true,
})
export class PfCardHeader {
  @Element() el!: HTMLElement;

  /** The card's title, as plain text. A slotted `heading` is used instead. */
  @Prop() heading?: string;

  /** A muted line below the title. A slotted `description` is used instead. */
  @Prop() description?: string;

  /**
   * The heading's level. Written as an inline union rather than an imported
   * alias, so Stencil turns `heading-level="2"` into the number 2.
   */
  @Prop() headingLevel: 2 | 3 | 4 | 5 | 6 = 3;

  /** Which of the boxes have slotted content, read from the light DOM. */
  @State() slotted = { heading: false, description: false, body: false };

  /** The light DOM is readable here, so first paint is already right. */
  componentWillLoad() {
    this.read();
  }

  private read = () => {
    let heading = false;
    let description = false;
    let body = false;
    for (const node of Array.from(this.el.childNodes)) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const slot = (node as Element).getAttribute('slot');
        if (slot === 'heading') heading = true;
        else if (slot === 'description') description = true;
        else if (!slot) body = true;
      } else if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
        body = true;
      }
    }
    const previous = this.slotted;
    if (
      previous.heading !== heading ||
      previous.description !== description ||
      previous.body !== body
    ) {
      this.slotted = { heading, description, body };
    }
  };

  /** Clamped, and coerced in case the property was set to a string. */
  private get level() {
    const level = Math.round(Number(this.headingLevel));
    return level >= 2 && level <= 6 ? level : 3;
  }

  render() {
    const Heading = `h${this.level}` as 'h3';
    const hasHeading = this.slotted.heading || Boolean(this.heading);
    const hasDescription = this.slotted.description || Boolean(this.description);

    return (
      <Host>
        {/*
          Every box stays in the tree when empty: a slot that is not rendered
          never fires `slotchange`, so content added later would stay
          invisible for good. The default slot has no box of its own, so a
          header that uses only it lays out exactly as it did before the
          heading and description existed.
        */}
        <div
          class={{
            text: true,
            empty: !hasHeading && !hasDescription,
            'before-body': this.slotted.body,
          }}
          part="text"
        >
          <Heading class={{ heading: true, empty: !hasHeading }} part="heading">
            <slot name="heading" onSlotchange={this.read}>
              {this.heading}
            </slot>
          </Heading>
          <div class={{ description: true, empty: !hasDescription }} part="description">
            <slot name="description" onSlotchange={this.read}>
              {this.description}
            </slot>
          </div>
        </div>
        <slot onSlotchange={this.read} />
      </Host>
    );
  }
}
