import { useState, useEffect } from "react";
import reactLogo from "./assets/react.svg";
import { invoke } from "@tauri-apps/api/core";
import { listen } from '@tauri-apps/api/event';
import "./App.css";
import { FileUpload } from './components/FileUpload';

function App() {
  const [greetMsg, setGreetMsg] = useState("");
  const [name, setName] = useState("");
  const [availablePorts, setAvailablePorts] = useState<string[]>([]);
  const [selectedPort, setSelectedPort] = useState<string>("");
  const [serialMessage, setSerialMessage] = useState<string>("");
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [serialOutput, setSerialOutput] = useState<string[]>([]);
  const [isReading, setIsReading] = useState<boolean>(false);

  // Function to get available ports using the list_serial_ports command
  async function getAvailablePorts() {
    try {
      const ports = await invoke('list_serial_ports') as string[];
      setAvailablePorts(ports);
    } catch (error) {
      console.error('Failed to get available ports:', error);
    }
  }

  // Replace the startSerialRead function with this:
  async function startSerialRead() {
    try {
      // Start the parsing thread
      await invoke('rt_parsed_stream');
      
      // Listen for telemetry-packet events
      const unlisten = await listen('telemetry-packet', (event: any) => {
        const data = event.payload;
        // Format the data as needed
        const formattedData = JSON.stringify(data);
        setSerialOutput(prev => [...prev, formattedData].slice(-100));
      });

      // Clean up listener when component unmounts
      return () => {
        unlisten();
      };
    } catch (error) {
      console.error('Failed to start serial read:', error);
    }
  }

  // Update connectToPort to start the stream after connection
  async function connectToPort(portName: string) {
    if (!portName) return;
    try {
      const result = await invoke('open_serial', { 
        portName, 
        baudRate: 9600
      });
      console.log(result);
      setIsConnected(true);
      startSerialRead(); // Start the event listener after connection
    } catch (error) {
      console.error('Failed to connect:', error);
      setIsConnected(false);
    }
  }

  // Update disconnectPort to clean up
  async function disconnectPort() {
    try {
      setIsReading(false);
      const result = await invoke('close_serial');
      console.log(result);
      setSelectedPort('');
      setIsConnected(false);
      setSerialOutput([]); // Clear output
    } catch (error) {
      console.error('Failed to disconnect:', error);
    }
  }

  // Add function to send serial data
  async function sendSerialData(data: string) {
    try {
      await invoke('write_serial', { command: data });
      console.log('Data sent:', data);
    } catch (error) {
      console.error('Failed to send data:', error);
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

      {/* Add Serial Communication UI */}
      <div className="row">
        <input
          type="text"
          value={serialMessage}
          onChange={(e) => setSerialMessage(e.target.value)}
          placeholder="Enter message to send..."
          disabled={!isConnected}
        />
        <button 
          onClick={() => {
            sendSerialData(serialMessage);
            setSerialMessage(""); // Clear input after sending
          }}
          disabled={!isConnected || !serialMessage}
        >
          Send
        </button>
      </div>

      {/* Serial Monitor Window */}
      <div className="serial-monitor">
        <div className="monitor-header">
          <h3>Serial Monitor</h3>
          <button 
            onClick={() => setSerialOutput([])}
            disabled={!isConnected}
          >
            Clear
          </button>
        </div>
        <div className="monitor-content">
          {serialOutput.map((line, index) => (
            <div key={index} className="monitor-line">
              {line}
            </div>
          ))}
        </div>
      </div>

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
