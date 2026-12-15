/**
 * The naming attributes a consumer writes on a host whose role lives on a box
 * in its shadow root, and how that box is given what they point at.
 *
 * `pf-button-group` used to carry `role="group"` on the host, where a
 * consumer's `aria-label`, `aria-labelledby` and `aria-describedby` named and
 * described it directly. The role is on a shadow-root row now, so the host is
 * generic and those attributes reach nothing unless the row is given them.
 * The row cannot use the consumer's IDs, because an IDREF does not leave a
 * shadow root. An element reference can point out of one, to an element in
 * an ancestor tree. `pf-command-palette` relies on the same rule for
 * `ariaActiveDescendantElement`, so the row is given the elements themselves.
 * Being references rather than copies, they also follow later text edits.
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
