import React, { useState } from 'react';
import { STLViewer } from './STLViewer';

export function FileUpload() {
  const [selectedFile, setSelectedFile] = useState<string | null>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setSelectedFile(url);
    }
  };

  return (
    <div className="file-upload-container">
      <input
        type="file"
        accept=".stl"
        onChange={handleFileChange}
        className="file-input"
      />
      {selectedFile && <STLViewer modelUrl={selectedFile} />}
    </div>
  );
} 