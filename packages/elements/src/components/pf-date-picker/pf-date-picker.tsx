import { formatShortDate, Keys, observeAnchoredPosition, parseISODate } from '@pitchfork-ui/core';

import { DeferredPanel } from '../../deferred-panel';
import { anchorValidity, applyControlValidity } from '../../form-validity';
import { controlAriaLabel } from '../../control-label';
import { placePopover } from '../../place-popover';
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
import { shouldReturnFocus } from '../../focus-return';
import { HOST, HostNaming, referToHost } from '../../host-references';

/**
 * A form-associated date field: a trigger that opens `pf-calendar` in a
 * popover.
 *
 * Form-associated, which the React `DatePicker` is not — it is a button and a
 * portal, so its value reaches a surrounding `<form>` only if the consumer
 * wires it there themselves. Here the value is submitted as `YYYY-MM-DD`,
 * constraint validation works, and Angular's generated accessor has something
 * to bind to.
 *
 * The panel is a `popover`, so light dismiss and Escape are the browser's.
 * Unlike `pf-dropdown`, the trigger and the panel are both in *this* shadow
 * root, so `aria-controls` resolves and is worth setting — a same-root IDREF
 * is the one case that works, measured.
 *
 * @part field - the wrapper around label, control and messages.
 * @part label - the label element.
 * @part trigger - the button that opens the calendar.
 * @part clear - the clear button.
 * @part panel - the floating panel holding the calendar.
 * @part calendar - the calendar itself.
 * @part description - the hint text below the control.
 * @part error - the error message below the control.
 */
@Component({
  tag: 'pf-date-picker',
  styleUrl: 'pf-date-picker.css',
  formAssociated: true,
  shadow: true,
})
export class PfDatePicker {
  @Element() el!: HTMLElement;
  @AttachInternals() internals!: ElementInternals;

  /**
   * Submitted under this name. Reflected, because the submission name comes
   * from the content attribute and the generated bindings set properties.
   */
  @Prop({ reflect: true }) name?: string;

  /** The selected date as `YYYY-MM-DD`, or empty. */
  @Prop({ mutable: true }) value = '';

  /** Whether the calendar is showing. Reflected for the stylesheet. */
  @Prop({ mutable: true, reflect: true }) open = false;

  /** Visible label. In the same root as the trigger, so `for` works. */
  @Prop() label?: string;

  /** Hint text below the control. */
  @Prop() description?: string;

  /** Error message. Its presence is what marks the control invalid. */
  @Prop() error?: string;

  @Prop() placeholder = 'Select a date';

  @Prop({ reflect: true }) required = false;

  @Prop({ reflect: true }) disabled = false;

  /** Offer a button that empties the field. */
  @Prop() allowClear = false;

  /** Earliest selectable date, as `YYYY-MM-DD`. */
  @Prop() min?: string;

  /** Latest selectable date, as `YYYY-MM-DD`. */
  @Prop() max?: string;

  @Prop() startYear?: number;

  @Prop() endYear?: number;

  @Prop() showOutsideDays = true;

  /** A predicate for days that cannot be chosen; see `pf-calendar`. */
  @Prop() isDateDisabled?: (date: Date) => boolean;

  /** Fires when a date is chosen or cleared. */
  @Event() pfChange!: EventEmitter<{ value: string }>;

  /** Fires whenever the calendar opens or closes, whoever caused it. */
  @Event({ bubbles: false }) pfOpenChange!: EventEmitter<{ open: boolean }>;

  /** What a form reset restores; `value` has been overwritten by then. */
  private initialValue = '';

  private stopObserving?: () => void;

  componentWillLoad() {
    this.initialValue = this.value ?? '';
    this.syncFormState();
  }

  connectedCallback() {
    this.naming.connect(this.el);
  }

  disconnectedCallback() {
    this.naming.disconnect();
    this.stopObserving?.();
  }

  @Watch('value')
  @Watch('error')
  @Watch('required')
  syncFormState() {
    this.internals.setFormValue(this.value || null);
    applyControlValidity(
      this.internals,
      Boolean(this.value),
      this.required,
      this.error,
      this.validationAnchor,
    );
  }

  /**
   * Whether the panel's content has been built. It is built the first time
   * the panel opens rather than at load; see `src/deferred-panel.ts`.
   */
  @State() panelBuilt = false;

  private panelGate = new DeferredPanel(this, () => this.showPanel());

