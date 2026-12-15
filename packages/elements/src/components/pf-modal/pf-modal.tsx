import { getFocusableElements, lockPageScroll } from '@pitchfork-ui/core';

import {
  Component,
  Element,
  Event,
  EventEmitter,
  forceUpdate,
  h,
  Host,
  Listen,
  Method,
  Prop,
  Watch,
} from '@stencil/core';

export type PfModalSize = 'sm' | 'md' | 'lg';

/**
 * A modal dialog.
 *
 * A native `<dialog>` opened with `showModal()`, which from inside a shadow
 * root gives the focus trap, Escape and the backdrop for nothing — all
 * measured: focus cannot be taken by a light-DOM button, and a real Escape
 * fires `cancel` then `close`. So `trapFocus` from core is not needed here,
 * unlike in the React component.
 *
 * The one part of `showModal()` that cannot be relied on is where it puts
 * focus, and the gap is exactly the case every framework consumer is in. See
 * `showDialog` below.
 *
 * What `showModal()` does *not* do is lock page scroll — measured: a real
 * wheel still scrolled the page behind an open modal — so this element locks
 * it, exactly as the React component does.
 *
 * `alert` makes it an alert dialog — a confirmation that interrupts, such as
 * "Delete this project?". The dialog takes `role="alertdialog"`, is described
 * by its `pf-modal-body` as well as named by its header, and ignores a click
 * on the overlay, since a stray click should not answer the question. Escape
 * still cancels, which the ARIA pattern allows; add `dismissable="false"` to
 * insist on a choice.
 *
 * Give the `pf-modal-header` a `heading` and a `description` and the dialog
 * is named by the first and described by the second, so a reader hears the
 * title and then the question as it opens. An alert dialog is described by
 * the header's description and its body together.
 *
 * @slot - the modal's sections, usually `pf-modal-header`, `pf-modal-body` and
 * `pf-modal-footer`.
 * @part dialog - the native dialog, which is also the overlay.
 * @part panel - the bordered box the content sits in.
 * @part close - the close button.
 */
@Component({
  tag: 'pf-modal',
  styleUrl: 'pf-modal.css',
  shadow: true,
})
export class PfModal {
  @Element() el!: HTMLElement;

  /** Whether the modal is showing. Reflected so the stylesheet can select on it. */
  @Prop({ mutable: true, reflect: true }) open = false;

  /** Panel width. Reflected so the stylesheet can select on it. */
  @Prop({ reflect: true }) size: PfModalSize = 'md';

  /**
   * Accessible name. Without it the dialog is named by its `pf-modal-header`'s
   * heading, or by the whole header when it has none: by element reference
   * where the browser has ARIA element reflection, which can point out of a
   * shadow root where an IDREF cannot, and by a copy of the text where it does
   * not or where the text is an attribute. With neither, the dialog is unnamed --
   * better than the old fallback, which was every word in the modal run
   * together ("Delete project This cannot be undone. Cancel Delete") and which
   * went stale when the content changed.
   */
  @Prop() label?: string;

  /** Close on Escape or a click on the overlay. Defaults to true. */
  @Prop() dismissable = true;

  /** Render the corner close button. Defaults to true. */
  @Prop() showCloseButton = true;

  /** An alert dialog: a confirmation that needs an answer. Reflected for the stylesheet. */
  @Prop({ reflect: true }) alert = false;

  /** Fires whenever the modal opens or closes, whoever caused it. */
  @Event({ bubbles: false }) pfOpenChange!: EventEmitter<{ open: boolean }>;

  /**
   * Releases the page-scroll lock, or null when this modal does not hold it.
   * The lock is core's and reference-counted, so a slideout opening over a
   * modal cannot leave the page unscrollable.
   */
  private releaseScroll: (() => void) | null = null;

  /** Watches the modal's own light DOM for edits the copied text depends on. */
  private contentObserver?: MutationObserver;

  connectedCallback() {
    this.watchContent();
  }

  componentDidLoad() {
    if (this.open) this.showDialog();
  }

