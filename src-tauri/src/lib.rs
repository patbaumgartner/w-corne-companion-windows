// Corne Companion — Windows-only overlay keyboard visualizer
// Portions subject to MIT license (same as main repo)

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[tauri::command]
fn ping() -> String {
    "pong".to_string()
}

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            ping,
            get_os_keyboard_layout,
            set_opacity,
            set_click_through,
            start_keyboard_hook
        ])
        .setup(|app| {
            use tauri::Manager;
            // Overlay behaviour: always on top (also set via tauri.conf.json)
            let _ = app
                .get_webview_window("main")
                .map(|w| w.set_always_on_top(true));
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

// ─── OS Keyboard Layout Detection (Windows API) ─────────────────────────────

#[cfg(windows)]
mod os_keyboard {
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::GetKeyboardLayoutNameW;

    /// Returns the active Windows keyboard layout name, e.g. "00000409"
    /// (en-US) or "00000407" (de-DE). The low word is the LANGID:
    /// `0x0409` = en-US, `0x0407` = de-DE, ...
    #[tauri::command]
    pub fn get_os_keyboard_layout() -> Result<String, String> {
        // KL_NAMELENGTH is 9 (8 hex chars + NUL)
        let mut buf = [0u16; 9];
        let ok = unsafe { GetKeyboardLayoutNameW(buf.as_mut_ptr()) };
        if ok == 0 {
            return Err("GetKeyboardLayoutNameW failed".to_string());
        }
        let name = String::from_utf16_lossy(&buf).trim_end_matches('\0').to_string();
        if name.is_empty() {
            return Err("empty keyboard layout name".to_string());
        }
        Ok(name)
    }
}

#[cfg(windows)]
pub use os_keyboard::get_os_keyboard_layout;

#[cfg(not(windows))]
#[tauri::command]
pub fn get_os_keyboard_layout() -> Result<String, String> {
    Err("Keyboard layout detection is only available on Windows".to_string())
}

// ─── Live Key Hooking (Windows WH_KEYBOARD_LL) ──────────────────────────────
// The overlay window is non-focusable and click-through, so browser keyboard
// events never reach it. A low-level keyboard hook emits `key-event` Tauri
// events with browser-style event codes ("KeyA", "Space", ...).

#[cfg(windows)]
mod keyboard_hook {
    use std::sync::OnceLock;

    use tauri::Emitter;
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        CallNextHookEx, SetWindowsHookExW, KBDLLHOOKSTRUCT, WH_KEYBOARD_LL, WM_KEYDOWN,
        WM_SYSKEYDOWN,
    };

    static APP: OnceLock<tauri::AppHandle> = OnceLock::new();

    // Precomputed tables for letter/digit event codes
    static LETTERS: [&str; 26] = [
        "KeyA", "KeyB", "KeyC", "KeyD", "KeyE", "KeyF", "KeyG", "KeyH", "KeyI", "KeyJ", "KeyK",
        "KeyL", "KeyM", "KeyN", "KeyO", "KeyP", "KeyQ", "KeyR", "KeyS", "KeyT", "KeyU", "KeyV",
        "KeyW", "KeyX", "KeyY", "KeyZ",
    ];
    static DIGITS: [&str; 10] = [
        "Digit0", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8",
        "Digit9",
    ];

    /// Map a Windows virtual-key code to a browser-style event code.
    fn vk_to_event_code(vk: u32) -> Option<&'static str> {
        match vk {
            0x08 => Some("Backspace"),
            0x09 => Some("Tab"),
            0x0d => Some("Enter"),
            0x10 => Some("ShiftLeft"),
            0x11 => Some("ControlLeft"),
            0x12 => Some("AltLeft"),
            0x14 => Some("CapsLock"),
            0x1b => Some("Escape"),
            0x20 => Some("Space"),
            0x21 => Some("PageUp"),
            0x22 => Some("PageDown"),
            0x23 => Some("End"),
            0x24 => Some("Home"),
            0x25 => Some("ArrowLeft"),
            0x26 => Some("ArrowUp"),
            0x27 => Some("ArrowRight"),
            0x28 => Some("ArrowDown"),
            0x2d => Some("Insert"),
            0x2e => Some("Delete"),
            0xa0 => Some("ShiftRight"),
            0xa1 => Some("ControlRight"),
            0xa2 => Some("AltRight"),
            0xba => Some("Semicolon"),
            0xbb => Some("Equal"),
            0xbc => Some("Comma"),
            0xbd => Some("Minus"),
            0xbe => Some("Period"),
            0xbf => Some("Slash"),
            0xc0 => Some("Backquote"),
            0xdb => Some("BracketLeft"),
            0xdc => Some("Backslash"),
            0xdd => Some("BracketRight"),
            0xde => Some("Quote"),
            0x41..=0x5a => Some(LETTERS[(vk - 0x41) as usize]),
            0x30..=0x39 => Some(DIGITS[(vk - 0x30) as usize]),
            _ => None,
        }
    }

    // windows-sys hook proc signature: (i32, WPARAM=usize, LPARAM=isize) -> LRESULT=isize
    unsafe extern "system" fn ll_keyboard_proc(code: i32, wparam: usize, lparam: isize) -> isize {
        // Edition 2024: unsafe fn bodies need explicit unsafe blocks
        unsafe {
            if code >= 0 {
                let kbd = &*(lparam as *const KBDLLHOOKSTRUCT);
                let pressed = matches!(wparam as u32, WM_KEYDOWN | WM_SYSKEYDOWN);
                if let (Some(event_code), Some(app)) = (vk_to_event_code(kbd.vkCode), APP.get()) {
                    let _ = app.emit(
                        "key-event",
                        serde_json::json!({ "code": event_code, "pressed": pressed }),
                    );
                }
            }
            CallNextHookEx(std::ptr::null_mut(), code, wparam, lparam)
        }
    }

    /// Install the low-level keyboard hook. Call once at startup.
    #[tauri::command]
    pub fn start_keyboard_hook(app: tauri::AppHandle) -> Result<(), String> {
        APP.set(app).map_err(|_| "keyboard hook already started".to_string())?;
        unsafe {
            let hook = SetWindowsHookExW(WH_KEYBOARD_LL, Some(ll_keyboard_proc), std::ptr::null_mut(), 0);
            if hook.is_null() {
                return Err("SetWindowsHookExW failed".to_string());
            }
        }
        Ok(())
    }
}

