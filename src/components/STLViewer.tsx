import React, { useRef, useState, forwardRef, useImperativeHandle } from 'react';
import { Canvas } from '@react-three/fiber';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { OrbitControls, Stage, Grid } from '@react-three/drei';
import * as THREE from 'three';

interface ModelProps {
  url: string;
}

interface ModelRef {
  rotate: (axis: 'x' | 'y' | 'z', angle: number) => void;
}

const Model = forwardRef<ModelRef, ModelProps>(({ url }, ref) => {
  const [geometry, setGeometry] = useState<THREE.BufferGeometry | null>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  
  useImperativeHandle(ref, () => ({
    rotate: (axis: 'x' | 'y' | 'z', angle: number) => {
      if (meshRef.current) {
        if (axis === 'x') meshRef.current.rotation.x += angle;
        if (axis === 'y') meshRef.current.rotation.y += angle;
        if (axis === 'z') meshRef.current.rotation.z += angle;
      }
    }
  }));

  React.useEffect(() => {
    const loader = new STLLoader();
    loader.load(url, (geometry) => {
      setGeometry(geometry);
    });
  }, [url]);

  if (!geometry) {
    return null;
  }

  return (
    <mesh ref={meshRef} geometry={geometry}>
      <meshStandardMaterial color="gray" />
    </mesh>
  );
});

interface STLViewerProps {
  modelUrl: string;
}

export function STLViewer({ modelUrl }: STLViewerProps) {
  const modelRef = useRef<ModelRef>(null);

  return (
    <div>
      <div style={{ marginBottom: "10px" }}>
        <button onClick={() => modelRef.current?.rotate('x', Math.PI/2)}>Rotate X 90°</button>
        <button onClick={() => modelRef.current?.rotate('y', Math.PI/2)}>Rotate Y 90°</button>
        <button onClick={() => modelRef.current?.rotate('z', Math.PI/2)}>Rotate Z 90°</button>
      </div>
      <div style={{ width: '100%', height: '400px' }}>
        <Canvas camera={{ position: [100, 100, 100], fov: 50 }}>
          <Stage environment="studio" intensity={0.5}>
            <Model ref={modelRef} url={modelUrl} />
            <axesHelper args={[50]} />
            <Grid
              args={[200, 200]}
              cellSize={10}
              cellThickness={1}
              cellColor="#6f6f6f"
              sectionSize={50}
              sectionThickness={2}
              sectionColor="#9d4b4b"
              fadeDistance={400}
              fadeStrength={1}
              followCamera={false}
              position={[0, -0.01, 0]}
            />
          </Stage>
          <OrbitControls makeDefault />
        </Canvas>
      </div>
    </div>
  );
} 