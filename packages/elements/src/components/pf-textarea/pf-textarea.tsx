import { composeDescribedBy } from '@pitchfork-ui/core';
import { anchorValidity, applyControlValidity } from '../../form-validity';
import { controlAriaLabel } from '../../control-label';
import {
  AttachInternals,
  Component,
  Element,
  Event,
  EventEmitter,
  h,
  Host,
  Method,
  Prop,
  Watch,
  State,
} from '@stencil/core';
import { fieldDescription } from '../../field-description';

/**
 * A form-associated multi-line text control.
 *
 * Shares `pf-input`'s field anatomy and form wiring; the control is a
 * `<textarea>` rather than an `<input>`, so it takes `rows` and resizes.
 *
 * @part field - the wrapper around label, control and messages.
 * @part label - the label element.
 * @part textarea - the native textarea.
 * @part description - the hint text, below the control or above it.
 * @part error - the error message below the control.
 */
@Component({
  tag: 'pf-textarea',
  styleUrl: 'pf-textarea.css',
  formAssociated: true,
  shadow: { delegatesFocus: true },
})
export class PfTextarea {
  @Element() el!: HTMLElement;

  @AttachInternals() internals!: ElementInternals;

  /**
   * Submitted under this name.
   *
   * Reflected, because a form-associated custom element takes its submission
   * name from the `name` *content attribute* -- not from this property. A
   * framework wrapper that sets properties rather than attributes (the
   * generated React bindings do) would otherwise leave the control nameless
   * and absent from the submission, with every other sign of working.
   */
  @Prop({ reflect: true }) name?: string;

  /** The control's value. */
  @Prop({ mutable: true }) value = '';

  /** Visible rows. Mirrors the native attribute. */
  @Prop() rows = 4;

  /** Visible label. Rendered in the same root as the input, so `for` works. */
  @Prop() label?: string;

  /** Hint text for the control. `descriptionPlacement` says where it goes. */
  @Prop() description?: string;

  /**
   * Where the description goes: `below` the control (the default), or `above`
   * it, between the label and the control. An error stays below, and either
   * way the control is described by it.
   */
  @Prop({ reflect: true }) descriptionPlacement: 'above' | 'below' = 'below';

  /** Error message. Its presence is what marks the control invalid. */
  @Prop() error?: string;

  @Prop() placeholder?: string;

  @Prop({ reflect: true }) required = false;

  @Prop({ reflect: true }) disabled = false;

  @Prop({ reflect: true }) readonly = false;

  /** Fires on every keystroke, like the native `input` event. */
  @Event() pfInput!: EventEmitter<{ value: string }>;

  /** Fires when the value is committed, like the native `change` event. */
  @Event() pfChange!: EventEmitter<{ value: string }>;

  /**
   * The value the control had when it was created, which is what a form reset
   * restores. Captured here because `value` has been overwritten by then.
   */
  private initialValue = '';

  componentWillLoad() {
    this.initialValue = this.value ?? '';
    this.syncFormState();
  }

  @Watch('value')
  @Watch('error')
  @Watch('required')
  syncFormState() {
    this.internals.setFormValue(this.value ?? '');
    applyControlValidity(
      this.internals,
      Boolean(this.value),
      this.required,
      this.error,
      this.validationAnchor,
    );
  }

  /**
   * Whether the control currently satisfies its constraints.
   *
   * A form-associated custom element does not inherit `checkValidity` from
   * anywhere -- the spec puts it on ElementInternals, so the element has to
   * forward it or consumers cannot ask.
   */
  @Method()
  async checkValidity(): Promise<boolean> {
    return this.internals.checkValidity();
  }

  /** As `checkValidity`, but also shows the browser's validation message. */
  @Method()
  async reportValidity(): Promise<boolean> {
    return this.internals.reportValidity();
  }

  /** The message explaining why the control is invalid, or an empty string. */
  @Method()
  async getValidationMessage(): Promise<string> {
    return this.internals.validationMessage;
  }

  /**
   * A reset restores the value the control started with, not an empty string —
   * verified against a native `<input value="initial">`, which comes back to
   * "initial" rather than to "". Clearing it was a real defect: a
   * `<pf-textarea value="…">` in a form lost its value on any reset.
   */
  formResetCallback() {
    this.value = this.initialValue;
  }

  /**
   * Whether the platform says this control is disabled -- by its own
   * `disabled` or by an enclosing `<fieldset disabled>`. A native control
   * honours the fieldset; without this the host drops out of the submission
   * while the control inside stays fully usable, so input is silently lost.
   */
  @State() formDisabled = false;

  formDisabledCallback(disabled: boolean) {
    this.formDisabled = disabled;
  }

  private get controlDisabled() {
    return this.disabled || this.formDisabled;
  }

  private onInput = (event: Event) => {
    this.value = (event.target as HTMLTextAreaElement).value;
    this.pfInput.emit({ value: this.value });
  };

  private onChange = () => {
    this.pfChange.emit({ value: this.value });
  };

  /**
   * A textarea's value is its text content, not an attribute, so it cannot be
   * rendered as a JSX child without Stencil replacing that text node on every
   * keystroke. It is written through the DOM property instead, which is what
   * the browser itself does.
   *
   * Guarded on inequality: assigning the same string still moves the caret to
   * the end in some engines, which would make typing into the middle of a
   * paragraph jump the cursor away on every character.
   */
  componentDidRender() {
    anchorValidity(this.internals, this.validationAnchor);
    const control = this.el.shadowRoot?.querySelector('textarea');
    if (control && control.value !== (this.value ?? '')) {
      control.value = this.value ?? '';
    }
  }

  /** What the browser focuses, and points its message at, on a refused submit. */
  private get validationAnchor() {
    return this.el.shadowRoot?.querySelector<HTMLElement>('#input') ?? null;
  }

  render() {
    // IDs are scoped to this shadow root, so they can be literal -- the useId()
    // the React component needs has no counterpart here.
    const describedBy = composeDescribedBy(
      this.description && 'description',
      this.error && 'error',
    );

    return (
      <Host>
        <div class="field" part="field">
          {this.label && (
            <label class="label" part="label" htmlFor="input">
              {this.label}
              {this.required && (
                <span class="required" aria-hidden="true">
                  *
                </span>
              )}
            </label>
          )}
          {fieldDescription(this.description, this.descriptionPlacement, 'above')}
          <textarea
            id="input"
            aria-label={controlAriaLabel(this.el, this.label)}
            part="textarea"
            class={{ textarea: true, 'textarea--invalid': Boolean(this.error) }}
            name={this.name}
            rows={this.rows}
            placeholder={this.placeholder}
            required={this.required}
            disabled={this.controlDisabled}
            readOnly={this.readonly}
            aria-invalid={this.error ? 'true' : null}
            aria-describedby={describedBy}
            onInput={this.onInput}
            onChange={this.onChange}
          />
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
