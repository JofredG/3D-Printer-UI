import React, { useState } from 'react';
import { invoke } from "@tauri-apps/api/core";

interface GCodeUploadProps {
  isConnected: boolean;
}

export function GCodeUpload({ isConnected }: GCodeUploadProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [filePath, setFilePath] = useState<string>("");
  const [currentLine, setCurrentLine] = useState<number>(0);
  const [totalLines, setTotalLines] = useState<number>(0);
  const [isPrinting, setIsPrinting] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.name.toLowerCase().endsWith('.gcode')) {
      setSelectedFile(file);
      
      try {
        // Create a temporary path for the file
        const reader = new FileReader();
        reader.onload = async (e) => {
          const content = e.target?.result as string;
          // Get the total number of GCODE commands in the file
          const count = await invoke('get_gcode_line_count', {
            content: content
          }) as number;
          setTotalLines(count);
          setCurrentLine(0);
          setFilePath(content);
          setError("");
        };
        reader.readAsText(file);
      } catch (err) {
        setError("Failed to read GCODE file");
        console.error(err);
      }
    }
  };

  const startPrinting = async () => {
    if (!filePath || !isConnected) return;

    setIsPrinting(true);
    setError("");

    try {
      await invoke('process_gcode_file', {
        content: filePath
      });
      setIsPrinting(false);
    } catch (err) {
      setError("Failed to process GCODE file");
      console.error(err);
      setIsPrinting(false);
    }
  };

  const stopPrinting = () => {
    setIsPrinting(false);
  };

  return (
    <div className="gcode-upload-container">
      <h3>GCODE File Upload</h3>
      <input
        type="file"
        accept=".gcode"
        onChange={handleFileChange}
        className="file-input"
        disabled={isPrinting}
      />
      {selectedFile && (
        <div className="gcode-controls">
          <p>File: {selectedFile.name}</p>
          <div className="gcode-progress">
            <div className="progress-bar">
              <div 
                className="progress-bar-fill"
                style={{ width: `${(currentLine / totalLines) * 100}%` }}
              />
            </div>
            <div className="gcode-status">
              <div><span>Progress: {currentLine} / {totalLines} lines</span></div>
              <div><span>{((currentLine / totalLines) * 100).toFixed(1)}%</span></div>
            </div>
          </div>
          <button
            onClick={isPrinting ? stopPrinting : startPrinting}
            disabled={!isConnected}
            className={isPrinting ? 'stop-btn' : 'start-btn'}
          >
            {isPrinting ? 'Stop Printing' : 'Start Printing'}
          </button>
        </div>
      )}
      {error && <p className="error-message">{error}</p>}
    </div>
  );
} 
