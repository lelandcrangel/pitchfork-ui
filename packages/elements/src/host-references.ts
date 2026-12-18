/**
 * The naming attributes a consumer writes on a form control's host, and how
 * the control inside its shadow root is given what they point at.
 *
 * Every form control here renders its real control (an `<input>`, a
 * `<button>`, a box with a `group` role) in its shadow root, and the host is
 * generic. So a consumer's `aria-label`, `aria-labelledby` and
 * `aria-describedby` on the host name and describe nothing unless the control
 * is given them. `pf-button-group` lost them when its role moved off the host
 * and onto a shadow-root row; the other controls had never had them.
 *
 * An `aria-label` is copied (`controlAriaLabel`). The other two cannot be,
 * and the control cannot use the consumer's IDs, because an IDREF does not
 * leave a shadow root. An element reference can point out of one, to an
 * element in an ancestor tree. `pf-command-palette` relies on the same rule
 * for `ariaActiveDescendantElement`, so the control is given the elements
 * themselves. Being references rather than copies, they also follow later
 * text edits. What they do not follow is a referenced element being added or
 * removed later: the list is resolved again on the element's next render.
 */

export const HOST_NAMING_ATTRIBUTES = ['aria-label', 'aria-labelledby', 'aria-describedby'];

/** Calls back when any of the host's naming attributes changes. */
export function observeHostNaming(host: HTMLElement, onChange: () => void): () => void {
  if (typeof MutationObserver === 'undefined') return () => {};
  const observer = new MutationObserver(onChange);
  observer.observe(host, { attributes: true, attributeFilter: HOST_NAMING_ATTRIBUTES });
  return () => observer.disconnect();
}

/**
 * The elements an IDREF list on the host names, looked up in the host's own
 * tree: the document, or the shadow root of whatever component renders it.
 * An ID that matches nothing is skipped, as the platform skips it.
 */
export function hostReferences(host: HTMLElement, attribute: string): Element[] {
  const ids = host.getAttribute(attribute)?.split(/\s+/).filter(Boolean) ?? [];
  const root = host.getRootNode() as Document | ShadowRoot;
  if (typeof root.getElementById !== 'function') return [];
  return ids.map((id) => root.getElementById(id)).filter((el): el is HTMLElement => el !== null);
}

const REFLECTED = {
  'aria-labelledby': 'ariaLabelledByElements',
  'aria-describedby': 'ariaDescribedByElements',
} as const;

/**
 * Points `box`'s `aria-labelledby` and `aria-describedby` at `names` and
 * `notes`. A list of the box's own same-root nodes goes in as IDREFs, which
 * resolve and are what every accessibility tool reads, Playwright's
 * `getByRole` and Testing Library included. Neither follows an element
 * reference. Only a list that reaches outside the shadow root is set by
 * element. Setting the attribute clears any references set before, so the
 * two forms cannot linger side by side.
 *
 * Where element reflection is missing, an outside node cannot be referred to
 * at all. It is dropped, and the box's own nodes still go in as IDREFs.
 */
export function referTo(box: HTMLElement, names: Element[], notes: Element[]): void {
  const root = box.getRootNode();
  for (const [attribute, list] of [
    ['aria-labelledby', names],
    ['aria-describedby', notes],
  ] as const) {
    const sameRoot = list.filter((el) => el.getRootNode() === root && el.id);
    const reflected = REFLECTED[attribute];
    if (sameRoot.length < list.length && reflected in box) {
      (box as unknown as Record<string, Element[]>)[reflected] = list;
      continue;
    }
    const value = sameRoot.map((el) => el.id).join(' ');
    if (value) {
      if (box.getAttribute(attribute) !== value) box.setAttribute(attribute, value);
    } else box.removeAttribute(attribute);
  }
}

/** Marks where the host's own references go in an element's list. */
export const HOST = Symbol('the host’s references');

/** An ID in the element's own shadow root, the host's references, or nothing. */
export type Reference = string | typeof HOST | false | null | undefined;

/**
 * Names and describes `control` from a list of its own nodes, by ID, with the
 * host's `aria-labelledby` or `aria-describedby` spliced in where `HOST`
 * stands. A falsy entry is skipped, so a list can be written with
 * `this.error && 'error'` as `composeDescribedBy` takes it.
 *
 * This is the one writer of the control's `aria-labelledby` and
 * `aria-describedby`, called after every render. They are not rendered from
 * JSX as well: the vdom writes an attribute whenever its value changes, and
 * writing the attribute clears any references set before.
 */
export function referToHost(
  host: HTMLElement,
  control: HTMLElement | null | undefined,
  names: Reference[],
  notes: Reference[],
): void {
  if (!control) return;
  const root = host.shadowRoot;
  const resolve = (list: Reference[], attribute: string) =>
    list.flatMap((entry): Element[] => {
      if (entry === HOST) return hostReferences(host, attribute);
      if (!entry || typeof root?.getElementById !== 'function') return [];
      const el = root.getElementById(entry);
      return el ? [el] : [];
    });
  referTo(control, resolve(names, 'aria-labelledby'), resolve(notes, 'aria-describedby'));
}

/**
 * Re-renders an element when its host's naming attributes change, and when
 * it is put back in the document: whatever changed while it was out went
 * unobserved. The first connection needs no render of its own, because the
 * first render reads the attributes anyway.
 *
 * `onChange` bumps a `@State()`, which is what makes Stencil render again,
 * re-copying the `aria-label` and calling `referToHost` after the render.
 */
export class HostNaming {
  private stop?: () => void;

  private connectedBefore = false;

  constructor(private readonly onChange: () => void) {}

  connect(host: HTMLElement) {
    this.stop?.();
    this.stop = observeHostNaming(host, this.onChange);
    if (this.connectedBefore) this.onChange();
    this.connectedBefore = true;
  }

  disconnect() {
    this.stop?.();
    this.stop = undefined;
  }
}