  disconnectedCallback() {
    // A modal removed while open would otherwise leave the page unscrollable.
    this.unlockScroll();
    this.contentObserver?.disconnect();
    this.contentObserver = undefined;
  }

  /**
   * Text copied onto the dialog goes stale when the text it came from is
   * edited, and nothing else says so: an edit inside an already-assigned node
   * fires no `slotchange`, and a `pf-modal-body` announces nothing. An alert
   * whose header description is an attribute copies its body, so editing the
   * question left the old one announced. References follow edits by
   * themselves, so this renders again only when a copy would change -- the
   * pattern `pf-tooltip` uses for the same reason.
   */
  private watchContent() {
    if (typeof MutationObserver === 'undefined' || this.contentObserver) return;
    this.contentObserver = new MutationObserver(() => {
      const dialog = this.dialog;
      if (!dialog) return;
      const { label, description } = this.accessibility();
      if (
        (label ?? null) !== dialog.getAttribute('aria-label') ||
        (description ?? null) !== dialog.getAttribute('aria-description')
      ) {
        forceUpdate(this);
      }
    });
    this.contentObserver.observe(this.el, {
      characterData: true,
      childList: true,
      subtree: true,
    });
  }

  /** Opens the modal. */
  @Method()
  async show(): Promise<void> {
    this.open = true;
  }

  /** Closes the modal. */
  @Method()
  async hide(): Promise<void> {
    this.open = false;
  }

  /**
   * The one place a state change is announced, whatever caused it: `show()`,
   * the close button, Escape, an overlay click, or a consumer writing the prop.
   *
   * The first version emitted from the `close` handler alone, which fired for
   * every close and for no open — caught by its own test. A consumer mirroring
   * this value back sets `open` to what it already is, which Stencil does not
   * treat as a change, so there is no loop.
   */
  @Watch('open')
  syncOpen(next: boolean, previous: boolean) {
    if (next) this.showDialog();
    else this.closeDialog();
    if (next !== previous) this.pfOpenChange.emit({ open: next });
  }

  private get dialog() {
    return this.el.shadowRoot?.querySelector('dialog') ?? null;
  }

  private lockScroll() {
    if (this.releaseScroll) return;
    this.releaseScroll = lockPageScroll();
  }

  private unlockScroll() {
    this.releaseScroll?.();
    this.releaseScroll = null;
  }

  /**
   * Opens the dialog, and makes sure focus actually went into it.
   *
   * `showModal()` focuses the dialog or its first focusable descendant — but
   * **not** when light-DOM children were appended in the same task as the
   * open. Measured in Chromium with no framework involved: append the three
   * `pf-modal-*` sections to a long-mounted `pf-modal` and set `open` in the
   * same task, and the dialog opens with `document.activeElement` still on
   * `<body>` and `:focus-within` false. Leave one frame between the two and
   * focus lands inside; mount the element with its children and `open`
   * already set and focus lands inside. So it is the append racing the open,
   * and the flattened tree `showModal()`'s focusing steps read.
   *
   * That race is not an edge case: React, Angular and Vue all commit a
   * modal's content and its `open` in one go, so every framework consumer got
   * an open modal with focus outside it and nothing to say so — the page is
   * still inert, so the only symptom is that a reader is not taken to the
   * dialog and the first Tab is needed. Porting `apps/demo` is what found it.
   *
   * What the trace shows, with element identity and a `MutationObserver` on
   * the shadow root: `showModal()` **does** focus, onto `div[part=panel]`,
   * and one frame later a `focusout` with `relatedTarget: null` drops it,
   * with nothing removed from the shadow root. That is Chromium's focus
   * fixup running once the appended children are assigned to the slot and
   * finding the panel is no longer a valid target -- so it is not a render
   * that loses focus, and re-asserting after a render does not catch it
   * (measured: `componentDidRender` alone changes nothing here).
   *
   * So the dialog watches for exactly that: a `focusout` that goes nowhere
   * while the modal is open puts focus back. `requestAnimationFrame` after
   * `showModal()` covers the case where focus never arrived at all, and
   * `componentDidRender` covers a render that discards the focused node. All
   * three are the same guarded call, and the `:focus-within` guard makes it a
   * no-op whenever focus is already inside -- so none of them moves focus
   * that the platform or a consumer placed.
   */
  private showDialog() {
    const dialog = this.dialog;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    this.lockScroll();
    requestAnimationFrame(() => this.ensureFocusInside());
  }

