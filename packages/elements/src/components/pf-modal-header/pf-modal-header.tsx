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

/**
 * The header section of a `pf-modal`.
 *
 * A separate element rather than a named slot, for the reason `pf-card` gives:
 * a named slot would need emptiness detection or leave a padded, bordered
 * strip when nothing was slotted into it.
 *
 * Most dialogs open with a title and a line saying what is being asked, so
 * the element draws both: `heading` and `description` as attributes for
 * plain text, or the `heading` and `description` slots when the text needs
 * markup. A slot wins over its attribute. Anything else goes in the default
 * slot, below the two, exactly as it did before they existed.
 *
 * The modal reads them too. The heading **names** the dialog and the
 * description **describes** it, so a reader hears the title and then the
 * question when the dialog opens — rather than the whole header run
 * together as the name, which is what pointing at the header gives. Slotted
 * content is referenced, so it stays current by itself; an attribute's text
 * lives in this element's shadow root, which no reference from the modal can
 * reach (measured: it reads back empty), so the modal copies it instead.
 * Without either, the dialog is named by the whole header as before.
 *
 * The heading is an `h2`. Slot phrasing content into the `heading` slot, not
 * another heading: it is already inside one.
 *
 * @slot - anything else, below the heading and description.
 * @slot heading - the title, used instead of the `heading` attribute.
 * @slot description - the line below the title, used instead of the `description` attribute.
 * @part text - the box holding the heading and the description.
 * @part heading - the heading.
 * @part description - the description's box.
 */
@Component({
  tag: 'pf-modal-header',
  styleUrl: 'pf-modal-header.css',
  shadow: true,
})
export class PfModalHeader {
  @Element() el!: HTMLElement;

  /** The dialog's title, as plain text. A slotted `heading` is used instead. */
  @Prop() heading?: string;

  /** A muted line below the title. A slotted `description` is used instead. */
  @Prop() description?: string;

  /**
   * Tells the modal its name or description may have changed.
   *
   * The modal reads the heading and description when it renders, and nothing
   * else would tell it that a framework had set `heading` as a property or
   * slotted a description later: a property change makes no attribute
   * change, and a `slotchange` here is not composed, so the modal's own slot
   * never hears it.
   */
  @Event() pfModalHeaderChange!: EventEmitter<void>;

  /** Which of the boxes have slotted content, read from the light DOM. */
  @State() slotted = { heading: false, description: false, body: false };

  /** The light DOM is readable here, so first paint is already right. */
  componentWillLoad() {
    this.read();
  }

  @Watch('heading')
  @Watch('description')
  announce() {
    this.pfModalHeaderChange.emit();
  }

  private onSlotchange = () => {
    this.read();
    this.announce();
  };

  private read() {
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
  }

  render() {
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
          <h2 class={{ heading: true, empty: !hasHeading }} part="heading">
            <slot name="heading" onSlotchange={this.onSlotchange}>
              {this.heading}
            </slot>
          </h2>
          <div class={{ description: true, empty: !hasDescription }} part="description">
            <slot name="description" onSlotchange={this.onSlotchange}>
              {this.description}
            </slot>
          </div>
        </div>
        <slot onSlotchange={this.onSlotchange} />
      </Host>
    );
  }
}
