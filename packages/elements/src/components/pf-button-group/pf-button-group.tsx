import { formatValueList, parseValueList, toggleValueInList } from '@pitchfork-ui/core';
import {
  AttachInternals,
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

import { controlAriaLabel } from '../../control-label';
import { anchorValidity, applyControlValidity, groupAnchor } from '../../form-validity';
import { hostReferences, observeHostNaming, referTo } from '../../host-references';
import { fieldDescription } from '../../field-description';

/**
 * A row of joined toggle buttons: pick one, or several. With a `label` it is a
 * form field like `pf-select`, and with a `name` it submits like one.
 *
 * The group owns the selection, because "one at a time" is not a thing a
 * button can decide for itself — the same division as `pf-radio-group`. Each
 * `pf-button-group-item` renders a real `<button>` in its own shadow root, so
 * every one of them is an ordinary tab stop: a group of toggle buttons is not
 * a roving-tabindex pattern, unlike a toolbar or a tab strip.
 *
 * `value` is one comma-separated string, because that is what an attribute
 * can carry; `pfSelectionChange` also reports the parsed array, which is what a
 * framework consumer usually wants. In `multiple` mode the form receives one
 * entry per chosen value under the one `name`, as a native `multiple` select
 * submits.
 *
 * The `group` role is on the outlined row inside the shadow root, not on the
 * host, because the label, description and error live in that shadow root and
 * an IDREF from the light-DOM host into it resolves to nothing. From the row
 * all three references are same-root. Without a `label`, an `aria-label` on
 * the host is copied onto the row, and an `aria-labelledby` on the host names
 * it by element reference. An `aria-describedby` on the host joins the row's
 * own description and error. All three follow the attribute when it changes.
 *
 * @slot - the `pf-button-group-item` children.
 * @part field - the wrapper around label, buttons, description and error.
 * @part label - the field's label.
 * @part group - the outlined row the buttons are slotted into.
 * @part description - the hint text, above or below the control.
 * @part error - the error message below the buttons.
 */
@Component({
  tag: 'pf-button-group',
  styleUrl: 'pf-button-group.css',
  formAssociated: true,
  shadow: true,
})
export class PfButtonGroup {
  @Element() el!: HTMLElement;

  @AttachInternals() internals!: ElementInternals;

  /**
   * Submitted under this name. Reflected, because a form-associated element
   * takes a plain value's submission name from the attribute.
   */
  @Prop({ reflect: true }) name?: string;

  /** The chosen value, or values, as one comma-separated string. */
  @Prop({ mutable: true, reflect: true }) value = '';

  /** Allow several at once. Reflected for the stylesheet. */
  @Prop({ reflect: true }) multiple = false;

  /** Disable every button. Reflected, and pushed down. */
  @Prop({ reflect: true }) disabled = false;

  /** The field's label, which also names the group. */
  @Prop() label?: string;

  /** Hint text for the control. `descriptionPlacement` says where it goes. */
  @Prop() description?: string;

  /**
   * Where the description goes: `below` the control (the default), or `above`
   * it, between the label and the control. An error stays below, and either
   * way the control is described by it.
   */
  @Prop({ reflect: true }) descriptionPlacement: 'above' | 'below' = 'below';

  /** Error message. Its presence is what marks the field invalid. */
  @Prop() error?: string;

  /** Nothing chosen is a constraint failure. Reflected for the stylesheet. */
  @Prop({ reflect: true }) required = false;

  /** Fires when the selection changes, however it was changed. */
  @Event({ bubbles: false }) pfSelectionChange!: EventEmitter<{ value: string; values: string[] }>;

  /**
   * Whether the platform says this control is disabled — by its own
   * `disabled` or by an enclosing `<fieldset disabled>`. Without it the host
   * drops out of the submission while every button inside stays usable.
   */
  @State() formDisabled = false;

  /**
   * Bumped when the host's `aria-label`, `aria-labelledby` or
   * `aria-describedby` changes, or the host is reconnected, so the row
   * re-renders with what they now say.
   */
  @State() hostNaming = 0;

  /** The value a form reset restores, which is the initial attribute. */
  private initialValue = '';

  private stopObservingNaming?: () => void;

  private loaded = false;

  connectedCallback() {
    this.stopObservingNaming = observeHostNaming(this.el, () => (this.hostNaming += 1));
    // Attributes changed while it was out of the document went unobserved.
    if (this.loaded) this.hostNaming += 1;
  }

  disconnectedCallback() {
    this.stopObservingNaming?.();
    this.stopObservingNaming = undefined;
  }

  /** The light DOM is readable here, so first paint is already right. */
  componentWillLoad() {
    this.initialValue = this.value;
    this.sync();
    this.syncFormState();
  }

  componentDidLoad() {
    this.loaded = true;
    this.sync();
  }

  @Watch('value')
  @Watch('multiple')
  @Watch('disabled')
  @Watch('formDisabled')
  handleStateChange() {
    this.sync();
  }

  /*
   * `name` is watched because in `multiple` mode it is built into a FormData,
   * which ignores the attribute — so a name assigned after load would
   * otherwise never reach the submission.
   */
  @Watch('name')
  @Watch('value')
  @Watch('multiple')
  @Watch('error')
  @Watch('required')
  syncFormState() {
    const chosen = this.chosen;

    if (chosen.length === 0) {
      // Absent from the submission, as a native control with nothing chosen.
      this.internals.setFormValue(null);
    } else if (this.multiple) {
      if (this.name) {
        const data = new FormData();
        for (const value of chosen) data.append(this.name, value);
        this.internals.setFormValue(data);
      } else {
        this.internals.setFormValue(null);
      }
    } else {
      this.internals.setFormValue(chosen[0]);
    }

    applyControlValidity(
      this.internals,
      chosen.length > 0,
      this.required,
      this.error,
      this.validationAnchor,
    );
  }

  /** Re-reads the children, for a consumer who changed one through a property. */
  @Method()
  async refresh() {
    this.sync();
  }

  /** A form-associated custom element does not inherit this. */
  @Method()
  async checkValidity(): Promise<boolean> {
    return this.internals.checkValidity();
  }

  /** As `checkValidity`, but also shows the browser's validation message. */
  @Method()
  async reportValidity(): Promise<boolean> {
    return this.internals.reportValidity();
  }

  /** The message explaining why the field is invalid, or an empty string. */
  @Method()
  async getValidationMessage(): Promise<string> {
    return this.internals.validationMessage;
  }

  /** A reset restores the choice the group started with. */
  formResetCallback() {
    this.value = this.initialValue;
  }

  formDisabledCallback(disabled: boolean) {
    this.formDisabled = disabled;
  }

  private get controlDisabled() {
    return this.disabled || this.formDisabled;
  }

  /** Direct children only: a nested group owns its own buttons. */
  private get items(): HTMLElement[] {
    return Array.from(this.el.querySelectorAll<HTMLElement>('pf-button-group-item')).filter(
      (item) => item.parentElement === this.el,
    );
  }

  private get chosen(): string[] {
    return parseValueList(this.value);
  }

  /**
   * The property if the item has upgraded, the attribute if it has not:
   * `componentWillLoad` can run before a child parsed from HTML upgrades.
   */
  private itemValue(item: HTMLElement) {
    return (item as HTMLElement & { value?: string }).value ?? item.getAttribute('value') ?? '';
  }

  private sync() {
    const chosen = this.chosen;

    for (const item of this.items) {
      const node = item as HTMLElement & { selected: boolean; groupDisabled: boolean };
      node.selected = chosen.includes(this.itemValue(item));
      /*
       * The group's disabled state goes to a prop of its own, not to the
       * item's `disabled`: that one is the consumer's, and overwriting it
       * would lose a button they had disabled on its own — and un-disable it
       * the moment the group was enabled again.
       */
      node.groupDisabled = this.controlDisabled;
    }

    // The children changed without this element rendering, so the anchor
    // has to follow here as well as after a render.
    anchorValidity(this.internals, this.validationAnchor);
  }

  /**
   * What the browser focuses, and points its message at, on a refused
   * submit: the pressed button, or the first enabled one. The host itself
   * cannot take focus, and without an anchor the submit was refused in
   * silence.
   */
  private get validationAnchor() {
    const chosen = this.chosen;
    return groupAnchor(
      this.items,
      (item) => chosen.includes(this.itemValue(item)),
      (item) =>
        this.controlDisabled || Boolean((item as HTMLElement & { disabled?: boolean }).disabled),
      (item) => item.shadowRoot?.querySelector<HTMLElement>('button'),
    );
  }

  componentDidRender() {
    this.referToNames();
    anchorValidity(this.internals, this.validationAnchor);
  }

  /**
   * Names and describes the row by element, which is the only way it can
   * reach a consumer's own nodes outside the shadow root. Its own nodes go the
   * same way so the two lists cannot fight: an `aria-describedby` attribute
   * rendered from JSX would clear the references each time it changed.
   */
  private referToNames() {
    const root = this.el.shadowRoot;
    const row = root?.querySelector<HTMLElement>('.group');
    if (!root || !row) return;
    const own = (ids: string[]) =>
      ids.map((id) => root.getElementById(id)).filter((el): el is HTMLElement => el !== null);
    const names = this.label ? own(['label']) : hostReferences(this.el, 'aria-labelledby');
    const notes = [
      ...own(['required', 'description']),
      ...hostReferences(this.el, 'aria-describedby'),
      ...own(['error']),
    ];
    referTo(row, names, notes);
  }

  /**
   * A button asking to be chosen. The group decides, because in single mode
   * the answer depends on what else is chosen.
   */
  @Listen('pfButtonGroupSelect')
  handleSelect(event: CustomEvent<{ value: string }>) {
    event.stopPropagation();
    if (this.controlDisabled) return;

    const item = this.items.find((candidate) => this.itemValue(candidate) === event.detail.value);
    if (!item || (item as HTMLElement & { disabled?: boolean }).disabled) return;

    const next = this.multiple
      ? toggleValueInList(this.chosen, event.detail.value)
      : [event.detail.value];

    this.value = formatValueList(next);
    this.sync();
    this.pfSelectionChange.emit({ value: this.value, values: next });
  }

  render() {
    return (
      <Host>
        <div class="field" part="field">
          {this.label && (
            <span class="label" part="label" id="label">
              {this.label}
              {this.required && (
                <span class="required" aria-hidden="true">
                  *
                </span>
              )}
            </span>
          )}
          {fieldDescription(this.description, this.descriptionPlacement, 'above')}
          {/*
           * `aria-required` and `aria-invalid` are not supported on the group
           * role, so both reach a reader through the description instead: the
           * error is in it, and so is this word. A hidden node still counts
           * when it is referenced, so it needs no visually-hidden styling,
           * and the asterisk beside the label stays aria-hidden.
           */}
          {this.required && (
            <span id="required" hidden>
              Required
            </span>
          )}
          <div
            class={{ group: true, 'group--invalid': Boolean(this.error) }}
            part="group"
            role="group"
            aria-label={controlAriaLabel(this.el, this.label)}
          >
            <slot onSlotchange={() => this.refresh()} />
          </div>
          {fieldDescription(this.description, this.descriptionPlacement, 'below')}
          {this.error && (
            <p class="error" part="error" id="error">
              {this.error}
            </p>
          )}
        </div>
      </Host>
    );
  }
}
