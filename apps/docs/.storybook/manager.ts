import { addons } from 'storybook/manager-api';
import { create } from 'storybook/theming';
// Storybook 11 types `storybook/theming` as its `create` entry only, so the
// helper is imported from the entry that declares it. The manager maps both
// to the same global, so this adds nothing to the bundle.
import { getPreferredColorScheme } from 'storybook/theming/emotion';

// `create()` types `base` as required, but at runtime a missing base falls
// back to this same call, so the manager has always followed the reader's OS
// colour scheme. Naming it keeps that, where 'light' or 'dark' would pin one
// scheme for everybody.
const scheme = getPreferredColorScheme();

addons.setConfig({
  theme: create({
    base: scheme,
    brandTitle: 'Pitchfork UI',
    // The wordmark is one colour, so it has to follow the scheme too: the white
    // lettering is 1.06:1 against the light sidebar and all but disappears.
    // pitchfork-dark.png is the same artwork with the same alpha mask,
    // recoloured to the favicon's #0f172a.
    brandImage: scheme === 'dark' ? './pitchfork.png' : './pitchfork-dark.png',
  }),
});
