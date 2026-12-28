# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Adaptive spaced-repetition typing engine (pure, unit-tested, keybr-style weighting)
- OS keyboard layout mismatch detection as a testable pure module (QWERTY vs QWERTZ Y/Z positions)
- Vial keymap import from the settings panel (JSON, parsed via `parseVialConfig`)
- Settings panel: opacity slider, click-through toggle, all-layers overview, pressed-key highlighting (persisted to localStorage)
- All-layers overview mode rendering every layer at once
- Tauri commands: `set_opacity`, `set_click_through` (Windows layered-window API)

### Fixed

- CI `npm ci` failure: `eslint-plugin-jsx-a11y` peer range caps at eslint 9 — pinned eslint to ^9
- Rust: added missing plugin dependencies to Cargo.toml (autostart, store, global-shortcut, dialog, notification)
- Rust: replaced non-existent APIs (`std::ffi::UnicodeString`, Tauri v1 window calls) with compiling Tauri v2 code
- `tauri:windows` script now uses the real `--bundles msi` flag

## [0.1.0] - 2026-12-25

### Added

- Initial release of Corne Companion Windows overlay
- All 8 Miryoku layers visualization
- Live key highlighting during typing
- OS keyboard layout detection with mismatch warnings
- Spaced repetition typing tutor (keybr.com algorithm)
- Configurable position, size, opacity, click-through mode
- Apple design-inspired UI with smooth animations
- Full test suite (13 tests passing)
- TypeScript strict mode, ESLint, Prettier configured
- GitHub Actions CI/CD pipelines
  - Linting and format checks
  - TypeScript checking
  - Test coverage
  - Security audit
  - Rust clippy checks
  - GitHub Pages deployment