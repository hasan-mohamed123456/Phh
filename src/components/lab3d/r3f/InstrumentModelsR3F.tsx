import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  createCapacitorLabelTexture,
  createContactShadowTexture,
  createDigitalScreenCanvas,
  createLabelPlateTexture,
  drawDigitalScreen,
} from '../labTextures';
import { InstrumentKind } from './workbenchCatalog';

interface InstrumentModelProps {
  kind: InstrumentKind;
  value: number;
  selected: boolean;
  wireHighlight?: boolean;
  running: boolean;
  onClick: () => void;
}

const RubberFeet: React.FC<{ w: number; d: number }> = ({ w, d }) => {
  const positions: [number, number, number][] = [
    [-w / 2 + 0.16, 0.03, -d / 2 + 0.16],
    [w / 2 - 0.16, 0.03, -d / 2 + 0.16],
    [-w / 2 + 0.16, 0.03, d / 2 - 0.16],
    [w / 2 - 0.16, 0.03, d / 2 - 0.16],
  ];
  return (
    <>
      {positions.map((p, idx) => (
        <mesh key={idx} position={p}>
          <cylinderGeometry args={[0.075, 0.09, 0.06, 12]} />
          <meshStandardMaterial color="#0b0f19" roughness={0.92} />
        </mesh>
      ))}
    </>
  );
};

const BananaJack: React.FC<{ position: [number, number, number]; color: string }> = ({ position, color }) => (
  <group position={position}>
    <mesh rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.075, 0.085, 0.08, 16]} />
      <meshStandardMaterial color={color} roughness={0.35} metalness={0.18} />
    </mesh>
    <mesh position={[0, 0, 0.04]}>
      <torusGeometry args={[0.052, 0.013, 8, 16]} />
      <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.2} />
    </mesh>
  </group>
);

const DigitalScreen: React.FC<{
  title: string;
  valueText: string;
  subtitle?: string;
  accent?: string;
  size: [number, number];
  position: [number, number, number];
}> = ({ title, valueText, subtitle = '', accent = '#38bdf8', size, position }) => {
  const screen = useMemo(() => createDigitalScreenCanvas(448, 192), []);

  useEffect(() => {
    drawDigitalScreen(screen.ctx, screen.texture, title, valueText, subtitle, accent);
  }, [screen, title, valueText, subtitle, accent]);

  useEffect(() => () => screen.texture.dispose(), [screen]);

  return (
    <mesh position={position}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={screen.texture} />
    </mesh>
  );
};

const LabelPlate: React.FC<{
  text: string;
  bg?: string;
  fg?: string;
  size: [number, number];
  position: [number, number, number];
  rotation?: [number, number, number];
}> = ({ text, bg = '#0b1d35', fg = '#7dd3fc', size, position, rotation = [0, 0, 0] }) => {
  const tex = useMemo(() => createLabelPlateTexture(text, bg, fg), [text, bg, fg]);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <mesh position={position} rotation={rotation}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={tex} />
    </mesh>
  );
};

const ContactShadow: React.FC<{ sx: number; sz: number }> = ({ sx, sz }) => {
  const tex = useMemo(() => createContactShadowTexture(), []);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <mesh position={[0, 0.014, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[sx, sz]} />
      <meshBasicMaterial map={tex} transparent opacity={0.55} depthWrite={false} />
    </mesh>
  );
};