  componentDidRender() {
    this.syncLabelledBy();
    this.ensureFocusInside();
  }

  /**
   * Focus left the dialog for nothing while it is open, which the platform
   * does when its focus fixup runs after the slotted content changes.
   *
   * `relatedTarget` is the test: a Tab or a click inside names where focus
   * went, and a modal dialog means it cannot have gone outside. The window
   * losing focus also reports null, hence the `document.hasFocus()` guard --
   * without it, switching tabs would pull focus back on return.
   */
  private onFocusOut = (event: FocusEvent) => {
    if (!this.open || event.relatedTarget) return;
    requestAnimationFrame(() => {
      if (document.hasFocus()) this.ensureFocusInside();
    });
  };

  /** Focus inside the open dialog, unless it is already there. */
  private ensureFocusInside() {
    const dialog = this.dialog;
    if (!this.open || !dialog?.isConnected || !dialog.open) return;
    if (dialog.matches(':focus-within')) return;
    const [first] = getFocusableElements(dialog);
    (first ?? dialog).focus();
  }

  private closeDialog() {
    const dialog = this.dialog;
    this.unlockScroll();
    if (dialog?.open) dialog.close();
  }

  /** Fires on Escape. Blocking it is how a non-dismissable modal stays put. */
  private onCancel = (event: Event) => {
    if (!this.dismissable) {
      event.preventDefault();
      return;
    }
    // Let it close; `close` does the state mirroring.
  };

  /**
   * Mirrors a close the browser made — Escape, or the dialog being closed by
   * anything other than this element — back into `open`, which then announces
   * it through the watch above.
   */
  private onClose = () => {
    this.unlockScroll();
    if (this.open) this.open = false;
  };

  /**
   * A click on the dialog element itself is a click on the overlay: the panel
   * is an inner box, so anything landing on the dialog missed the content.
   */
  private onDialogClick = (event: MouseEvent) => {
    if (!this.dismissable || this.alert || event.target !== this.dialog) return;
    this.open = false;
  };

  /** A slotted section, found by walking children (the mock DOM has no `:scope`). */
  private child(tag: string): HTMLElement | null {
    for (const child of Array.from(this.el.children)) {
      if (child.tagName.toLowerCase() === tag) return child as HTMLElement;
    }
    return null;
  }

  private get header(): HTMLElement | null {
    return this.child('pf-modal-header');
  }

  /**
   * The header changed its heading or description: render again, so the
   * copies are current, and `componentDidRender` re-points the references.
   */
  @Listen('pfModalHeaderChange')
  onHeaderChange() {
    forceUpdate(this);
  }

  /**
   * Asked of the prototype rather than of the dialog, so the first render
   * -- before the dialog exists -- already knows, and does not write a copy
   * that only a later render would take away.
   */
  private supportsElementReflection() {
    return typeof HTMLElement !== 'undefined' && 'ariaLabelledByElements' in HTMLElement.prototype;
  }

