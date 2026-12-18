# Changelog

## [0.8.0](https://github.com/lelandcrangel/pitchfork-ui/compare/mcp-v0.7.0...mcp-v0.8.0) (2026-12-18)


### Features

* **elements:** tabs that are links, for section navigation ([05232ab](https://github.com/lelandcrangel/pitchfork-ui/commit/05232ab084a471531695a08c1d9169dfd22a2cb5))


### Bug Fixes

* **mcp:** release the server with every elements or tokens release ([1a7fa04](https://github.com/lelandcrangel/pitchfork-ui/commit/1a7fa04995be5f0045527edac02de375173d3dea))


### Dependencies

* The following workspace dependencies were updated
  * devDependencies
    * @pitchfork-ui/elements bumped from ^0.5.0 to ^0.6.0
    * @pitchfork-ui/tokens bumped from ^0.8.0 to ^0.9.0

## [0.7.0](https://github.com/lelandcrangel/pitchfork-ui/compare/mcp-v0.6.1...mcp-v0.7.0) (2026-12-15)


### Features

* **core:** bundle eight more icons, and draw close as a plain cross ([9dee125](https://github.com/lelandcrangel/pitchfork-ui/commit/9dee125492b591c5d8142017609dfa32a2ad8449)), refs [#234](https://github.com/lelandcrangel/pitchfork-ui/issues/234)

## [0.6.1](https://github.com/lelandcrangel/pitchfork-ui/compare/mcp-v0.6.0...mcp-v0.6.1) (2026-11-19)


### Bug Fixes

* **mcp:** keep the React layer's rules out of the elements' conventions ([8071b9b](https://github.com/lelandcrangel/pitchfork-ui/commit/8071b9bebe2f5666f547c55570d6d9115fcc3122))
* **mcp:** say which tools are for the deprecated layer, and lead validate_usage with the elements ([cc9ee4a](https://github.com/lelandcrangel/pitchfork-ui/commit/cc9ee4ac92f3bf29efd88e66b3326754538887ea))
* **mcp:** stop pointing a binding user back at the deprecated React package ([f3b1a27](https://github.com/lelandcrangel/pitchfork-ui/commit/f3b1a27b7d58de179b2642027f6ecf6f3494f40f))

## [0.6.0](https://github.com/lelandcrangel/pitchfork-ui/compare/mcp-v0.5.0...mcp-v0.6.0) (2026-11-19)


### ⚠ BREAKING CHANGES

* **elements:** pf-tabs, pf-accordion, pf-tree-view, pf-button-group, pf-calendar, pf-carousel and pf-resizable no longer emit pfChange. Listen for pfTabChange, pfExpandedChange, pfSelectionChange, pfSlideChange or pfResize instead; the detail is unchanged. pfOpenChange, pfSelect, pfDismiss, pfSortChange, pfPageChange, pfCopy, pfCopyError, pfReject, pfToastDismiss and pfExpandedChange no longer bubble. A listener on the element itself, which is what every framework binding attaches, is unaffected; a listener delegated from an ancestor has to move onto the element.

### Features

* **elements:** add a link, a checkbox group and a description list, and extend four elements ([623512e](https://github.com/lelandcrangel/pitchfork-ui/commit/623512e100ac0d122983b3e663ba1d4ffa707fd5))
* **elements:** stop element events reaching listeners that are not theirs ([851f036](https://github.com/lelandcrangel/pitchfork-ui/commit/851f036f822499bc7c3622c359379d650fe83dfb))


### Bug Fixes

* **mcp:** check generated bindings against their element, and stop flagging type arguments ([34bee40](https://github.com/lelandcrangel/pitchfork-ui/commit/34bee4016481ff07b90b44104abb047899e0466f))

## [0.5.0](https://github.com/lelandcrangel/pitchfork-ui/compare/mcp-v0.4.1...mcp-v0.5.0) (2026-11-09)


### ⚠ BREAKING CHANGES

* **core:** IconGlyph is now the general glyph shape rather than Font Awesome's tuple, and resolveIconGlyph returns it, including for roles and built-in glyphs. The FA tuple type is FontAwesomeIconDefinition, which getIconPaths now takes. severityIconName returns a role (info, success, warning, danger), and the components' internal <pf-icon> elements carry role names, so code reading those names sees `close` where it saw `circle-xmark`. Registering a Font Awesome definition with registerIconGlyphs works as before.

### Features

* **core:** make the icon set swappable for any library ([cf2653b](https://github.com/lelandcrangel/pitchfork-ui/commit/cf2653b403227f4fe6a0952d276db900ca68069c))


### Bug Fixes

* **core:** store a registered icon under the name a lookup asks for ([61c335e](https://github.com/lelandcrangel/pitchfork-ui/commit/61c335e9ede85b3f06b7b8b1cd4adc196c4adca9))
* **mcp:** an icon name the app may register is a warning, not an error ([17b29e9](https://github.com/lelandcrangel/pitchfork-ui/commit/17b29e9a85ddadd69806e11fc5c1498f901994e1))

## [0.4.1](https://github.com/lelandcrangel/pitchfork-ui/compare/mcp-v0.4.0...mcp-v0.4.1) (2026-10-21)


### Bug Fixes

* **mcp:** take @modelcontextprotocol/sdk 1.32.1 ([d6d86f6](https://github.com/lelandcrangel/pitchfork-ui/commit/d6d86f67524250526ff7e2c65f02ee6c3257e890))

## [0.4.0](https://github.com/lelandcrangel/pitchfork-ui/compare/mcp-v0.3.0...mcp-v0.4.0) (2026-10-13)


### Features

* **mcp:** the elements are the required layer, React the optional one ([018fec5](https://github.com/lelandcrangel/pitchfork-ui/commit/018fec570a294fb7378d7887018226405b16a02a))

## [0.3.0](https://github.com/lelandcrangel/pitchfork-ui/compare/mcp-v0.2.1...mcp-v0.3.0) (2026-10-11)


### ⚠ BREAKING CHANGES

* **docs:** @pitchfork-ui/react's documentation pages are removed from the Storybook site, and metadata.json no longer carries React examples or descriptions. The package is unchanged and still published.

### Features

* **docs:** the elements take over Components; React docs removed ([383c11f](https://github.com/lelandcrangel/pitchfork-ui/commit/383c11f4d0288ffb3a6c66beecc2b8bdeb47665e))
* **elements:** add 108 custom elements with React, Angular and Vue bindings ([#114](https://github.com/lelandcrangel/pitchfork-ui/issues/114)) ([50ed57a](https://github.com/lelandcrangel/pitchfork-ui/commit/50ed57ab3d9cdbda02258475be07c87c81ff5e43))
* **mcp:** serve the element examples from the metadata ([bc6169b](https://github.com/lelandcrangel/pitchfork-ui/commit/bc6169b52bee7ec912bc5c42fcdded899040e73f))

## [0.2.1](https://github.com/lelandcrangel/pitchfork-ui/compare/mcp-v0.2.0...mcp-v0.2.1) (2026-09-24)


### Bug Fixes

* make the published package usable from outside this repo ([#101](https://github.com/lelandcrangel/pitchfork-ui/issues/101)) ([ee345c6](https://github.com/lelandcrangel/pitchfork-ui/commit/ee345c6a1d3f61c045ec7cc498726bc3e50c51cc))

## [0.2.0](https://github.com/lelandcrangel/pitchfork-ui/compare/mcp-v0.1.0...mcp-v0.2.0) (2026-09-20)


### Features

* make the component library machine-consumable for coding agents ([#74](https://github.com/lelandcrangel/pitchfork-ui/issues/74)) ([3a4a904](https://github.com/lelandcrangel/pitchfork-ui/commit/3a4a904a47b7c11f31d4aafe9a9f7b8b2c613e3d))
