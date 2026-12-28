// Corne Companion — Windows-only overlay keyboard visualizer
// Portions subject to MIT license (same as main repo)

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::Manager;

#[tauri::command]
fn ping() -> String {
    "pong".to_string()
}

pub fn run() {
    let _ = tauri::Builder::default()
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacOsLauncher::Aumid,
            None,
        ))
        .plugin(tauri_plugin_store::Builder::new("settings.json".into()).build())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .invoke_handler(tauri::generate_handler![
            ping,
            get_os_keyboard_layout,
            set_opacity,
            set_click_through
        ])
        .setup(|app| {
            // Apply the persisted overlay config on startup (best-effort).
            let _ = app.get_webview_window("main").map(|w| {
                let _ = w.set_always_on_top(true);
            });
            Ok(())
        })
        .run(tauri::generate_context!());
}

// ─── OS Keyboard Layout Detection (Windows API) ─────────────────────────────

#[cfg(windows)]
mod os_keyboard {
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::GetKeyboardLayout;

    /// Returns the active Windows keyboard layout as an 8-digit hex HKL string,
    /// e.g. "00000409" (en-US) or "00000407" (de-DE). The low word is the
    /// LANGID: `0x0409` = en-US, `0x0407` = de-DE, ...
    #[tauri::command]
    pub fn get_os_keyboard_layout() -> Result<String, String> {
        let hkl = unsafe { GetKeyboardLayout(0) };
        if hkl == 0 {
            return Err("GetKeyboardLayout failed".to_string());
        }
        Ok(format!("{:08x}", hkl as u32))
    }
}

#[cfg(windows)]
pub use os_keyboard::get_os_keyboard_layout;

#[cfg(not(windows))]
#[tauri::command]
pub fn get_os_keyboard_layout() -> Result<String, String> {
    Err("Keyboard layout detection is only available on Windows".to_string())
}

// ─── Overlay window controls ─────────────────────────────────────────────────

/// Set window opacity (0.0 - 1.0). On Windows this uses the layered-window API.
#[cfg(windows)]
#[tauri::command]
pub fn set_opacity(window: tauri::WebviewWindow, opacity: f64) -> Result<(), String> {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        SetLayeredWindowAttributes, LWA_ALPHA,
    };

    let opacity = opacity.clamp(0.0, 1.0);
    let alpha = (opacity * 255.0).round() as u8;

    let hwnd = window.hwnd().map_err(|e| e.to_string())?;
    unsafe { SetLayeredWindowAttributes(hwnd, 0, alpha, LWA_ALPHA) };
    Ok(())
}

#[cfg(not(windows))]
#[tauri::command]
pub fn set_opacity(_window: tauri::WebviewWindow, _opacity: f64) -> Result<(), String> {
    Err("Opacity control is only available on Windows".to_string())
}

/// Toggle click-through mode (WS_EX_TRANSPARENT) so the overlay ignores mouse input.
#[cfg(windows)]
#[tauri::command]
pub fn set_click_through(window: tauri::WebviewWindow, enabled: bool) -> Result<(), String> {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetWindowLongPtrW, SetWindowLongPtrW, GWL_EXSTYLE, WS_EX_TRANSPARENT,
    };

    let hwnd = window.hwnd().map_err(|e| e.to_string())?;
    unsafe {
        let style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
        let new_style = if enabled {
            style | WS_EX_TRANSPARENT
        } else {
            style & !WS_EX_TRANSPARENT
        };
        SetWindowLongPtrW(hwnd, GWL_EXSTYLE, new_style);
    }
    Ok(())
}

#[cfg(not(windows))]
#[tauri::command]
pub fn set_click_through(_window: tauri::WebviewWindow, _enabled: bool) -> Result<(), String> {
    Err("Click-through control is only available on Windows".to_string())
}