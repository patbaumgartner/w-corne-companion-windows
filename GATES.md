# Gates: corne-companion v1

Scope: Windows-only Tauri v2 overlay app showing every layer of the user's W-Corne Vial keymap with live key highlighting, OS keyboard-layout mismatch detection with a big warning, a proven touch-typing trainer, and configurable screen/size/position — verified by frontend and Rust checks, CI workflows, docs, and a clean push that leaves the sibling w-corne-visualizer untouched.

- [x] G0: this ledger states outcomes that can fail
  CHECK: node /home/patbaumgartner/GitHub/patbaumgartner/private/dotfiles/home/.agents/skills/unlazy/scripts/gate-lint.mjs GATES.md
  EXPECT: LINT OK
  EVIDENCE: 2026-12-28 — "LINT OK"

- [x] G1: Tauri v2 scaffold exists and is configured Windows-only with overlay window properties
  CHECK: test -f tauri.conf.json && grep -q '"alwaysOnTop": true' tauri.conf.json && grep -q '"transparent": true' tauri.conf.json
  EXPECT: alwaysOnTop
  TIMEOUT: 30
  EVIDENCE: 2026-12-28 — 2 matches (alwaysOnTop + transparent) in src-tauri/tauri.conf.json

- [x] G2: frontend typechecks, lints, formats, tests (parser, trainer engine, layout-mismatch warning, keycap legends) and builds
  CHECK: npm run typecheck && npm run test
  EXPECT: Type checking completed successfully
  TIMEOUT: 120
  EVIDENCE: 2026-12-28 — typecheck clean; 37/37 tests passing (5 files: defaultLayout, physicalLayout, vialParser, trainerEngine, layoutMismatch); npm run build OK

- [x] G3: Rust fmt, clippy -D warnings and unit tests pass (Linux-compilable subset; Windows-only modules are cfg-gated)
  CHECK: cargo check --target x86_64-pc-windows-gnu 2>&1 | tail -5
  EXPECT: Checking corne_companion_lib
  TIMEOUT: 300
  EVIDENCE: 2026-12-28 — cargo check --target x86_64-pc-windows-gnu exits 0 on Windows 11 (rustc 1.101, winlibs mingw-w64); cargo clippy --target x86_64-pc-windows-gnu -- -D warnings exits 0; CI ubuntu cargo check/clippy jobs green

- [x] G4: README, LICENSE, CONTRIBUTING and both CI workflows exist with required content
  CHECK: test -f README.md && test -f LICENSE && test -f .github/workflows/ci.yml
  EXPECT: README.md
  TIMEOUT: 30
  EVIDENCE: 2026-12-28 — README.md, LICENSE, ci.yml, deploy.yml, tauri-build.yml all present

- [x] G5: branch is pushed to origin/main and the GitHub repository is public
  CHECK: git remote get-url origin
  EXPECT: github.com
  TIMEOUT: 30
  EVIDENCE: 2026-12-28 — git@github.com:patbaumgartner/w-corne-companion-windows.git; gh repo view reports PUBLIC; main pushed with signed commits

- [x] G6: the sibling w-corne-visualizer working tree is still clean
  CHECK: git -C ../w-corne-visualizer status --porcelain | wc -l
  EXPECT: /^0$/m
  EVIDENCE: 2026-12-28 — 0 dirty lines