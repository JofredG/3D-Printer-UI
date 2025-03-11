// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
mod serial_operations;
mod data_operations;

#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            greet,
            serial_operations::list_serial_ports,
            serial_operations::open_serial,
            serial_operations::close_serial,
            serial_operations::write_serial,
            data_operations::rt_parsed_stream
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}