#[cfg(windows)]
pub use keyboard_hook::start_keyboard_hook;

#[cfg(not(windows))]
#[tauri::command]
pub fn start_keyboard_hook() -> Result<(), String> {
    Err("Live key hooking is only available on Windows".to_string())
}

// ─── Overlay window controls ─────────────────────────────────────────────────

/// Set window opacity (0.0 - 1.0). On Windows this uses the layered-window API;
/// transparent Tauri windows are already WS_EX_LAYERED, so alpha just applies.
#[cfg(windows)]
#[tauri::command]
fn set_opacity(window: tauri::WebviewWindow, opacity: f64) -> Result<(), String> {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        SetLayeredWindowAttributes, LWA_ALPHA,
    };

    let opacity = opacity.clamp(0.0, 1.0);
    let alpha = (opacity * 255.0).round() as u8;

    // Tauri returns the `windows` crate's HWND newtype; its field is the raw
    // pointer that windows-sys expects (both are *mut c_void).
    let hwnd = window.hwnd().map_err(|e| e.to_string())?.0;
    unsafe { SetLayeredWindowAttributes(hwnd, 0, alpha, LWA_ALPHA) };
    Ok(())
}

#[cfg(not(windows))]
#[tauri::command]
fn set_opacity(_window: tauri::WebviewWindow, _opacity: f64) -> Result<(), String> {
    Err("Opacity control is only available on Windows".to_string())
}

/// Toggle click-through so the overlay ignores mouse input.
/// Uses WS_EX_TRANSPARENT directly on Windows for proper mouse passthrough.
/// NOTE: not `pub` — `#[tauri::command] pub fn` at the crate root collides
/// with the generated `__cmd__` macro re-export (E0255).
#[cfg(windows)]
#[tauri::command]
fn set_click_through(window: tauri::WebviewWindow, enabled: bool) -> Result<(), String> {
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        GetWindowLongW, SetWindowLongW, GWL_EXSTYLE, WS_EX_TRANSPARENT,
    };

    let hwnd = window.hwnd().map_err(|e| e.to_string())?.0;
    unsafe {
        let style = GetWindowLongW(hwnd, GWL_EXSTYLE);
        let new_style: i32 = if enabled {
            style | WS_EX_TRANSPARENT as i32
        } else {
            style & !(WS_EX_TRANSPARENT as i32)
        };
        SetWindowLongW(hwnd, GWL_EXSTYLE, new_style);
    };
    Ok(())
}

#[cfg(not(windows))]
#[tauri::command]
fn set_click_through(_window: tauri::WebviewWindow, _enabled: bool) -> Result<(), String> {
    Err("Click-through control is only available on Windows".to_string())
}