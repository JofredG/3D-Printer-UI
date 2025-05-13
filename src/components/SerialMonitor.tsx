import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from '@tauri-apps/api/event';

interface SerialMonitorProps {
  isConnected: boolean;
}

export function SerialMonitor({ isConnected }: SerialMonitorProps) {
  const [serialMessage, setSerialMessage] = useState<string>("");
  const [serialOutput, setSerialOutput] = useState<string[]>([]);

  useEffect(() => {
    if (isConnected) {
      startSerialRead();
    }
  }, [isConnected]);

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

  async function sendSerialData(data: string) {
    try {
      await invoke('write_serial', { command: data });
      console.log('Data sent:', data);
    } catch (error) {
      console.error('Failed to send data:', error);
    }
  }

  return (
    <>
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
          <h3 style={{ color: 'black' }}>Serial Monitor</h3>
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
    </>
  );
} 