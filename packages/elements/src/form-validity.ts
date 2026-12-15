/**
 * The validity rules every form-associated element here shares.
 *
 * Not in `@pitchfork-ui/core`: this is about `ElementInternals`, which only
 * the elements layer has. The React components are native inputs and get all
 * of it from the browser.
 *
 * Shared between the elements because the alternative is each one inventing
 * its own precedence between `error` and `required`, and a design system whose
 * controls disagree about which message wins is worse than one with no
 * messages.
 */

export interface ValidityState_ {
  flags: ValidityStateFlags;
  message: string;
}

/**
 * `error` wins over `required`. A consumer who has set an error message has
 * already decided what to say; "This field is required." would overwrite a
 * server's own answer with a guess.
 */
export function resolveControlValidity(
  hasValue: boolean,
  required: boolean,
  error: string | undefined,
): ValidityState_ {
  if (error) return { flags: { customError: true }, message: error };
  if (required && !hasValue) {
    return { flags: { valueMissing: true }, message: 'This field is required.' };
  }
  return { flags: {}, message: '' };
}

/**
 * Applies `resolveControlValidity` to an element's internals.
 *
 * `anchor` is the element the browser focuses, and points its message at,
 * when a form refuses to submit. A form-associated host is not focusable
 * unless its shadow root delegates focus, so without one an invalid control
 * blocked the submission and said nothing: focus stayed where it was and no
 * message appeared -- measured on twelve of the eighteen controls here.
 */
export function applyControlValidity(
  internals: ElementInternals,
  hasValue: boolean,
  required: boolean,
  error: string | undefined,
  anchor?: HTMLElement | null,
): void {
  const { flags, message } = resolveControlValidity(hasValue, required, error);
  setValidityWithAnchor(internals, flags, message, anchor);
}

/**
 * `setValidity`, passing the anchor only when it can be one: it must be in
 * the document, or the platform throws. Before the first render it does not
 * exist yet, which is why `anchorValidity` runs again after each render.
 */
export function setValidityWithAnchor(
  internals: ElementInternals,
  flags: ValidityStateFlags,
  message: string,
  anchor?: HTMLElement | null,
): void {
  if (anchor?.isConnected) internals.setValidity(flags, message, anchor);
  else internals.setValidity(flags, message);
}

const VALIDITY_FLAGS = [
  'badInput',
  'customError',
  'patternMismatch',
  'rangeOverflow',
  'rangeUnderflow',
  'stepMismatch',
  'tooLong',
  'tooShort',
  'typeMismatch',
  'valueMissing',
] as const;

/**
 * Re-applies the validity already set, with `anchor` added. Called after each
 * render, and by a group after it re-syncs its children, because the anchor
 * is a rendered node: it does not exist when validity is first set in
 * `componentWillLoad`, and a re-render may replace it.
 *
 * It copies the flags back rather than recomputing them, so a rule a control
 * applies on its own -- `pf-input`'s type mismatch -- keeps its message.
 */
export function anchorValidity(internals: ElementInternals, anchor?: HTMLElement | null): void {
  const validity = internals.validity;
  if (!internals.willValidate || !validity || validity.valid || !anchor?.isConnected) return;

  const flags: ValidityStateFlags = {};
  for (const key of VALIDITY_FLAGS) if (validity[key]) flags[key] = true;
  internals.setValidity(flags, internals.validationMessage, anchor);
}

/**
 * The anchor for a group whose choices are its children: the chosen one if
 * it can take focus, otherwise the first that can. `inner` finds the focusable
 * node inside a child, which may be in that child's own shadow root -- still a
 * shadow-including descendant of the group, which is what the platform asks.
 */
export function groupAnchor<T extends HTMLElement>(
  children: T[],
  isChosen: (child: T) => boolean,
  isDisabled: (child: T) => boolean,
  inner: (child: T) => HTMLElement | null | undefined,
): HTMLElement | null {
  const enabled = children.filter((child) => !isDisabled(child));
  const pick = enabled.find(isChosen) ?? enabled[0];
  return (pick && inner(pick)) ?? null;
}

/**
 * The browser's own type-mismatch message for `value` in a native input of
 * `type`, or `''` when the value is fine (or the type has no format to check).
 *
 * A form-associated element whose real input sits in a shadow root gets none
 * of that input's constraints -- `<pf-input type="email" value="foo">` passed
 * `checkValidity()` and submitted, where a native field refuses it. A detached
 * probe asks the browser rather than reimplementing its email and URL rules,
 * and answers for the value being set now rather than the one last rendered.
 */
let probe: HTMLInputElement | undefined;

export function typeMismatchMessage(type: string, value: string): string {
  if (type !== 'email' && type !== 'url') return '';
  if (typeof document === 'undefined') return '';
  probe ??= document.createElement('input');
  probe.type = type;
  probe.value = value;
  return probe.validity?.typeMismatch ? probe.validationMessage : '';
}
