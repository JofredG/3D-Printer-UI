// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod serial_operations;
mod gcode_operations;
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
            serial_operations::rt_parsed_stream,
            gcode_operations::process_gcode_file,
            gcode_operations::get_gcode_line_count,
            gcode_operations::convert_stl_to_gcode
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
