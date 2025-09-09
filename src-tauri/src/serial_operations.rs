use serialport::SerialPort;
use std::sync::{Arc, Mutex};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;
use tauri::{State, AppHandle, Emitter};
use std::io::{self, Read};
use std::thread;

/// Holds the serial port plus a stop flag for any spawned threads.
pub struct SerialConnection {
    /// The actual serial port, if open, wrapped in Arc<Mutex<>> for thread safety
    pub port: Arc<Mutex<Option<Box<dyn SerialPort + Send>>>>,
    /// A flag to indicate the parsing thread should stop
    pub stop_flag: Arc<AtomicBool>,
}

impl SerialConnection {
    /// Create a new `SerialConnection` with no open port and `stop_flag=false`
    pub fn new() -> Self {
        Self {
            port: Arc::new(Mutex::new(None)), // Initialize port with Arc<Mutex<None>>
            stop_flag: Arc::new(AtomicBool::new(false)),
        }
    }
}

/// Lists all available serial ports on the system
#[tauri::command]
pub fn list_serial_ports() -> Result<Vec<String>, String> {
    match serialport::available_ports() {
        Ok(ports) => Ok(ports.iter().map(|p| p.port_name.clone()).collect()),
        Err(e) => Err(format!("Failed to list ports: {}", e)),
    }
}

/// Opens a new serial connection at the specified port/baud rate
#[tauri::command]
pub async fn open_serial(
    port_name: String,
    baud_rate: u32,
    serial_connection_state: State<'_, SerialConnection>, // Renamed for clarity from serial_connection
) -> Result<String, String> {
    // 1) Reset the stop flag in case it was set by a previous `close_serial`.
    serial_connection_state
        .stop_flag
        .store(false, Ordering::Relaxed);

    // 2) Check if there's already an open connection
    // state.port is Arc<Mutex<Option<Box<dyn SerialPort>>>>
    // lock() is called on the Mutex after dereferencing Arc.
    let mut connection_guard = serial_connection_state.port.lock().map_err(|_| "Mutex poisoned while opening port".to_string())?;
    if connection_guard.is_some() {
        return Err("A serial connection is already open".to_string());
    }

    // 3) Attempt to open the port
    match serialport::new(&port_name, baud_rate)
        .timeout(Duration::from_millis(0)) 
        .open()
    {
        Ok(port) => {
            *connection_guard = Some(port); // Assign to the MutexGuard's content
            let message = format!("Connected to {} at {} baud", port_name, baud_rate);
            println!("{}", message); 
            Ok(message)
        }
        Err(e) => Err(format!("Failed to connect: {}", e)),
    }
}

/// Closes the currently active serial connection and signals the parser thread to stop
#[tauri::command]
pub async fn close_serial(
    serial_connection_state: State<'_, SerialConnection>, // Renamed
) -> Result<String, String> {
    {
        let mut connection_guard = serial_connection_state.port.lock().map_err(|_| "Mutex poisoned while closing port".to_string())?;
        if connection_guard.is_none() {
            return Err("No active serial connection to close".to_string());
        }

        // 1) Set the stop flag so the parsing thread breaks out
        serial_connection_state
            .stop_flag
            .store(true, Ordering::Relaxed);

        // 2) Drop the actual port handle by setting Option to None
        *connection_guard = None;
    }

    Ok("Serial port closed successfully".to_string())
}

#[tauri::command]
pub async fn write_serial(serial_connection_state: State<'_, SerialConnection>, command: String) -> Result<(), String> { // Renamed state
    let mut port_guard = serial_connection_state.port.lock().map_err(|_| "Mutex poisoned while writing to port".to_string())?;
    if let Some(ref mut port_instance) = *port_guard { // port_instance is &mut Box<dyn SerialPort + Send>
        port_instance.write_all(command.as_bytes())
            .map_err(|e| e.to_string())?;
        port_instance.flush()
            .map_err(|e| e.to_string())?;
        Ok(())
    } else {
        Err("Serial port not open".into())
    }
}

#[tauri::command]
pub async fn read_serial(serial_connection_state: State<'_, SerialConnection>) -> Result<String, String> { // Renamed state
    let mut port_guard = serial_connection_state.port.lock().map_err(|_| "Mutex poisoned while reading from port".to_string())?;
    
    if let Some(ref mut port_instance) = *port_guard { // port_instance is &mut Box<dyn SerialPort + Send>
        let mut buffer = [0; 1024];
        match port_instance.read(&mut buffer) {
            Ok(bytes_read) if bytes_read > 0 => {
                Ok(String::from_utf8_lossy(&buffer[..bytes_read]).to_string())
            }
            Ok(_) => Ok("".to_string()), 
            Err(e) => Err(e.to_string()),
        }
    } else {
        Err("Serial port not open".into())
    }
}

#[tauri::command]
pub async fn rt_parsed_stream(
    app_handle: AppHandle,
    serial_connection_state: State<'_, SerialConnection>, 
) -> Result<(), String> {
    
    let port_for_thread = serial_connection_state.port.clone(); // Clone Arc<Mutex<...>>
    let stop_flag_for_thread = serial_connection_state.stop_flag.clone(); // Clone Arc<AtomicBool>
    let app_handle_for_thread = app_handle.clone(); // Clone AppHandle

    thread::spawn(move || {
        let mut buffer = [0; 1024];

        loop {
            if stop_flag_for_thread.load(Ordering::Relaxed) {
                println!("Stopping serial read thread.");
                break;
            }
            
            let mut port_guard = match port_for_thread.lock() { // Lock the cloned Arc<Mutex<...>>
                Ok(guard) => guard,
                Err(_) => {
                    eprintln!("Mutex poisoned in read thread, stopping serial read thread.");
                    stop_flag_for_thread.store(true, Ordering::Relaxed); 
                    if let Err(e) = app_handle_for_thread.emit("serial-error", Some("Serial port mutex poisoned in read thread".to_string())) {
                         eprintln!("Failed to emit serial-error for poisoned mutex: {}", e);
                    }
                    break; 
                }
            };

            if let Some(ref mut port_instance) = *port_guard { // port_instance is &mut Box<dyn SerialPort + Send>
                match port_instance.read(&mut buffer) {
                    Ok(bytes_read) if bytes_read > 0 => {
                        let data = String::from_utf8_lossy(&buffer[..bytes_read]).to_string();
                        if let Err(e) = app_handle_for_thread.emit("telemetry-packet", Some(data.clone())) {
                            eprintln!("Failed to emit telemetry-packet: {}", e);
                        }
                    }
                    Ok(_) => {
                        // No data read
                    }
                    Err(ref e) if e.kind() == io::ErrorKind::TimedOut => {
                        // Timeout is expected
                    }
                    Err(e) => { 
                        eprintln!("Error reading from serial port: {}. Stopping thread.", e);
                        stop_flag_for_thread.store(true, Ordering::Relaxed); 
                        if let Err(emit_err) = app_handle_for_thread.emit("serial-error", Some(format!("Error reading from serial port: {}", e))) {
                            eprintln!("Failed to emit serial-error: {}", emit_err);
                        }
                        break; 
                    }
                }
            } else {
                // Port is not open
            }
            
            drop(port_guard); 
            thread::sleep(Duration::from_millis(20)); 
        }
    });

    Ok(())
}