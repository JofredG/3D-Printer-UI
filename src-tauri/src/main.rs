// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod serial_operations;
mod data_operations;
use serial_operations::SerialConnection;

fn main() {
    tauri::Builder::default()
        .manage(SerialConnection::new())
        .invoke_handler(tauri::generate_handler![
            serial_operations::list_serial_ports,
            serial_operations::open_serial,
            serial_operations::close_serial,
            serial_operations::write_serial,
            serial_operations::read_serial,
            data_operations::rt_parsed_stream,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
