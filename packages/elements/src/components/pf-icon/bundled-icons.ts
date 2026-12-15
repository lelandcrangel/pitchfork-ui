import { registerIconGlyphs } from '@pitchfork-ui/core';
import {
  faBarChart,
  faBell,
  faCalendar,
  faCircleCheck,
  faCircleQuestion,
  faCircleXmark,
  faComment,
  faCopy,
  faCreditCard,
  faEye,
  faEyeSlash,
  faFile,
  faFolderOpen,
  faHouse,
  faPaperPlane,
  faSquareCaretLeft,
  faSquareCaretRight,
  faSquareCheck,
  faStar,
  faUser,
} from '@fortawesome/free-regular-svg-icons';

/**
 * The Font Awesome regular icons this package ships, registered into the
 * shared registry on import.
 *
 * An explicit list, not the whole free-regular set, so a consumer's bundle
 * carries only these — the same policy the React library follows. It has to
 * be registered here as well as there, because a consumer using only the
 * custom elements never loads the React package.
 *
 * Anything outside the list is not "an icon the library lacks": register it
 * with `registerIconGlyphs()` from the peer dependency you already install.
 *
 * The *names* are core's `BUNDLED_FA_ICON_NAMES`, which the spec asserts this
 * map against. Adding an icon to one layer and forgetting the other would
 * otherwise leave a name that draws in React and nothing in `<pf-icon>`, with
 * every test in both layers passing.
 */
const bundled = {
  bell: faBell,
  calendar: faCalendar,
  'chart-bar': faBarChart,
  'circle-check': faCircleCheck,
  'circle-question': faCircleQuestion,
  'circle-xmark': faCircleXmark,
  comment: faComment,
  copy: faCopy,
  'credit-card': faCreditCard,
  eye: faEye,
  'eye-slash': faEyeSlash,
  file: faFile,
  'folder-open': faFolderOpen,
  house: faHouse,
  'paper-plane': faPaperPlane,
  'square-caret-left': faSquareCaretLeft,
  'square-caret-right': faSquareCaretRight,
  'square-check': faSquareCheck,
  star: faStar,
  user: faUser,
};

export const registerBundledIcons = () => registerIconGlyphs(bundled);

/** The names this package bundles, for the spec that checks them against core. */
export const getBundledIconNames = () => Object.keys(bundled).sort();
