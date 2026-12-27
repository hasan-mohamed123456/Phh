import React from 'react';
import { Environment, Lightformer } from '@react-three/drei';

interface LabLightingR3FProps {
  isSoftwareGl: boolean;
}

/**
 * Balanced 3-point warm/cool studio lab lighting rig for PHYSICS LAB 3.
 * Uses procedural Lightformers inside <Environment> so metallic brass, chrome,
 * and glass instruments reflect realistically with zero external HDRI downloads.
 */
export const LabLightingR3F: React.FC<LabLightingR3FProps> = ({ isSoftwareGl }) => {
  return (
    <>
      <color attach="background" args={['#071120']} />
      <fogExp2 attach="fog" args={['#071120', 0.032]} />

      {/* Cool sky / dark slate ground bounce */}
      <hemisphereLight args={['#93c5fd', '#0b1628', 0.85]} />

      {/* Warm overhead key light casting crisp workbench shadows */}
      <directionalLight
        position={[6.5, 11.5, 7.5]}
        intensity={1.95}
        color="#fff3dc"
        castShadow={!isSoftwareGl}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-7.5}
        shadow-camera-right={7.5}
        shadow-camera-top={6.5}
        shadow-camera-bottom={-6.5}
        shadow-camera-near={1}
        shadow-camera-far={28}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />

      {/* Electric blue rim/back light for crisp silhouette separation */}
      <directionalLight position={[-7.5, 6.2, -6.5]} intensity={1.05} color="#38bdf8" />

      {/* Soft front fill so digital screen bezels stay legible */}
      <directionalLight position={[0, 4.5, 8.5]} intensity={0.45} color="#bae6fd" />

      {/* Subtle overhead workbench task light */}
      <pointLight position={[0, 5.2, 0.5]} intensity={0.9} distance={14} decay={2} color="#e0f2fe" />

      {/* Procedural studio softboxes for PBR metallic & glass reflections */}
      <Environment resolution={isSoftwareGl ? 64 : 256} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.4}
          position={[0, 6, 2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[12, 4, 1]}
          color="#e0f2fe"
        />
        <Lightformer
          form="rect"
          intensity={1.8}
          position={[-8, 3, -2]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[8, 4, 1]}
          color="#38bdf8"
        />
        <Lightformer
          form="rect"
          intensity={1.6}
          position={[8, 4, 2]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[8, 4, 1]}
          color="#fff4e0"
        />
        <Lightformer
          form="ring"
          intensity={1.1}
          position={[0, 3, -7]}
          rotation={[0, 0, 0]}
          scale={6}
          color="#0ea5e9"
        />
      </Environment>
    </>
  );
};
