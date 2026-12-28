# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Live key highlighting via native Windows `WH_KEYBOARD_LL` hook (works even though the overlay window is non-focusable)
- Adaptive spaced-repetition typing engine (pure, unit-tested, keybr-style weighting)
- OS keyboard layout mismatch detection as a testable pure module (QWERTY vs QWERTZ Y/Z positions)
- Vial keymap import from the settings panel (JSON, parsed via `parseVialConfig`)
- Settings panel: opacity slider, click-through toggle, all-layers overview, pressed-key highlighting (persisted to localStorage)
- All-layers overview mode rendering every layer at once
- Draggable overlay (title-bar drag region)
- Tauri commands: `set_opacity`, `set_click_through`, `start_keyboard_hook` (Windows)

### Fixed

- CI `npm ci` failure: `eslint-plugin-jsx-a11y` peer range caps at eslint 9 — pinned eslint to ^9
- CI: `actions-rs/cargo` command/args split (`check --lib` is not a subcommand)
- Rust: Windows target now compiles clean (`cargo check` + `clippy -D warnings` on x86_64-pc-windows-gnu)
- Rust: `GetKeyboardLayoutNameW` for layout detection (HKL is an opaque pointer in windows-sys 0.61)
- `tauri:windows` script now uses the real `--bundles msi` flag

### Removed

- Unused Tauri plugins (autostart, store, global-shortcut, dialog, notification) from Cargo.toml, tauri.conf.json and package.json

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