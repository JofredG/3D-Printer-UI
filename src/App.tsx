import { useState, useEffect } from "react";
import reactLogo from "./assets/react.svg";
import { invoke } from "@tauri-apps/api/core";
import "./App.css";
import { FileUpload } from './components/FileUpload';
import { GCodeUpload } from './components/GCodeUpload';
//import { SerialMonitor } from './components/SerialMonitor';

function App() {
  const [greetMsg, setGreetMsg] = useState("");
  const [name, setName] = useState("");
  const [availablePorts, setAvailablePorts] = useState<string[]>([]);
  const [selectedPort, setSelectedPort] = useState<string>("");
  const [isConnected, setIsConnected] = useState<boolean>(false);

  // Function to get available ports using the list_serial_ports command
  async function getAvailablePorts() {
    try {
      const ports = await invoke('list_serial_ports') as string[];
      setAvailablePorts(ports);
    } catch (error) {
      console.error('Failed to get available ports:', error);
    }
  }

  // Update connectToPort to start the stream after connection
  async function connectToPort(portName: string) {
    if (!portName) return;
    try {
      const result = await invoke('open_serial', { 
        portName, 
        baudRate: 115200 // Updated to common 3D printer baud rate
      });
      console.log(result);
      setIsConnected(true);
    } catch (error) {
      console.error('Failed to connect:', error);
      setIsConnected(false);
    }
  }

  // Update disconnectPort to clean up
  async function disconnectPort() {
    try {
      const result = await invoke('close_serial');
      console.log(result);
      setSelectedPort('');
      setIsConnected(false);
    } catch (error) {
      console.error('Failed to disconnect:', error);
    }
  }

  // Load available ports when component mounts
  useEffect(() => {
    getAvailablePorts();
  }, []);

  async function greet() {
    // Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
    setGreetMsg(await invoke("greet", { name }));
  }

  return (
    <main className="container">
      <h1>3D Printer On Wheels UI</h1>
      {/* Add FileUpload component */}
      <FileUpload />

      {/* Serial Port Selection */}
      <div className="row">
        <select 
          value={selectedPort}
          onChange={(e) => setSelectedPort(e.target.value)}
          className="port-select"
        >
          <option value="">Select a port...</option>
          {availablePorts.map((port) => (
            <option key={port} value={port}>
              {port}
            </option>
          ))}
        </select>
        <button onClick={getAvailablePorts}>Refresh Ports</button>
        <button 
          onClick={() => connectToPort(selectedPort)}
          disabled={!selectedPort}
        >
          Connect
        </button>
        <button onClick={disconnectPort}>
          Disconnect
        </button>
      </div>

      {/* GCode Upload Component */}
      <GCodeUpload isConnected={isConnected} />

      {/* Serial Monitor Component */}
      <SerialMonitor isConnected={isConnected} />

      <div className="row">
        <a href="https://vitejs.dev" target="_blank">
          <img src="/vite.svg" className="logo vite" alt="Vite logo" />
        </a>
        <a href="https://tauri.app" target="_blank">
          <img src="/tauri.svg" className="logo tauri" alt="Tauri logo" />
        </a>
        <a href="https://reactjs.org" target="_blank">
          <img src={reactLogo} className="logo react" alt="React logo" />
        </a>
      </div>
      <p>Click on the Tauri, Vite, and React logos to learn more.</p>

      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          greet();
        }}
      >
        <input
          id="greet-input"
          onChange={(e) => setName(e.currentTarget.value)}
          placeholder="Enter a name..."
        />
        <button type="submit">Greet</button>
      </form>
      <p>{greetMsg}</p>
    </main>
  );
}

export default App;