  /**
   * What names and describes the dialog: element references where they can
   * reach, text copies where they cannot.
   *
   * A reference can point at the modal's own light DOM — the header, and
   * anything slotted into the header's `heading` or `description` — because
   * that tree is an ancestor of the dialog's. It cannot point into the
   * header's shadow root, which is where an attribute's text is drawn:
   * measured in Chromium, such a reference reads back empty and leaves the
   * dialog unnamed. So an attribute is copied, as `aria-label` or
   * `aria-description`. Pointing at the whole header is the last resort,
   * because the name it gives includes the description — measured too.
   *
   * Chromium uses `aria-describedby` instead of `aria-description` when both
   * are present, so the description is all references or all copied text:
   * an alert dialog whose header description is an attribute copies its
   * body's text alongside it rather than losing one of the two.
   */
  private accessibility() {
    const reflection = this.supportsElementReflection();
    const header = this.header as (HTMLElement & { heading?: string; description?: string }) | null;
    // Every child in the slot, in source order: a slot draws them all, so a
    // heading split across two spans is named by both.
    const slotted = (name: string): HTMLElement[] =>
      header
        ? (Array.from(header.children).filter(
            (child) => child.getAttribute('slot') === name,
          ) as HTMLElement[])
        : [];
    // Neither prop reflects, so once the header has upgraded its property is
    // the answer: a cleared property leaves the attribute it was loaded with
    // in place, and reading that would announce a line no longer drawn.
    const attribute = (name: 'heading' | 'description') => {
      if (!header) return undefined;
      if (name in header) return header[name] || undefined;
      return header.getAttribute(name) ?? undefined;
    };
    const text = (elements: Element[]) =>
      elements
        .map((element) => element.textContent?.trim() ?? '')
        .filter(Boolean)
        .join(' ') || undefined;

    let label: string | undefined;
    let labelledBy: Element[] | null = null;
    const headingElements = slotted('heading');
    const headingText = attribute('heading');
    if (this.label) {
      label = this.label;
    } else if (headingElements.length > 0) {
      if (reflection) labelledBy = headingElements;
      else label = text(headingElements);
    } else if (headingText) {
      label = headingText;
    } else if (header) {
      if (reflection) labelledBy = [header];
      else label = text([header]);
    }

    const descriptionElements = slotted('description');
    const descriptionText = attribute('description');
    const body = this.alert ? this.child('pf-modal-body') : null;
    const references: Element[] = [];
    const copies: string[] = [];
    if (descriptionElements.length > 0 && reflection) references.push(...descriptionElements);
    else if (descriptionElements.length > 0) copies.push(text(descriptionElements) ?? '');
    else if (descriptionText) copies.push(descriptionText);
    if (body) {
      if (reflection && copies.length === 0) references.push(body);
      else copies.push(text([body]) ?? '');
    }
    const description = copies.filter(Boolean).join(' ') || undefined;

    return {
      label,
      labelledBy,
      describedBy: references.length > 0 ? references : null,
      description,
    };
  }

  /**
   * Points the dialog at its heading and description by reference, which
   * stays current by itself -- and, for an alert, at its body as well, which
   * is what a reader hears straight after the name.
   */
  @Watch('alert')
  syncLabelledBy() {
    const dialog = this.dialog as
      | (HTMLDialogElement & {
          ariaLabelledByElements: Element[] | null;
          ariaDescribedByElements: Element[] | null;
        })
      | null;
    if (!dialog || !this.supportsElementReflection()) return;
    const { labelledBy, describedBy } = this.accessibility();
    dialog.ariaLabelledByElements = labelledBy;
    dialog.ariaDescribedByElements = describedBy;
  }

  render() {
    const accessibility = this.accessibility();
    return (
      <Host>
        <dialog
          part="dialog"
          class="dialog"
          role={this.alert ? 'alertdialog' : undefined}
          aria-label={accessibility.label}
          aria-description={accessibility.description}
          onCancel={this.onCancel}
          onFocusout={this.onFocusOut}
          onClose={this.onClose}
          onClick={this.onDialogClick}
        >
          <div class="panel" part="panel">
            {this.showCloseButton && (
              <button
                class="close"
                part="close"
                type="button"
                aria-label="Close"
                onClick={() => this.hide()}
              >
                <svg
                  viewBox="0 0 16 16"
                  width="16"
                  height="16"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path
                    d="M4 4l8 8M12 4l-8 8"
                    stroke="currentColor"
                    stroke-width="1.6"
                    stroke-linecap="round"
                    fill="none"
                  />
                </svg>
              </button>
            )}
            {/* A header slotted in or out later: render, so the copies follow, and the render re-points the references. */}
            <slot onSlotchange={() => forceUpdate(this)} />
          </div>
        </dialog>
      </Host>
    );
  }
}