export const InstrumentModelR3F: React.FC<InstrumentModelProps> = ({
  kind,
  value,
  selected,
  wireHighlight = false,
  running,
  onClick,
}) => {
  const switchPivotRef = useRef<THREE.Group>(null);
  const knifePivotRef = useRef<THREE.Group>(null);
  const compassRef = useRef<THREE.Group>(null);
  const leafLRef = useRef<THREE.Group>(null);
  const leafRRef = useRef<THREE.Group>(null);
  const fluxRef = useRef<THREE.Mesh>(null);
  const rotorRef = useRef<THREE.Group>(null);
  const turbineRef = useRef<THREE.Group>(null);

  const capTex = useMemo(
    () => (kind === 'capacitor' ? createCapacitorLabelTexture(`${Math.round(value)} µF`) : null),
    [kind, value]
  );

  useEffect(() => () => capTex?.dispose(), [capTex]);

  useFrame((state, delta) => {
    const dt = Math.min(0.05, delta);
    if (switchPivotRef.current) {
      const targetAngle = value > 0 ? 0.56 : value < 0 ? -0.56 : 0;
      switchPivotRef.current.rotation.z = THREE.MathUtils.damp(switchPivotRef.current.rotation.z, targetAngle, 9, dt);
    }
    if (knifePivotRef.current) {
      const target = value > 0 ? 0 : 0.78;
      knifePivotRef.current.rotation.z = THREE.MathUtils.damp(knifePivotRef.current.rotation.z, target, 9, dt);
    }
    if (compassRef.current) {
      const target = THREE.MathUtils.degToRad(value) + (running ? Math.sin(state.clock.elapsedTime * 1.8) * 0.05 : 0);
      compassRef.current.rotation.y = THREE.MathUtils.damp(compassRef.current.rotation.y, target, 6, dt);
    }
    if (leafLRef.current && leafRRef.current) {
      const spread = THREE.MathUtils.degToRad(Math.max(2, Math.min(55, value)));
      leafLRef.current.rotation.z = THREE.MathUtils.damp(leafLRef.current.rotation.z, -spread, 8, dt);
      leafRRef.current.rotation.z = THREE.MathUtils.damp(leafRRef.current.rotation.z, spread, 8, dt);
    }
    if (fluxRef.current && running) {
      const mat = fluxRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.16 + Math.abs(Math.sin(state.clock.elapsedTime * 5)) * 0.42;
    }
    if (rotorRef.current && running) {
      rotorRef.current.rotation.z += dt * (value / 60) * 1.8;
    }
    if (turbineRef.current && running) {
      const spd = value >= 5.4 ? value * 0.45 : value * 0.08;
      turbineRef.current.rotation.z -= dt * spd;
    }
  });

  const ringColor = wireHighlight ? '#f97316' : selected ? '#38bdf8' : null;

  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      {ringColor && (
        <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.78, 0.92, 40]} />
          <meshBasicMaterial color={ringColor} transparent opacity={0.92} depthWrite={false} />
        </mesh>
      )}

      {kind === 'psu' && (
        <group>
          <ContactShadow sx={2.05} sz={1.4} />
          <RubberFeet w={1.65} d={1.08} />
          <mesh position={[0, 0.62, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.65, 1.18, 1.08]} />
            <meshStandardMaterial color="#1f2d42" roughness={0.48} metalness={0.38} />
          </mesh>
          <DigitalScreen
            title="DC POWER"
            valueText={`${value.toFixed(0)} V`}
            subtitle={running ? 'ACTIVE' : 'STANDBY'}
            accent="#f8fafc"
            size={[1.32, 0.56]}
            position={[0, 0.78, 0.548]}
          />
          <BananaJack position={[-0.45, 0.25, 0.545]} color="#ef4444" />
          <BananaJack position={[0.45, 0.25, 0.545]} color="#111827" />
        </group>
      )}

      {kind === 'voltmeter' && (
        <group>
          <ContactShadow sx={2.05} sz={1.4} />
          <RubberFeet w={1.68} d={1.08} />
          <mesh position={[0, 0.64, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.68, 1.22, 1.08]} />
            <meshStandardMaterial color="#24354e" roughness={0.46} metalness={0.38} />
          </mesh>
          <DigitalScreen
            title="DC VOLTMETER"
            valueText={`${value.toFixed(2)} V`}
            subtitle="PARALLEL"
            accent="#38bdf8"
            size={[1.36, 0.58]}
            position={[0, 0.8, 0.548]}
          />
          <BananaJack position={[-0.46, 0.24, 0.545]} color="#ef4444" />
          <BananaJack position={[0.46, 0.24, 0.545]} color="#111827" />
        </group>
      )}

      {kind === 'ammeter' && (
        <group>
          <ContactShadow sx={2.0} sz={1.36} />
          <RubberFeet w={1.62} d={1.04} />
          <mesh position={[0, 0.6, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.62, 1.12, 1.04]} />
            <meshStandardMaterial color="#1d3557" roughness={0.46} metalness={0.4} />
          </mesh>
          <DigitalScreen
            title="AMMETER"
            valueText={`${value.toFixed(2)} A`}
            subtitle="SERIES"
            accent="#fbbf24"
            size={[1.3, 0.55]}
            position={[0, 0.74, 0.528]}
          />
          <BananaJack position={[-0.44, 0.24, 0.525]} color="#f97316" />
          <BananaJack position={[0.44, 0.24, 0.525]} color="#111827" />
        </group>
      )}

      {kind === 'galvanometer' && (
        <group>
          <ContactShadow sx={2.0} sz={1.36} />
          <RubberFeet w={1.58} d={1.02} />
          <mesh position={[0, 0.58, 0]} castShadow>
            <boxGeometry args={[1.58, 1.1, 1.02]} />
            <meshStandardMaterial color="#134e4a" roughness={0.46} metalness={0.34} />
          </mesh>
          <DigitalScreen
            title="GALVANOMETER"
            valueText={`${value > 0 ? '+' : ''}${value.toFixed(0)} mA`}
            subtitle="CENTER ZERO"
            accent="#34d399"
            size={[1.28, 0.54]}
            position={[0, 0.74, 0.518]}
          />
          <BananaJack position={[-0.44, 0.22, 0.515]} color="#10b981" />
          <BananaJack position={[0.44, 0.22, 0.515]} color="#111827" />
        </group>
      )}

      {kind === 'ohmmeter' && (
        <group>
          <ContactShadow sx={2.0} sz={1.36} />
          <RubberFeet w={1.58} d={1.02} />
          <mesh position={[0, 0.58, 0]} castShadow>
            <boxGeometry args={[1.58, 1.1, 1.02]} />
            <meshStandardMaterial color="#431407" roughness={0.48} metalness={0.35} />
          </mesh>
          <DigitalScreen
            title="OHMMETER"
            valueText={`${value.toFixed(0)} Ω`}
            subtitle="RESISTANCE"
            accent="#fb923c"
            size={[1.28, 0.54]}
            position={[0, 0.74, 0.518]}
          />
          <BananaJack position={[-0.44, 0.22, 0.515]} color="#f97316" />
          <BananaJack position={[0.44, 0.22, 0.515]} color="#111827" />
        </group>
      )}

      {kind === 'resistor_box' && (
        <group>
          <ContactShadow sx={1.85} sz={1.25} />
          <RubberFeet w={1.5} d={0.96} />
          <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.5, 0.76, 0.96]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.42} metalness={0.48} />
          </mesh>
          <DigitalScreen
            title="RESISTOR"
            valueText={`${value.toFixed(0)} kΩ`}
            subtitle="VARIABLE"
            accent="#38bdf8"
            size={[1.12, 0.42]}
            position={[0, 0.5, 0.488]}
          />
          <mesh position={[0, 0.87, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.19, 0.14, 20]} />
            <meshStandardMaterial color="#0f172a" roughness={0.38} metalness={0.3} />
          </mesh>
          <BananaJack position={[-0.46, 0.2, 0.485]} color="#ef4444" />
          <BananaJack position={[0.46, 0.2, 0.485]} color="#f97316" />
        </group>
      )}

      {kind === 'capacitor' && (
        <group>
          <ContactShadow sx={1.45} sz={1.45} />
          <mesh position={[0, 0.72, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.56, 0.56, 1.38, 36]} />
            <meshStandardMaterial map={capTex} roughness={0.34} metalness={0.18} />
          </mesh>
          <mesh position={[0, 1.43, 0]}>
            <cylinderGeometry args={[0.52, 0.54, 0.06, 36]} />
            <meshStandardMaterial color="#dbeafe" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0, 1.466, 0]}>
            <boxGeometry args={[0.78, 0.02, 0.035]} />
            <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.3} />
          </mesh>
          <mesh position={[0, 1.466, 0]} rotation={[0, Math.PI / 2, 0]}>
            <boxGeometry args={[0.78, 0.02, 0.035]} />
            <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.3} />
          </mesh>
        </group>
      )}

      {kind === 'switch_3way' && (
        <group>
          <ContactShadow sx={1.9} sz={1.15} />
          <RubberFeet w={1.68} d={0.92} />
          <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.68, 0.26, 0.92]} />
            <meshStandardMaterial color="#334155" roughness={0.48} metalness={0.42} />
          </mesh>
          {[-0.56, 0, 0.56].map((px, idx) => (
            <group key={idx} position={[px, 0, 0]}>
              <mesh position={[0, 0.36, 0]}>
                <cylinderGeometry args={[0.065, 0.065, 0.24, 16]} />
                <meshStandardMaterial color="#eab308" metalness={0.92} roughness={0.2} />
              </mesh>
              <LabelPlate
                text={idx === 0 ? 'شحن' : idx === 1 ? 'فصل' : 'تفريغ'}
                size={[0.48, 0.16]}
                position={[0, 0.3, 0.31]}
                rotation={[-Math.PI / 2.2, 0, 0]}
              />
            </group>
          ))}
          <group ref={switchPivotRef} position={[0, 0.38, 0]}>
            <mesh position={[0, 0.24, 0]} castShadow>
              <boxGeometry args={[0.065, 0.5, 0.065]} />
              <meshStandardMaterial color="#f59e0b" metalness={0.92} roughness={0.18} />
            </mesh>
            <mesh position={[0, 0.52, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.085, 0.085, 0.24, 16]} />
              <meshStandardMaterial color="#0ea5e9" roughness={0.32} metalness={0.15} />
            </mesh>
          </group>
        </group>
      )}

      {kind === 'knife_switch' && (
        <group>
          <ContactShadow sx={1.55} sz={0.95} />
          <mesh position={[0, 0.12, 0]} castShadow>
            <boxGeometry args={[1.38, 0.22, 0.72]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.4} />
          </mesh>
          <mesh position={[-0.45, 0.32, 0]}>
            <cylinderGeometry args={[0.07, 0.07, 0.22, 14]} />
            <meshStandardMaterial color="#eab308" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[0.45, 0.32, 0]}>
            <cylinderGeometry args={[0.07, 0.07, 0.22, 14]} />
            <meshStandardMaterial color="#eab308" metalness={0.9} roughness={0.2} />
          </mesh>
          <group ref={knifePivotRef} position={[-0.45, 0.36, 0]}>
            <mesh position={[0.45, 0, 0]} castShadow>
              <boxGeometry args={[0.96, 0.06, 0.08]} />
              <meshStandardMaterial color="#f59e0b" metalness={0.92} roughness={0.2} />
            </mesh>
            <mesh position={[1.02, 0.04, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.08, 0.08, 0.2, 14]} />
              <meshStandardMaterial color="#ef4444" roughness={0.35} />
            </mesh>
          </group>
        </group>
      )}

      {kind === 'fuse_holder' && (
        <group>
          <ContactShadow sx={1.75} sz={0.95} />
          <mesh position={[0, 0.22, 0]} castShadow>
            <boxGeometry args={[1.52, 0.42, 0.68]} />
            <meshStandardMaterial color="#334155" roughness={0.5} metalness={0.4} />
          </mesh>
          <mesh position={[0, 0.62, 0]} rotation={[0, 0, Math.PI / 2]} renderOrder={2}>
            <cylinderGeometry args={[0.18, 0.18, 0.96, 20]} />
            <meshPhysicalMaterial color="#e2e8f0" transparent opacity={0.34} depthWrite={false} />
          </mesh>
          <mesh position={[-0.5, 0.62, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.2, 0.2, 0.18, 18]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.92} roughness={0.2} />
          </mesh>
          <mesh position={[0.5, 0.62, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.2, 0.2, 0.18, 18]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.92} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.62, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.028, 0.028, 0.92, 10]} />
            <meshStandardMaterial color="#facc15" emissive="#f59e0b" emissiveIntensity={0.45} metalness={0.9} />
          </mesh>
        </group>
      )}

      {kind === 'bulb' && (
        <group>
          <ContactShadow sx={1.2} sz={1.2} />
          <mesh position={[0, 0.18, 0]} castShadow>
            <cylinderGeometry args={[0.42, 0.48, 0.36, 24]} />
            <meshStandardMaterial color="#334155" metalness={0.78} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.72, 0]}>
            <sphereGeometry args={[0.44, 28, 28]} />
            <meshStandardMaterial
              color="#fef3c7"
              emissive="#fbbf24"
              emissiveIntensity={running ? (value / 100) * 1.65 : 0.08}
              roughness={0.18}
              transparent
              opacity={0.9}
            />
          </mesh>
          {running && value > 10 && (
            <pointLight position={[0, 0.85, 0]} color="#fbbf24" intensity={(value / 100) * 1.8} distance={4.2} />
          )}
        </group>
      )}

      {kind === 'lemon_cell' && (
        <group>
          <ContactShadow sx={1.35} sz={1.35} />
          <mesh position={[0, 0.72, 0]} renderOrder={2}>
            <cylinderGeometry args={[0.58, 0.54, 1.38, 28]} />
            <meshPhysicalMaterial color="#bae6fd" transparent opacity={0.3} roughness={0.08} depthWrite={false} />
          </mesh>
          <mesh position={[0, 0.52, 0]}>
            <cylinderGeometry args={[0.51, 0.49, 0.9, 28]} />
            <meshStandardMaterial color="#0ea5e9" transparent opacity={0.58} roughness={0.12} />
          </mesh>
          <mesh position={[-0.24, 0.95, 0]} castShadow>
            <boxGeometry args={[0.14, 1.4, 0.05]} />
            <meshStandardMaterial color="#c2410c" metalness={0.92} roughness={0.22} />
          </mesh>
          <mesh position={[0.24, 0.95, 0]} castShadow>
            <boxGeometry args={[0.14, 1.4, 0.05]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.92} roughness={0.26} />
          </mesh>
        </group>
      )}

      {kind === 'electroscope' && (
        <group>
          <ContactShadow sx={1.45} sz={1.45} />
          <mesh position={[0, 0.1, 0]} castShadow>
            <cylinderGeometry args={[0.62, 0.68, 0.2, 28]} />
            <meshStandardMaterial color="#1e293b" roughness={0.52} metalness={0.38} />
          </mesh>
          <mesh position={[0, 0.78, 0]} renderOrder={2}>
            <cylinderGeometry args={[0.55, 0.55, 1.2, 28]} />
            <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.24} roughness={0.08} depthWrite={false} />
          </mesh>
          <mesh position={[0, 1.42, 0]}>
            <cylinderGeometry args={[0.22, 0.19, 0.22, 20]} />
            <meshStandardMaterial color="#92400e" roughness={0.92} />
          </mesh>
          <mesh position={[0, 1.12, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 1.35, 14]} />
            <meshStandardMaterial color="#eab308" metalness={0.94} roughness={0.18} />
          </mesh>
          <mesh position={[0, 1.82, 0]} castShadow>
            <cylinderGeometry args={[0.45, 0.45, 0.08, 28]} />
            <meshStandardMaterial color="#facc15" metalness={0.95} roughness={0.16} />
          </mesh>
          <group ref={leafLRef} position={[-0.03, 0.92, 0]}>
            <mesh position={[0, -0.28, 0]}>
              <boxGeometry args={[0.025, 0.54, 0.14]} />
              <meshStandardMaterial color="#fde047" metalness={0.95} roughness={0.15} />
            </mesh>
          </group>
          <group ref={leafRRef} position={[0.03, 0.92, 0]}>
            <mesh position={[0, -0.28, 0]}>
              <boxGeometry args={[0.025, 0.54, 0.14]} />
              <meshStandardMaterial color="#fde047" metalness={0.95} roughness={0.15} />
            </mesh>
          </group>
        </group>
      )}

      {kind === 'metal_sphere' && (
        <group>
          <ContactShadow sx={1.3} sz={1.3} />
          <mesh position={[0, 0.09, 0]} castShadow>
            <cylinderGeometry args={[0.45, 0.52, 0.16, 24]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.4} />
          </mesh>
          <mesh position={[0, 0.65, 0]}>
            <cylinderGeometry args={[0.075, 0.09, 1.0, 16]} />
            <meshStandardMaterial color="#fef08a" roughness={0.35} />
          </mesh>
          <mesh position={[0, 1.38, 0]} castShadow>
            <sphereGeometry args={[0.48, 32, 32]} />
            <meshStandardMaterial
              color={value > 0 ? '#fca5a5' : value < 0 ? '#7dd3fc' : '#cbd5e1'}
              metalness={0.9}
              roughness={0.16}
            />
          </mesh>
        </group>
      )}

      {kind === 'rubber_rod' && (
        <group>
          <ContactShadow sx={1.5} sz={0.8} />
          <mesh position={[0, 0.1, 0]}>
            <cylinderGeometry args={[0.3, 0.35, 0.18, 20]} />
            <meshStandardMaterial color="#1e293b" roughness={0.55} />
          </mesh>
          <mesh position={[0, 0.6, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 0.88, 12]} />
            <meshStandardMaterial color="#64748b" metalness={0.65} roughness={0.35} />
          </mesh>
          <mesh position={[0, 1.05, 0]} rotation={[0, 0, Math.PI / 2 + THREE.MathUtils.degToRad(value)]} castShadow>
            <cylinderGeometry args={[0.1, 0.1, 1.45, 18]} />
            <meshStandardMaterial color="#eab308" roughness={0.35} metalness={0.22} />
          </mesh>
        </group>
      )}

      {kind === 'bar_magnet' && (
        <group>
          <ContactShadow sx={1.95} sz={0.95} />
          <mesh position={[-0.42, 0.22, 0]} castShadow>
            <boxGeometry args={[0.84, 0.38, 0.56]} />
            <meshStandardMaterial color="#ef4444" roughness={0.34} metalness={0.28} />
          </mesh>
          <mesh position={[0.42, 0.22, 0]} castShadow>
            <boxGeometry args={[0.84, 0.38, 0.56]} />
            <meshStandardMaterial color="#2563eb" roughness={0.34} metalness={0.28} />
          </mesh>
          <LabelPlate text="N" bg="#ef4444" fg="#fff" size={[0.36, 0.32]} position={[-0.54, 0.42, 0]} rotation={[-Math.PI / 2, 0, 0]} />
          <LabelPlate text="S" bg="#2563eb" fg="#fff" size={[0.36, 0.32]} position={[0.54, 0.42, 0]} rotation={[-Math.PI / 2, 0, 0]} />
        </group>
      )}

      {kind === 'compass' && (
        <group>
          <ContactShadow sx={1.2} sz={1.2} />
          <mesh position={[0, 0.1, 0]} castShadow>
            <cylinderGeometry args={[0.52, 0.56, 0.18, 28]} />
            <meshStandardMaterial color="#0f172a" metalness={0.62} roughness={0.28} />
          </mesh>
          <mesh position={[0, 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.45, 28]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} />
          </mesh>
          <group ref={compassRef} position={[0, 0.26, 0]}>
            <mesh position={[0.16, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
              <coneGeometry args={[0.085, 0.36, 8]} />
              <meshStandardMaterial color="#ef4444" roughness={0.3} />
            </mesh>
            <mesh position={[-0.16, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <coneGeometry args={[0.085, 0.36, 8]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.3} />
            </mesh>
          </group>
        </group>
      )}

      {kind === 'solenoid' && (
        <group>
          <ContactShadow sx={1.85} sz={1.1} />
          <mesh position={[0, 0.1, 0]}>
            <boxGeometry args={[1.55, 0.16, 0.82]} />
            <meshStandardMaterial color="#1e293b" roughness={0.52} metalness={0.4} />
          </mesh>
          <mesh position={[0, 0.65, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.26, 0.26, 1.48, 20]} />
            <meshStandardMaterial color="#64748b" metalness={0.9} roughness={0.3} />
          </mesh>
          {[-0.5, -0.33, -0.16, 0, 0.16, 0.33, 0.5].map((x, i) => (
            <mesh key={i} position={[x, 0.65, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.31, 0.042, 10, 24]} />
              <meshStandardMaterial color="#d97706" metalness={0.92} roughness={0.22} />
            </mesh>
          ))}
        </group>
      )}

      {kind === 'ac_generator' && (
        <group>
          <ContactShadow sx={1.8} sz={1.25} />
          <mesh position={[-0.65, 0.65, 0]} castShadow>
            <boxGeometry args={[0.38, 1.0, 0.95]} />
            <meshStandardMaterial color="#ef4444" roughness={0.35} />
          </mesh>
          <mesh position={[0.65, 0.65, 0]} castShadow>
            <boxGeometry args={[0.38, 1.0, 0.95]} />
            <meshStandardMaterial color="#2563eb" roughness={0.35} />
          </mesh>
          <group ref={rotorRef} position={[0, 0.65, 0]}>
            <mesh rotation={[0, 0, Math.PI / 4]}>
              <torusGeometry args={[0.42, 0.04, 10, 4]} />
              <meshStandardMaterial color="#f59e0b" metalness={0.92} roughness={0.2} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.05, 0.05, 1.25, 12]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.9} />
            </mesh>
          </group>
        </group>
      )}

      {kind === 'transformer' && (
        <group>
          <ContactShadow sx={1.9} sz={1.15} />
          <mesh position={[0, 1.38, 0]} castShadow>
            <boxGeometry args={[1.55, 0.28, 0.56]} />
            <meshStandardMaterial color="#475569" metalness={0.88} roughness={0.36} />
          </mesh>
          <mesh position={[0, 0.16, 0]} castShadow>
            <boxGeometry args={[1.55, 0.28, 0.56]} />
            <meshStandardMaterial color="#475569" metalness={0.88} roughness={0.36} />
          </mesh>
          <mesh position={[-0.6, 0.77, 0]} castShadow>
            <boxGeometry args={[0.32, 1.0, 0.56]} />
            <meshStandardMaterial color="#475569" metalness={0.88} roughness={0.36} />
          </mesh>
          <mesh position={[0.6, 0.77, 0]} castShadow>
            <boxGeometry args={[0.32, 1.0, 0.56]} />
            <meshStandardMaterial color="#475569" metalness={0.88} roughness={0.36} />
          </mesh>
          {[0, 1, 2, 3, 4].map((i) => (
            <React.Fragment key={i}>
              <mesh position={[-0.6, 0.44 + i * 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.34, 0.04, 10, 22]} />
                <meshStandardMaterial color="#f97316" metalness={0.9} roughness={0.22} />
              </mesh>
              <mesh position={[0.6, 0.44 + i * 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.34, 0.04, 10, 22]} />
                <meshStandardMaterial color="#0ea5e9" metalness={0.9} roughness={0.22} />
              </mesh>
            </React.Fragment>
          ))}
          <mesh ref={fluxRef} position={[0, 0.77, 0]}>
            <boxGeometry args={[1.3, 0.94, 0.1]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.22} wireframe />
          </mesh>
        </group>
      )}

      {kind === 'solar_panel' && (
        <group>
          <ContactShadow sx={1.7} sz={1.35} />
          <mesh position={[0, 0.35, 0]}>
            <cylinderGeometry args={[0.08, 0.12, 0.7, 14]} />
            <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.78, 0]} rotation={[0.45, 0, 0]} castShadow>
            <boxGeometry args={[1.55, 0.08, 1.05]} />
            <meshStandardMaterial
              color="#0c4a6e"
              emissive="#0284c7"
              emissiveIntensity={running ? (value / 100) * 0.85 : 0.08}
              metalness={0.72}
              roughness={0.18}
            />
          </mesh>
        </group>
      )}

      {kind === 'wind_turbine' && (
        <group>
          <ContactShadow sx={1.15} sz={1.15} />
          <mesh position={[0, 0.92, -0.08]} castShadow>
            <cylinderGeometry args={[0.075, 0.14, 1.84, 16]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.3} />
          </mesh>
          <group ref={turbineRef} position={[0, 1.82, 0.05]}>
            {[0, 1, 2].map((b) => (
              <group key={b} rotation={[0, 0, (b * Math.PI * 2) / 3]}>
                <mesh position={[0, 0.45, 0]}>
                  <boxGeometry args={[0.09, 0.86, 0.03]} />
                  <meshStandardMaterial color="#f8fafc" roughness={0.28} />
                </mesh>
              </group>
            ))}
          </group>
        </group>
      )}
    </group>
  );
};
