use serde::{Deserialize, Serialize};
use std::path::Path;
use std::fs::File;
use std::io::{self, BufRead, BufReader};
use tauri::State;
use crate::serial_operations::SerialConnection;

#[derive(Deserialize)]
pub struct SlicerSettings {
    layer_height: f32,
    infill_density: u32,
    print_speed: u32,
    nozzle_temp: u32,
    bed_temp: u32,
}

#[derive(Debug, Serialize)]
pub struct GCodeProgress {
    current_line: usize,
    total_lines: usize,
    current_command: String,
}

#[tauri::command]
pub async fn convert_stl_to_gcode(
    file_path: String,
    settings: SlicerSettings,
) -> Result<String, String> {
    // Validate file path
    let path = Path::new(&file_path);
    if !path.exists() {
        return Err("File not found".into());
    }

    // Here you would implement the actual STL to G-code conversion
    // This could involve calling an external slicer or implementing your own
    
    // For now, we'll return a placeholder success message
    Ok(format!("G-code generated successfully for: {}", file_path))
} /// Process G-code content line by line and send commands through the serial port 
#[tauri::command]
pub async fn process_gcode_file( content: String, state: State<'_, SerialConnection>,) -> Result<(), String> { 
        let lines: Vec<String> = content
        .lines()
        .map(|s| s.to_string())
        .filter(|line| {
            let trimmed = line.trim();
            !trimmed.is_empty() && !trimmed.starts_with(';')
        })
        .collect();

    let total_lines = lines.len();

    for (i, line) in lines.iter().enumerate() {
        // Get the port lock
        let mut port_lock = state.port.lock().map_err(|_| "Mutex poisoned".to_string())?;
        
        if let Some(ref mut port) = *port_lock {
            // Send the command
            let command = format!("{}\n", line.trim());
            port.write_all(command.as_bytes())
                .map_err(|e| e.to_string())?;
            port.flush().map_err(|e| e.to_string())?;

            // Wait for acknowledgment or add appropriate delay
            // This depends on your printer's firmware and protocol
            std::thread::sleep(std::time::Duration::from_millis(100));
        } else {
            return Err("Serial port not open".into());
        }
    }

    Ok(())
}

/// Get the total number of valid G-code commands in the content
#[tauri::command]
pub async fn get_gcode_line_count(content: String) -> Result<usize, String> {
    let count = content
        .lines()
        .filter(|line| {
            let trimmed = line.trim();
            !trimmed.is_empty() && !trimmed.starts_with(';')
        })
        .count();
    
    Ok(count)
} 