  componentDidLoad() {
    // `@Watch` does not run for a value the element starts with.
    if (this.open) this.panelGate.open();
  }

  componentDidRender() {
    this.nameControl();
    anchorValidity(this.internals, this.validationAnchor);
    this.panelGate.rendered(this.open);
  }

  /** The one place an open or close is announced, whatever caused it. */
  @Watch('open')
  syncOpen(next: boolean, previous: boolean) {
    if (next) {
      this.panelGate.open();
    } else {
      this.panelGate.close();
      this.hidePanel();
    }
    if (next !== previous) this.pfOpenChange.emit({ open: next });
  }

  /** Opens the calendar. */
  @Method()
  async show(): Promise<void> {
    if (!this.controlDisabled) this.open = true;
  }

  /** Closes the calendar. */
  @Method()
  async hide(): Promise<void> {
    this.open = false;
  }

  @Method()
  async checkValidity(): Promise<boolean> {
    return this.internals.checkValidity();
  }

  @Method()
  async reportValidity(): Promise<boolean> {
    return this.internals.reportValidity();
  }

  @Method()
  async getValidationMessage(): Promise<string> {
    return this.internals.validationMessage;
  }

  /** A reset restores the value the field started with, not an empty one. */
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

  /**
   * Bumped when the host's `aria-label`, `aria-labelledby` or
   * `aria-describedby` changes, or the host is put back in the document, so
   * the control is named and described again.
   */
  @State() hostNaming = 0;

  private naming = new HostNaming(() => (this.hostNaming += 1));

  formDisabledCallback(disabled: boolean) {
    this.formDisabled = disabled;
  }

  private get controlDisabled() {
    return this.disabled || this.formDisabled;
  }

  private get panel() {
    return this.el.shadowRoot?.querySelector<HTMLElement>('[part="panel"]') ?? null;
  }

  private get trigger() {
    return this.el.shadowRoot?.querySelector<HTMLButtonElement>('[part="trigger"]') ?? null;
  }

  private get calendar() {
    return (
      this.el.shadowRoot?.querySelector<
        HTMLElement & {
          focusSelectedDay(): Promise<void>;
          componentOnReady?(): Promise<unknown>;
        }
      >('pf-calendar') ?? null
    );
  }

  private showPanel() {
    const panel = this.panel;
    if (this.controlDisabled || !panel || panel.matches(':popover-open')) return;

    panel.showPopover();
    this.stopObserving?.();
    this.stopObserving = observeAnchoredPosition({
      getAnchor: () => this.trigger,
      getFloating: () => panel,
      align: 'start',
      matchAnchorWidth: false,
      flip: true,
      onChange: ({ left, top }) => placePopover(panel, left, top),
    });

    // Focus the grid, not the panel: the calendar owns its own tab stop, and
    // it asks for focus through a method rather than having it reached for.
    // On the first open the calendar has only just been created, and a
    // parent's render does not wait for a child it added, so wait for the
    // calendar's own first render before asking.
    const calendar = this.calendar;
    void (calendar?.componentOnReady?.() ?? Promise.resolve()).then(() =>
      calendar?.focusSelectedDay(),
    );
  }

  private hidePanel() {
    this.stopObserving?.();
    this.stopObserving = undefined;
    const panel = this.panel;
    if (panel?.matches(':popover-open')) panel.hidePopover();
  }

  /**
   * Mirrors a browser-driven close — a light dismiss or Escape — back into
   * `open`, which is what then announces it.
   */
  private onToggle = (event: ToggleEvent) => {
    const nowOpen = event.newState === 'open';
    if (this.open !== nowOpen) this.open = nowOpen;
    if (!nowOpen && shouldReturnFocus(this.el)) this.trigger?.focus();
  };

  /**
   * Listens on the calendar element itself, because that is the only place the
   * calendar's `pfSelectionChange` can be heard: it does not bubble.
   *
   * It used to be `pfChange`, the same name as this element's own event, and a
   * `@Listen('pfChange')` on the host then heard both -- a Stencil event is
   * composed, so by the time either reached the host it had been retargeted
   * there and `event.target` could not tell them apart, while
   * `stopPropagation()` never stops a same-node listener, so a consumer saw
   * every pick twice. The rename and the non-bubbling event take the collision
   * away at its source; stopping it here is belt and braces.
   */
  private bindCalendar = (element?: HTMLElement) => {
    if (!element || element === this.boundCalendar) return;
    this.boundCalendar = element;
    element.addEventListener('pfSelectionChange', this.onCalendarChange as EventListener);
  };

