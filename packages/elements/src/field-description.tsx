import { h } from '@stencil/core';

/**
 * Where a field draws its description: between the label and the control, or
 * under the control, ahead of any error.
 */
export type DescriptionPlacement = 'above' | 'below';

/**
 * The description paragraph, drawn only at the place the field asks for.
 *
 * Each field calls this twice, once where `above` goes and once where `below`
 * goes, so the paragraph sits in the right place in the DOM as well as on the
 * screen: reading order follows the DOM, and a description moved with CSS
 * alone would be read after the control it introduces.
 *
 * A value that is neither (`description-placement="top"`) falls back to the
 * field's own default rather than drawing the description nowhere. The id
 * stays `description` either way, so `aria-describedby` needs no change.
 */
export function fieldDescription(
  text: string | undefined,
  placement: string | undefined,
  at: DescriptionPlacement,
  fallback: DescriptionPlacement = 'below',
) {
  if (!text) return null;
  const resolved = placement === 'above' || placement === 'below' ? placement : fallback;
  if (resolved !== at) return null;
  return (
    <p class="description" part="description" id="description">
      {text}
    </p>
  );
}
