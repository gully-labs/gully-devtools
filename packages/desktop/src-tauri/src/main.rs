// Gully desktop (Tauri 2). UNBUILT on the authoring laptop: no Rust toolchain was installed. Written against the
// Tauri 2 documentation; the first `cargo tauri dev` may need small API fixes. See ../../../SPEC.md section 6.
use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{Emitter, Manager};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

// Reads the clipboard ONLY when the UI asks (button press or the hotkey), never in the background.
#[tauri::command]
fn read_clipboard(app: tauri::AppHandle) -> Result<String, String> {
    app.clipboard().read_text().map_err(|_| "Could not read the clipboard".to_string())
}

fn show(app: &tauri::AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.set_focus();
    }
}

fn main() {
    let hotkey = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::SHIFT), Code::KeyG);
    tauri::Builder::default()
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(move |app, shortcut, event| {
                    if shortcut == &hotkey && event.state() == ShortcutState::Pressed {
                        show(app);
                        let _ = app.emit("explain-clipboard", ());
                    }
                })
                .build(),
        )
        .invoke_handler(tauri::generate_handler![read_clipboard])
        .setup(move |app| {
            app.global_shortcut().register(hotkey)?;
            let open = MenuItem::with_id(app, "open", "Open Gully", true, None::<&str>)?;
            let explain = MenuItem::with_id(app, "explain", "Explain clipboard", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open, &explain, &quit])?;
            TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("Gully")
                .menu(&menu)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => show(app),
                    "explain" => {
                        show(app);
                        let _ = app.emit("explain-clipboard", ());
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .build(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Gully");
}