  private boundCalendar?: HTMLElement;

  private onCalendarChange = (event: CustomEvent<{ value: string }>) => {
    event.stopPropagation();

    this.value = event.detail.value;
    this.pfChange.emit({ value: this.value });
    this.open = false;
    this.trigger?.focus();
  };

  private clear = (event: MouseEvent) => {
    event.stopPropagation();
    if (!this.value) return;
    this.value = '';
    this.pfChange.emit({ value: '' });
  };

  /**
   * Down opens the calendar from a closed trigger, as a popup button should.
   * Escape is the browser's while the panel is open — `popover="auto"` handles
   * it — so there is nothing to do here for it.
   */
  private onTriggerKeyDown = (event: KeyboardEvent) => {
    if (this.open || this.controlDisabled) return;
    if (event.key === Keys.ArrowDown || event.key === Keys.Enter || event.key === Keys.Space) {
      if (event.key === Keys.ArrowDown) {
        event.preventDefault();
        this.open = true;
      }
    }
  };

  /** `MMM D, YYYY`, matching the React component's trigger text. */
  private formatted(): string {
    const date = parseISODate(this.value);
    if (!date) return '';
    return formatShortDate(date);
  }

  /** What the browser focuses, and points its message at, on a refused submit. */
  private get validationAnchor() {
    return this.el.shadowRoot?.querySelector<HTMLElement>('#trigger') ?? null;
  }

  /**
   * Names and describes the control after every render: its own label and
   * messages by ID, skipping any that is not drawn, and the host's
   * `aria-labelledby` and `aria-describedby` by element, since those point
   * outside this shadow root.
   */
  private nameControl() {
    referToHost(
      this.el,
      this.el.shadowRoot?.querySelector<HTMLElement>('#trigger'),
      [this.label ? null : HOST],
      ['description', HOST, 'error'],
    );
  }

  render() {
    const text = this.formatted();

    return (
      <Host>
        <div class="field" part="field">
          {this.label && (
            <label class="label" part="label" htmlFor="trigger">
              {this.label}
              {this.required && (
                <span class="required" aria-hidden="true">
                  *
                </span>
              )}
            </label>
          )}

          <div class="row">
            <button
              id="trigger"
              aria-label={controlAriaLabel(this.el, this.label)}
              part="trigger"
              class={{ trigger: true, 'trigger--invalid': Boolean(this.error) }}
              type="button"
              disabled={this.controlDisabled}
              aria-haspopup="dialog"
              aria-expanded={this.open ? 'true' : 'false'}
              /* Same shadow root as the panel, so this IDREF resolves. */
              aria-controls="panel"
              aria-invalid={this.error ? 'true' : null}
              aria-required={this.required ? 'true' : null}
              onClick={() => {
                if (!this.controlDisabled) this.open = !this.open;
              }}
              onKeyDown={this.onTriggerKeyDown}
            >
              <span class={{ value: true, 'value--placeholder': !text }}>
                {text || this.placeholder}
              </span>
              <pf-icon name="calendar"></pf-icon>
            </button>

            {this.allowClear && this.value && (
              <button
                class="clear"
                part="clear"
                type="button"
                aria-label="Clear selected date"
                disabled={this.controlDisabled}
                onClick={this.clear}
              >
                <pf-icon name="close"></pf-icon>
              </button>
            )}
          </div>

          {this.description && (
            <p class="description" part="description" id="description">
              {this.description}
            </p>
          )}
          {this.error && (
            <p class="error" part="error" id="error">
              {this.error}
            </p>
          )}
        </div>

        <div
          id="panel"
          part="panel"
          class="panel"
          popover="auto"
          role="dialog"
          aria-label="Choose a date"
          onToggle={this.onToggle}
        >
          {this.panelBuilt && (
            <pf-calendar
              ref={this.bindCalendar}
              part="calendar"
              value={this.value || undefined}
              min={this.min}
              max={this.max}
              startYear={this.startYear}
              endYear={this.endYear}
              showOutsideDays={this.showOutsideDays}
              isDateDisabled={this.isDateDisabled}
            ></pf-calendar>
          )}
        </div>
      </Host>
    );
  }
}
