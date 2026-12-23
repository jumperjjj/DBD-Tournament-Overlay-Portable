#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod server;
mod assets;
mod online;
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder, WindowEvent};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri_plugin_clipboard_manager::ClipboardExt;
use std::sync::Mutex;

struct OverlayControl { visible: bool, locked: bool }

fn desktop_action(app: &tauri::AppHandle, action: &str) -> Result<serde_json::Value, String> {
    let state = app.state::<Mutex<OverlayControl>>();
    let overlay = app.get_webview_window("overlay").ok_or("Overlay indisponível")?;
    let mut control = state.lock().map_err(|_| "Controle indisponível")?;
    if action == "drag" {
        if control.locked || !control.visible { return Err("Arraste bloqueado".into()); }
        let position = overlay.outer_position().map_err(|e| e.to_string())?;
        let scale = overlay.scale_factor().map_err(|e| e.to_string())?;
        return Ok(serde_json::json!({"visible":control.visible,"locked":control.locked,"x":position.x,"y":position.y,"scale":scale}));
    } else {
        match action {
            "toggle" => {
                if control.visible { overlay.hide() } else { overlay.show() }.map_err(|e| e.to_string())?;
                control.visible = !control.visible;
            },
            "lock" => {
                let locked = !control.locked;
                overlay.set_ignore_cursor_events(locked).map_err(|e| e.to_string())?;
                overlay.eval(&format!("window.setOverlayLocked({locked})")).map_err(|e| e.to_string())?;
                control.locked = locked;
            },
            "status" => {},
            "center" => center_overlay(&overlay).map_err(|e| e.to_string())?,
            _ => return Err("Ação desconhecida".into())
        }
    }
    Ok(serde_json::json!({"visible":control.visible,"locked":control.locked}))
}

fn center_overlay(overlay: &tauri::WebviewWindow) -> tauri::Result<()> {
    if let Some(monitor) = overlay.current_monitor()? {
        let scale = monitor.scale_factor();
        let size = monitor.size().to_logical::<f64>(scale);
        let origin = monitor.position().to_logical::<f64>(scale);
        let width = overlay.outer_size()?.to_logical::<f64>(overlay.scale_factor()?).width;
        overlay.set_position(tauri::LogicalPosition::new(origin.x + ((size.width-width)/2.0).max(0.0),origin.y+30.0))?;
    }
    Ok(())
}

fn move_overlay(app: &tauri::AppHandle, x: i32, y: i32) -> Result<serde_json::Value, String> {
    let state = app.state::<Mutex<OverlayControl>>();
    let control = state.lock().map_err(|_| "Controle indisponível")?;
    if control.locked || !control.visible { return Err("Arraste bloqueado".into()); }
    app.get_webview_window("overlay").ok_or("Overlay indisponível")?
        .set_position(tauri::PhysicalPosition::new(x,y)).map_err(|e| e.to_string())?;
    Ok(serde_json::json!({"x":x,"y":y}))
}

fn show_panel(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

fn main() {
    let result = tauri::Builder::default()
        .manage(Mutex::new(OverlayControl { visible: true, locked: true }))
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show_panel(app)))
        .plugin(tauri_plugin_clipboard_manager::init())
        .setup(|app| {
            let data_dir = if let Some(test_dir) = std::env::var_os("DBD_TOURNAMENT_DATA_DIR") {
                std::path::PathBuf::from(test_dir)
            } else {
                std::env::current_exe()?.parent().ok_or("Pasta do portátil indisponível")?.join("Dados")
            };
            let (port, overlay_url) = tauri::async_runtime::block_on(server::start(data_dir.clone(), app.handle().clone()))?;
            let base = format!("http://127.0.0.1:{port}");
            let overlay = WebviewWindowBuilder::new(app, "overlay", WebviewUrl::External(format!("{base}/overlay.html?desktop").parse()?))
                .title("DBD Tournament Overlay — Placar")
                .data_directory(data_dir.join("WebView"))
                .inner_size(1440.0, 290.0).position(60.0,30.0)
                .transparent(true).decorations(false).resizable(false)
                .always_on_top(true).skip_taskbar(true).focused(false).shadow(false).build()?;
            center_overlay(&overlay)?;
            overlay.set_ignore_cursor_events(true)?;
            WebviewWindowBuilder::new(app, "main", WebviewUrl::External(format!("{base}/panel.html").parse()?))
                .title("DBD Tournament Overlay · 3.0 Teste 3")
                .data_directory(data_dir.join("WebView"))
                .inner_size(1180.0, 840.0).min_inner_size(900.0, 650.0).build()?;
            let open = MenuItem::with_id(app, "open", "Abrir aplicativo", true, None::<&str>)?;
            let copy = MenuItem::with_id(app, "copy", "Copiar URL da overlay", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Sair e encerrar overlay", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open, &copy, &quit])?;
            let mut tray = TrayIconBuilder::new().tooltip("DBD Tournament Overlay — servidor ativo")
                .menu(&menu).on_menu_event(move |app, event| match event.id.as_ref() {
                    "open" => show_panel(app),
                    "copy" => { let _ = app.clipboard().write_text(&overlay_url); },
                    "quit" => app.exit(0),
                    _ => {}
                });
            if let Some(icon) = app.default_window_icon() { tray = tray.icon(icon.clone()); }
            tray.build(app)?;
            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .run(tauri::generate_context!());
    if let Err(error) = result {
        // Windows GUI builds have no console; display startup failures natively.
        #[cfg(target_os = "windows")]
        {
            use std::os::windows::ffi::OsStrExt;
            #[link(name = "user32")]
            extern "system" { fn MessageBoxW(hwnd: isize, text: *const u16, caption: *const u16, kind: u32) -> i32; }
            let message: Vec<u16> = std::ffi::OsStr::new(&format!("Não foi possível iniciar o aplicativo.\n\n{error}\n\nVerifique se outro servidor está usando a porta 8766."))
                .encode_wide().chain(Some(0)).collect();
            let caption: Vec<u16> = std::ffi::OsStr::new("DBD Tournament Overlay").encode_wide().chain(Some(0)).collect();
            unsafe { MessageBoxW(0, message.as_ptr(), caption.as_ptr(), 0x10); }
        }
        eprintln!("{error}");
        std::process::exit(1);
    }
}
