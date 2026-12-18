# Changelog

## [0.5.0](https://github.com/lelandcrangel/pitchfork-ui/compare/elements-vue-v0.4.0...elements-vue-v0.5.0) (2026-12-18)


### Features

* **elements:** tabs that are links, for section navigation ([05232ab](https://github.com/lelandcrangel/pitchfork-ui/commit/05232ab084a471531695a08c1d9169dfd22a2cb5))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @pitchfork-ui/elements bumped from ^0.5.0 to ^0.6.0

## [0.4.0](https://github.com/lelandcrangel/pitchfork-ui/compare/elements-vue-v0.3.3...elements-vue-v0.4.0) (2026-12-15)


### Features

* **elements:** actions on the alert, a trailing nav slot, and header headings ([a4c887b](https://github.com/lelandcrangel/pitchfork-ui/commit/a4c887b270507dbd6c194035bcbda7a8d19ad653))
* **elements:** make the button group a labelled form field ([3512da2](https://github.com/lelandcrangel/pitchfork-ui/commit/3512da2a0ccf4ace6e0db4f4e2e93dd424675138)), refs [#240](https://github.com/lelandcrangel/pitchfork-ui/issues/240)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @pitchfork-ui/elements bumped from ^0.4.3 to ^0.5.0

## [0.3.3](https://github.com/lelandcrangel/pitchfork-ui/compare/elements-vue-v0.3.2...elements-vue-v0.3.3) (2026-12-09)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @pitchfork-ui/elements bumped from ^0.4.2 to ^0.4.3

## [0.3.2](https://github.com/lelandcrangel/pitchfork-ui/compare/elements-vue-v0.3.1...elements-vue-v0.3.2) (2026-11-30)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @pitchfork-ui/elements bumped from ^0.4.1 to ^0.4.2

## [0.3.1](https://github.com/lelandcrangel/pitchfork-ui/compare/elements-vue-v0.3.0...elements-vue-v0.3.1) (2026-11-22)


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @pitchfork-ui/elements bumped from ^0.4.0 to ^0.4.1

## [0.3.0](https://github.com/lelandcrangel/pitchfork-ui/compare/elements-vue-v0.2.2...elements-vue-v0.3.0) (2026-11-19)


### ⚠ BREAKING CHANGES

* **elements:** pf-tabs, pf-accordion, pf-tree-view, pf-button-group, pf-calendar, pf-carousel and pf-resizable no longer emit pfChange. Listen for pfTabChange, pfExpandedChange, pfSelectionChange, pfSlideChange or pfResize instead; the detail is unchanged. pfOpenChange, pfSelect, pfDismiss, pfSortChange, pfPageChange, pfCopy, pfCopyError, pfReject, pfToastDismiss and pfExpandedChange no longer bubble. A listener on the element itself, which is what every framework binding attaches, is unaffected; a listener delegated from an ancestor has to move onto the element.

### Features

* **elements:** add a link, a checkbox group and a description list, and extend four elements ([623512e](https://github.com/lelandcrangel/pitchfork-ui/commit/623512e100ac0d122983b3e663ba1d4ffa707fd5))
* **elements:** stop element events reaching listeners that are not theirs ([851f036](https://github.com/lelandcrangel/pitchfork-ui/commit/851f036f822499bc7c3622c359379d650fe83dfb))


### Bug Fixes

* **elements:** the forms and accessibility defects from the November audit ([1a30842](https://github.com/lelandcrangel/pitchfork-ui/commit/1a3084281a11ef472ef8669e59380be4246625cc))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @pitchfork-ui/elements bumped from ^0.3.0 to ^0.4.0

## [0.2.2](https://github.com/lelandcrangel/pitchfork-ui/compare/elements-vue-v0.2.1...elements-vue-v0.2.2) (2026-11-09)


### Bug Fixes

* **elements:** the four component fixes from the v0.29 review ([4b9bdce](https://github.com/lelandcrangel/pitchfork-ui/commit/4b9bdceea94284a98403f4ce6be43ef1ad1aab35))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @pitchfork-ui/elements bumped from ^0.2.1 to ^0.3.0

## [0.2.1](https://github.com/lelandcrangel/pitchfork-ui/compare/elements-vue-v0.2.0...elements-vue-v0.2.1) (2026-10-13)


### Bug Fixes

* **elements:** tell a navigation when an item's `current` changes ([fa3d796](https://github.com/lelandcrangel/pitchfork-ui/commit/fa3d79657d2088a6cdfb6a70e123c470e3185914))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @pitchfork-ui/elements bumped from ^0.2.0 to ^0.2.1

## [0.2.0](https://github.com/lelandcrangel/pitchfork-ui/compare/elements-vue-v0.1.0...elements-vue-v0.2.0) (2026-10-11)


### Features

* **elements:** add 108 custom elements with React, Angular and Vue bindings ([#114](https://github.com/lelandcrangel/pitchfork-ui/issues/114)) ([50ed57a](https://github.com/lelandcrangel/pitchfork-ui/commit/50ed57ab3d9cdbda02258475be07c87c81ff5e43))


### Dependencies

* The following workspace dependencies were updated
  * dependencies
    * @pitchfork-ui/elements bumped from ^0.1.0 to ^0.2.0
