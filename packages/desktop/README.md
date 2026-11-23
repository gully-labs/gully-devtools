# Gully desktop (Tauri 2)

`ui/` is the web UI (run `node ../../scripts/bundle-desktop.mjs`, open `ui/index.html?demo`). `src-tauri/` is the Rust shell: tray, Ctrl+Shift+G hotkey, clipboard read on request, signed updates. The Rust side has never been compiled (no Rust on the authoring laptop). See ../../SPEC.md section 8.
