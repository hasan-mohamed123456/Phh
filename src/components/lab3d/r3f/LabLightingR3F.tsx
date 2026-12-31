import React from 'react';
import { Environment, Lightformer } from '@react-three/drei';

interface LabLightingR3FProps {
  isSoftwareGl: boolean;
}

/**
 * Refined golden-daylight architectural photography lighting rig.
 * Balanced warm sun key + sky hemisphere + crisp specular softboxes bring honey-oak,
 * champagne brass, glass, copper coils, and anodized instruments to life.
 */
export const LabLightingR3F: React.FC<LabLightingR3FProps> = ({ isSoftwareGl }) => {
  return (
    <>
      <color attach="background" args={['#061020']} />
      <fogExp2 attach="fog" args={['#061020', 0.016]} />

      {/* Cool-blue overhead studio skylight + deep navy table bounce */}
      <hemisphereLight args={['#e0f2fe', '#0b1930', 1.05]} />

      {/* Primary angled warm-white key casting crisp soft shadows */}
      <directionalLight
        position={[6.4, 12.8, 5.8]}
        intensity={2.25}
        color="#fffaf2"
        castShadow={!isSoftwareGl}
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-7.8}
        shadow-camera-right={7.8}
        shadow-camera-top={6.8}
        shadow-camera-bottom={-6.8}
        shadow-camera-near={1}
        shadow-camera-far={30}
        shadow-bias={-0.00035}
        shadow-normalBias={0.022}
      />

      {/* Electric-blue cool side rim light for dark-navy anodized separation */}
      <directionalLight position={[-8.4, 6.6, -5.6]} intensity={0.98} color="#38bdf8" />

      {/* Balanced front fill for crisp instrument faces, dials & terminals */}
      <directionalLight position={[0, 6.2, 9.2]} intensity={0.82} color="#dbeafe" />

      {/* Subtle warm brass specular kicker */}
      <pointLight position={[5.6, 4.2, -3.4]} intensity={0.8} distance={16} decay={2} color="#fde68a" />

      {/* Subtle electric-blue accent glow hovering behind the workbench */}
      <pointLight position={[-5.4, 3.6, -2.8]} intensity={1.15} distance={16} decay={2} color="#38bdf8" />

      {/* Procedural dark-studio softbox reflections for metal, glass & anodized surfaces */}
      <Environment resolution={isSoftwareGl ? 64 : 256} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.6}
          position={[0, 7.6, 1.4]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[16, 6.2, 1]}
          color="#f0f9ff"
        />
        <Lightformer
          form="rect"
          intensity={2.1}
          position={[-8.6, 3.6, -1]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[10, 4.8, 1]}
          color="#7dd3fc"
        />
        <Lightformer
          form="rect"
          intensity={1.6}
          position={[8.5, 4.2, 2.2]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[10, 4.5, 1]}
          color="#e0e7ff"
        />
        <Lightformer
          form="ring"
          intensity={1.6}
          position={[0, 4.6, -8.2]}
          rotation={[0, 0, 0]}
          scale={8.0}
          color="#38bdf8"
        />
      </Environment>
    </>
  );
};
