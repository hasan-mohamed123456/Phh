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
import { INSTRUMENT_MAP, InstrumentKind, WireTerminal } from './workbenchCatalog';

export interface InstrumentLiveState {
  displayValue?: string;
  displaySub?: string;
  displayAccent?: string;
  bulbGlow?: number;
  circuitClosed?: boolean;
  compassAngleRad?: number;
  fieldActive?: boolean;
  leafAngleDeg?: number;
  motorSpeed?: number;
  heatGlow?: number;
  ironAngleRad?: number;
  buzzerActive?: boolean;
  lightFactor?: number;
}

interface InstrumentModelProps {
  kind: InstrumentKind;
  value: number;
  selected: boolean;
  wireHighlight?: boolean;
  showTerminals?: boolean;
  activeTerminal?: WireTerminal;
  running: boolean;
  liveState?: InstrumentLiveState;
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

const BananaJack: React.FC<{ position: [number, number, number]; color: string; pulse?: boolean }> = ({
  position,
  color,
  pulse = false,
}) => (
  <group position={position}>
    <mesh rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.078, 0.088, 0.085, 16]} />
      <meshStandardMaterial
        color={color}
        emissive={pulse ? color : '#000000'}
        emissiveIntensity={pulse ? 1.1 : 0}
        roughness={0.32}
        metalness={0.18}
      />
    </mesh>
    <mesh position={[0, 0, 0.045]}>
      <torusGeometry args={[0.054, 0.014, 8, 16]} />
      <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.2} />
    </mesh>
    {pulse && (
      <mesh position={[0, 0, 0.055]}>
        <ringGeometry args={[0.09, 0.135, 20]} />
        <meshBasicMaterial color={color} transparent opacity={0.9} side={THREE.DoubleSide} />
      </mesh>
    )}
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

const MagneticFieldRings: React.FC<{ active: boolean; scale?: number }> = ({ active, scale = 1 }) => {
  const grpRef = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!grpRef.current || !active) return;
    const s = scale * (0.94 + Math.sin(state.clock.elapsedTime * 3) * 0.06);
    grpRef.current.scale.set(s, s, s);
  });
  if (!active) return null;
  return (
    <group ref={grpRef} position={[0, 0.28, 0]}>
      {[0.72, 1.05, 1.38].map((r, idx) => (
        <mesh key={idx} rotation={[0, Math.PI / 2, 0]} position={[0, 0.06, 0]}>
          <torusGeometry args={[r, 0.016, 8, 36]} />
          <meshBasicMaterial color={idx % 2 === 0 ? '#38bdf8' : '#ef4444'} transparent opacity={0.34} />
        </mesh>
      ))}
    </group>
  );
};

export const InstrumentModelR3F: React.FC<InstrumentModelProps> = ({
  kind,
  value,
  selected,
  wireHighlight = false,
  showTerminals = false,
  activeTerminal = 'pos',
  running,
  liveState,
  onClick,
}) => {
  const switchPivotRef = useRef<THREE.Group>(null);
  const knifePivotRef = useRef<THREE.Group>(null);
  const compassRef = useRef<THREE.Group>(null);
  const filingsRef = useRef<THREE.Group>(null);
  const leafLRef = useRef<THREE.Group>(null);
  const leafRRef = useRef<THREE.Group>(null);
  const fluxRef = useRef<THREE.Mesh>(null);
  const rotorRef = useRef<THREE.Group>(null);
  const turbineRef = useRef<THREE.Group>(null);
  const motorShaftRef = useRef<THREE.Group>(null);
  const fanRef = useRef<THREE.Group>(null);
  const buzzerRef = useRef<THREE.Mesh>(null);
  const handCrankRef = useRef<THREE.Group>(null);
  const sparkRef = useRef<THREE.Mesh>(null);

  const spec = INSTRUMENT_MAP[kind];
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
      const target = value > 0 ? 0 : 0.82;
      knifePivotRef.current.rotation.z = THREE.MathUtils.damp(knifePivotRef.current.rotation.z, target, 10, dt);
    }
    if (compassRef.current) {
      const target =
        liveState?.compassAngleRad !== undefined
          ? liveState.compassAngleRad
          : THREE.MathUtils.degToRad(value);
      // Smooth shortest-angle rotation
      let diff = target - compassRef.current.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      compassRef.current.rotation.y += diff * Math.min(1, dt * 8);
    }
    if (filingsRef.current && liveState?.ironAngleRad !== undefined) {
      filingsRef.current.rotation.y = THREE.MathUtils.damp(
        filingsRef.current.rotation.y,
        liveState.ironAngleRad,
        6,
        dt
      );
    }
    if (leafLRef.current && leafRRef.current) {
      const deg = liveState?.leafAngleDeg !== undefined ? liveState.leafAngleDeg : value;
      const spread = THREE.MathUtils.degToRad(Math.max(2, Math.min(58, deg)));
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
    if (handCrankRef.current && running && value > 0) {
      handCrankRef.current.rotation.z -= dt * (value * 0.45);
    }
    if (turbineRef.current && running) {
      const spd = value >= 5.4 ? value * 0.45 : value * 0.08;
      turbineRef.current.rotation.z -= dt * spd;
    }
    if (motorShaftRef.current && liveState?.motorSpeed) {
      motorShaftRef.current.rotation.z += dt * liveState.motorSpeed;
    }
    if (fanRef.current && liveState?.motorSpeed) {
      fanRef.current.rotation.z -= dt * liveState.motorSpeed * 1.5;
    }
    if (buzzerRef.current) {
      if (liveState?.buzzerActive) {
        const sc = 1 + Math.abs(Math.sin(state.clock.elapsedTime * 22)) * 0.35;
        buzzerRef.current.scale.set(sc, sc, sc);
      } else {
        buzzerRef.current.scale.set(0.01, 0.01, 0.01);
      }
    }
    if (sparkRef.current) {
      sparkRef.current.visible = running && value >= 15;
      if (sparkRef.current.visible) {
        const s = 0.7 + Math.random() * 0.65;
        sparkRef.current.scale.set(s, s, s);
      }
    }
  });

  const ringColor = wireHighlight ? '#ef4444' : selected ? '#38bdf8' : null;
  const glowVal = liveState?.bulbGlow ?? 0;
  const motorSpd = liveState?.motorSpeed ?? 0;
  const heatVal = liveState?.heatGlow ?? 0;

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

      {/* Optional pulsing terminal jack overlays when wiring */}
      {showTerminals && spec.posOffset && (
        <BananaJack position={spec.posOffset} color="#ef4444" pulse={activeTerminal === 'pos'} />
      )}
      {showTerminals && spec.negOffset && (
        <BananaJack position={spec.negOffset} color="#2563eb" pulse={activeTerminal === 'neg'} />
      )}

      {/* ───────── POWER & SOURCES ───────── */}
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
            valueText={liveState?.displayValue ?? `${value.toFixed(0)} V`}
            subtitle={liveState?.displaySub ?? (running ? 'ACTIVE' : 'STANDBY')}
            accent={liveState?.displayAccent ?? '#f8fafc'}
            size={[1.32, 0.56]}
            position={[0, 0.78, 0.548]}
          />
          <BananaJack position={[-0.45, 0.25, 0.545]} color="#ef4444" />
          <BananaJack position={[0.45, 0.25, 0.545]} color="#2563eb" />
        </group>
      )}

      {kind === 'battery_1_5v' && (
        <group>
          <ContactShadow sx={1.45} sz={0.85} />
          <mesh position={[0, 0.32, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.28, 0.28, 0.96, 24]} />
            <meshStandardMaterial color="#0f172a" roughness={0.35} metalness={0.4} />
          </mesh>
          <mesh position={[-0.28, 0.32, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.285, 0.285, 0.34, 24]} />
            <meshStandardMaterial color="#eab308" metalness={0.55} roughness={0.3} />
          </mesh>
          <mesh position={[-0.52, 0.32, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.1, 0.1, 0.12, 16]} />
            <meshStandardMaterial color="#ef4444" metalness={0.85} roughness={0.2} />
          </mesh>
          <LabelPlate text="1.5V +" bg="#b91c1c" fg="#fff" size={[0.38, 0.2]} position={[-0.25, 0.62, 0]} rotation={[-Math.PI / 2, 0, 0]} />
          <LabelPlate text="−" bg="#1d4ed8" fg="#fff" size={[0.25, 0.2]} position={[0.3, 0.62, 0]} rotation={[-Math.PI / 2, 0, 0]} />
        </group>
      )}

      {kind === 'battery_9v' && (
        <group>
          <ContactShadow sx={1.2} sz={0.95} />
          <mesh position={[0, 0.5, 0]} castShadow>
            <boxGeometry args={[0.88, 0.96, 0.52]} />
            <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.35} />
          </mesh>
          <mesh position={[0, 0.68, 0.265]}>
            <planeGeometry args={[0.76, 0.42]} />
            <meshBasicMaterial color="#f59e0b" />
          </mesh>
          <LabelPlate text="9V DC" bg="#f59e0b" fg="#071120" size={[0.68, 0.28]} position={[0, 0.68, 0.27]} />
          <BananaJack position={[-0.22, 1.01, 0.08]} color="#ef4444" />
          <BananaJack position={[0.22, 1.01, 0.08]} color="#2563eb" />
        </group>
      )}

      {kind === 'car_battery' && (
        <group>
          <ContactShadow sx={1.75} sz={1.25} />
          <mesh position={[0, 0.46, 0]} castShadow>
            <boxGeometry args={[1.42, 0.88, 0.92]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.28} />
          </mesh>
          <mesh position={[0, 0.92, 0]}>
            <boxGeometry args={[1.46, 0.1, 0.96]} />
            <meshStandardMaterial color="#334155" roughness={0.42} />
          </mesh>
          <DigitalScreen
            title="12V LEAD-ACID"
            valueText={`${value.toFixed(0)} V`}
            subtitle={liveState?.displaySub ?? 'HIGH CURRENT'}
            accent="#facc15"
            size={[1.05, 0.42]}
            position={[0, 0.48, 0.468]}
          />
          <BananaJack position={[-0.45, 0.98, 0.25]} color="#ef4444" />
          <BananaJack position={[0.45, 0.98, 0.25]} color="#2563eb" />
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
          <LabelPlate text="Cu+" bg="#ef4444" fg="#fff" size={[0.3, 0.16]} position={[-0.24, 1.72, 0]} />
          <LabelPlate text="Zn−" bg="#2563eb" fg="#fff" size={[0.3, 0.16]} position={[0.24, 1.72, 0]} />
        </group>
      )}

      {kind === 'hand_generator' && (
        <group>
          <ContactShadow sx={1.5} sz={1.1} />
          <mesh position={[0, 0.42, 0]} castShadow>
            <boxGeometry args={[1.15, 0.72, 0.72]} />
            <meshStandardMaterial color="#334155" roughness={0.46} metalness={0.45} />
          </mesh>
          <group ref={handCrankRef} position={[0.62, 0.48, 0]}>
            <mesh position={[0, 0.22, 0]}>
              <boxGeometry args={[0.08, 0.46, 0.08]} />
              <meshStandardMaterial color="#f59e0b" metalness={0.85} roughness={0.22} />
            </mesh>
            <mesh position={[0.12, 0.42, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.06, 0.06, 0.24, 12]} />
              <meshStandardMaterial color="#ef4444" roughness={0.35} />
            </mesh>
          </group>
          <DigitalScreen
            title="DYNAMO"
            valueText={`${value.toFixed(0)} V`}
            subtitle="HAND CRANK"
            accent="#fbbf24"
            size={[0.88, 0.36]}
            position={[0, 0.48, 0.368]}
          />
          <BananaJack position={[-0.4, 0.22, 0.365]} color="#ef4444" />
          <BananaJack position={[0.4, 0.22, 0.365]} color="#2563eb" />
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
          <BananaJack position={[-0.45, 0.24, 0.45]} color="#ef4444" />
          <BananaJack position={[0.45, 0.24, 0.45]} color="#2563eb" />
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
                <meshStandardMaterial color="#ef4444" metalness={0.9} roughness={0.22} />
              </mesh>
              <mesh position={[0.6, 0.44 + i * 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.34, 0.04, 10, 22]} />
                <meshStandardMaterial color="#2563eb" metalness={0.9} roughness={0.22} />
              </mesh>
            </React.Fragment>
          ))}
          <mesh ref={fluxRef} position={[0, 0.77, 0]}>
            <boxGeometry args={[1.3, 0.94, 0.1]} />
            <meshBasicMaterial color="#38bdf8" transparent opacity={0.22} wireframe />
          </mesh>
        </group>
      )}

      {/* ───────── MEASURING INSTRUMENTS ───────── */}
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
            valueText={liveState?.displayValue ?? '0.00 V'}
            subtitle={liveState?.displaySub ?? 'UNWIRED'}
            accent={liveState?.displayAccent ?? '#38bdf8'}
            size={[1.36, 0.58]}
            position={[0, 0.8, 0.548]}
          />
          <BananaJack position={[-0.46, 0.24, 0.545]} color="#ef4444" />
          <BananaJack position={[0.46, 0.24, 0.545]} color="#2563eb" />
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
            valueText={liveState?.displayValue ?? '0.00 A'}
            subtitle={liveState?.displaySub ?? 'UNWIRED'}
            accent={liveState?.displayAccent ?? '#fbbf24'}
            size={[1.3, 0.55]}
            position={[0, 0.74, 0.528]}
          />
          <BananaJack position={[-0.44, 0.24, 0.525]} color="#ef4444" />
          <BananaJack position={[0.44, 0.24, 0.525]} color="#2563eb" />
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
            valueText={liveState?.displayValue ?? '0 mA'}
            subtitle={liveState?.displaySub ?? 'CENTER ZERO'}
            accent={liveState?.displayAccent ?? '#34d399'}
            size={[1.28, 0.54]}
            position={[0, 0.74, 0.518]}
          />
          <BananaJack position={[-0.44, 0.22, 0.515]} color="#ef4444" />
          <BananaJack position={[0.44, 0.22, 0.515]} color="#2563eb" />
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
            valueText={liveState?.displayValue ?? '0 Ω'}
            subtitle={liveState?.displaySub ?? 'RESISTANCE'}
            accent="#fb923c"
            size={[1.28, 0.54]}
            position={[0, 0.74, 0.518]}
          />
          <BananaJack position={[-0.44, 0.22, 0.515]} color="#ef4444" />
          <BananaJack position={[0.44, 0.22, 0.515]} color="#2563eb" />
        </group>
      )}

      {kind === 'multimeter' && (
        <group>
          <ContactShadow sx={1.45} sz={1.05} />
          <mesh position={[0, 0.62, 0]} castShadow>
            <boxGeometry args={[1.18, 1.2, 0.68]} />
            <meshStandardMaterial color="#eab308" roughness={0.38} metalness={0.18} />
          </mesh>
          <DigitalScreen
            title="MULTIMETER"
            valueText={liveState?.displayValue ?? '0.00 A'}
            subtitle={liveState?.displaySub ?? 'DMM'}
            accent={liveState?.displayAccent ?? '#f8fafc'}
            size={[0.96, 0.44]}
            position={[0, 0.9, 0.348]}
          />
          <mesh position={[0, 0.46, 0.35]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.18, 0.18, 0.05, 18]} />
            <meshStandardMaterial color="#0f172a" roughness={0.4} />
          </mesh>
          <BananaJack position={[-0.36, 0.22, 0.345]} color="#ef4444" />
          <BananaJack position={[0.36, 0.22, 0.345]} color="#2563eb" />
        </group>
      )}

      {kind === 'oscilloscope' && (
        <group>
          <ContactShadow sx={2.0} sz={1.35} />
          <mesh position={[0, 0.66, 0]} castShadow>
            <boxGeometry args={[1.7, 1.2, 0.98]} />
            <meshStandardMaterial color="#1e293b" roughness={0.44} metalness={0.45} />
          </mesh>
          <DigitalScreen
            title="OSCILLOSCOPE"
            valueText={liveState?.displayValue ?? `${value} Hz`}
            subtitle={liveState?.displaySub ?? 'WAVEFORM'}
            accent="#22d3ee"
            size={[1.28, 0.66]}
            position={[-0.1, 0.72, 0.498]}
          />
          <BananaJack position={[-0.46, 0.22, 0.495]} color="#ef4444" />
          <BananaJack position={[0.46, 0.22, 0.495]} color="#2563eb" />
        </group>
      )}

      {kind === 'lux_meter' && (
        <group>
          <ContactShadow sx={1.25} sz={0.95} />
          <mesh position={[0, 0.48, 0]} castShadow>
            <boxGeometry args={[0.98, 0.92, 0.62]} />
            <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.35} />
          </mesh>
          <mesh position={[0, 1.0, 0]}>
            <sphereGeometry args={[0.24, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#fef9c3" emissive="#fde047" emissiveIntensity={(liveState?.lightFactor ?? 0.2) * 0.8} />
          </mesh>
          <DigitalScreen
            title="LUX METER"
            valueText={liveState?.displayValue ?? `${value} lx`}
            subtitle="LIGHT SENSOR"
            accent="#fde047"
            size={[0.8, 0.36]}
            position={[0, 0.56, 0.318]}
          />
        </group>
      )}

      {/* ───────── CIRCUIT ELEMENTS & LOADS ───────── */}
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
            valueText={`${value.toFixed(0)} Ω`}
            subtitle="OHMS"
            accent="#38bdf8"
            size={[1.12, 0.42]}
            position={[0, 0.5, 0.488]}
          />
          <mesh position={[0, 0.87, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.19, 0.14, 20]} />
            <meshStandardMaterial color="#0f172a" roughness={0.38} metalness={0.3} />
          </mesh>
          <BananaJack position={[-0.46, 0.2, 0.485]} color="#ef4444" />
          <BananaJack position={[0.46, 0.2, 0.485]} color="#2563eb" />
        </group>
      )}

      {kind === 'rheostat' && (
        <group>
          <ContactShadow sx={1.95} sz={0.95} />
          <mesh position={[0, 0.14, 0]}>
            <boxGeometry args={[1.56, 0.2, 0.68]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.54, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.24, 0.24, 1.32, 20]} />
            <meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.32} />
          </mesh>
          <mesh position={[THREE.MathUtils.clamp(((value - 2) / 58 - 0.5) * 1.1, -0.55, 0.55), 0.86, 0]}>
            <boxGeometry args={[0.26, 0.22, 0.34]} />
            <meshStandardMaterial color="#ef4444" roughness={0.35} />
          </mesh>
          <BananaJack position={[-0.62, 0.24, 0.3]} color="#ef4444" />
          <BananaJack position={[0.62, 0.24, 0.3]} color="#2563eb" />
        </group>
      )}

      {kind === 'fixed_resistor' && (
        <group>
          <ContactShadow sx={1.35} sz={0.65} />
          <mesh position={[0, 0.32, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.18, 0.18, 0.82, 20]} />
            <meshStandardMaterial color="#d6b98c" roughness={0.5} />
          </mesh>
          {[-0.22, -0.06, 0.1, 0.26].map((x, idx) => (
            <mesh key={idx} position={[x, 0.32, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.186, 0.186, 0.06, 20]} />
              <meshStandardMaterial color={['#78350f', '#0f172a', '#ef4444', '#f59e0b'][idx]} />
            </mesh>
          ))}
          <BananaJack position={[-0.52, 0.28, 0]} color="#ef4444" />
          <BananaJack position={[0.52, 0.28, 0]} color="#2563eb" />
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
          <BananaJack position={[-0.28, 0.25, 0.54]} color="#ef4444" />
          <BananaJack position={[0.28, 0.25, 0.54]} color="#2563eb" />
        </group>
      )}

      {kind === 'parallel_plate_cap' && (() => {
        const d = THREE.MathUtils.clamp((value / 24) * 0.45, 0.08, 0.48);
        return (
          <group>
            <ContactShadow sx={1.5} sz={1.1} />
            <mesh position={[0, 0.08, 0]}>
              <boxGeometry args={[1.3, 0.14, 0.85]} />
              <meshStandardMaterial color="#1e293b" roughness={0.5} />
            </mesh>
            <mesh position={[-d, 0.72, 0]} castShadow>
              <boxGeometry args={[0.08, 1.12, 0.74]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.18} />
            </mesh>
            <mesh position={[d, 0.72, 0]} castShadow>
              <boxGeometry args={[0.08, 1.12, 0.74]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.18} />
            </mesh>
            <BananaJack position={[-0.45, 0.22, 0.35]} color="#ef4444" />
            <BananaJack position={[0.45, 0.22, 0.35]} color="#2563eb" />
          </group>
        );
      })()}

      {kind === 'inductor_coil' && (
        <group>
          <ContactShadow sx={1.65} sz={1.0} />
          <mesh position={[0, 0.1, 0]}>
            <boxGeometry args={[1.38, 0.16, 0.72]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} />
          </mesh>
          {[-0.42, -0.25, -0.08, 0.09, 0.26, 0.43].map((x, i) => (
            <mesh key={i} position={[x, 0.56, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.3, 0.048, 10, 22]} />
              <meshStandardMaterial color="#d97706" metalness={0.92} roughness={0.22} />
            </mesh>
          ))}
          <BananaJack position={[-0.55, 0.24, 0.32]} color="#ef4444" />
          <BananaJack position={[0.55, 0.24, 0.32]} color="#2563eb" />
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
            <meshStandardMaterial color="#ef4444" metalness={0.85} roughness={0.2} />
          </mesh>
          <mesh position={[0.45, 0.32, 0]}>
            <cylinderGeometry args={[0.07, 0.07, 0.22, 14]} />
            <meshStandardMaterial color="#2563eb" metalness={0.85} roughness={0.2} />
          </mesh>
          <group ref={knifePivotRef} position={[-0.45, 0.36, 0]}>
            <mesh position={[0.45, 0, 0]} castShadow>
              <boxGeometry args={[0.96, 0.06, 0.08]} />
              <meshStandardMaterial color="#f59e0b" metalness={0.92} roughness={0.2} />
            </mesh>
            <mesh position={[1.02, 0.04, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.085, 0.085, 0.22, 14]} />
              <meshStandardMaterial color={value > 0 ? '#10b981' : '#ef4444'} roughness={0.32} />
            </mesh>
          </group>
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
              <meshStandardMaterial color={value === 0 ? '#ef4444' : '#0ea5e9'} roughness={0.32} metalness={0.15} />
            </mesh>
          </group>
        </group>
      )}

      {kind === 'push_button' && (
        <group>
          <ContactShadow sx={1.15} sz={0.85} />
          <mesh position={[0, 0.15, 0]} castShadow>
            <boxGeometry args={[0.98, 0.26, 0.68]} />
            <meshStandardMaterial color="#334155" roughness={0.46} />
          </mesh>
          <mesh position={[0, value > 0 ? 0.31 : 0.4, 0]} castShadow>
            <cylinderGeometry args={[0.2, 0.22, 0.2, 20]} />
            <meshStandardMaterial color={value > 0 ? '#22c55e' : '#ef4444'} emissive={value > 0 ? '#16a34a' : '#000'} emissiveIntensity={value > 0 ? 0.6 : 0} />
          </mesh>
          <BananaJack position={[-0.42, 0.22, 0.24]} color="#ef4444" />
          <BananaJack position={[0.42, 0.22, 0.24]} color="#2563eb" />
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
            <meshStandardMaterial color="#ef4444" metalness={0.75} roughness={0.22} />
          </mesh>
          <mesh position={[0.5, 0.62, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.2, 0.2, 0.18, 18]} />
            <meshStandardMaterial color="#2563eb" metalness={0.75} roughness={0.22} />
          </mesh>
          {liveState?.circuitClosed !== false && (
            <mesh position={[0, 0.62, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.028, 0.028, 0.92, 10]} />
              <meshStandardMaterial color="#facc15" emissive="#f59e0b" emissiveIntensity={0.45} metalness={0.9} />
            </mesh>
          )}
        </group>
      )}

      {kind === 'circuit_breaker' && (
        <group>
          <ContactShadow sx={1.15} sz={0.95} />
          <mesh position={[0, 0.56, 0]} castShadow>
            <boxGeometry args={[0.88, 1.08, 0.72]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.38} metalness={0.18} />
          </mesh>
          <mesh position={[0, 0.62, 0.39]} rotation={[value > 0 ? -0.35 : 0.35, 0, 0]}>
            <boxGeometry args={[0.42, 0.22, 0.14]} />
            <meshStandardMaterial color={value > 0 ? '#10b981' : '#ef4444'} />
          </mesh>
          <BananaJack position={[-0.32, 0.22, 0.365]} color="#ef4444" />
          <BananaJack position={[0.32, 0.22, 0.365]} color="#2563eb" />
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
              color={glowVal > 0.04 ? '#fef3c7' : '#94a3b8'}
              emissive="#fbbf24"
              emissiveIntensity={Math.max(0, glowVal * 2.1)}
              roughness={0.18}
              transparent
              opacity={glowVal > 0.04 ? 0.94 : 0.52}
            />
          </mesh>
          {glowVal > 0.05 && (
            <pointLight position={[0, 0.85, 0]} color="#fbbf24" intensity={glowVal * 2.5} distance={5.0} />
          )}
          <BananaJack position={[-0.42, 0.18, 0.26]} color="#ef4444" />
          <BananaJack position={[0.42, 0.18, 0.26]} color="#2563eb" />
        </group>
      )}

      {kind === 'led_diode' && (
        <group>
          <ContactShadow sx={0.95} sz={0.95} />
          <mesh position={[0, 0.14, 0]}>
            <cylinderGeometry args={[0.34, 0.38, 0.24, 20]} />
            <meshStandardMaterial color="#1e293b" roughness={0.48} />
          </mesh>
          <mesh position={[0, 0.52, 0]}>
            <cylinderGeometry args={[0.24, 0.24, 0.48, 20]} />
            <meshStandardMaterial
              color={glowVal > 0.04 ? '#4ade80' : '#14532d'}
              emissive="#22c55e"
              emissiveIntensity={glowVal > 0.04 ? glowVal * 2.2 : 0.05}
              transparent
              opacity={0.85}
            />
          </mesh>
          <mesh position={[0, 0.76, 0]}>
            <sphereGeometry args={[0.24, 20, 16]} />
            <meshStandardMaterial
              color={glowVal > 0.04 ? '#86efac' : '#166534'}
              emissive="#22c55e"
              emissiveIntensity={glowVal > 0.04 ? glowVal * 2.4 : 0.05}
            />
          </mesh>
          <BananaJack position={[-0.28, 0.18, 0.28]} color="#ef4444" />
          <BananaJack position={[0.28, 0.18, 0.28]} color="#2563eb" />
        </group>
      )}

      {kind === 'pn_diode' && (
        <group>
          <ContactShadow sx={1.35} sz={0.68} />
          <mesh position={[-0.18, 0.3, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.2, 0.2, 0.42, 18]} />
            <meshStandardMaterial color="#ef4444" roughness={0.35} />
          </mesh>
          <mesh position={[0.22, 0.3, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.2, 0.2, 0.38, 18]} />
            <meshStandardMaterial color="#2563eb" roughness={0.35} />
          </mesh>
          <LabelPlate text={value > 0 ? 'P→N أمامي' : 'عكسي ✕'} bg={value > 0 ? '#065f46' : '#7f1d1d'} fg="#fff" size={[0.8, 0.22]} position={[0, 0.62, 0]} />
          <BananaJack position={[-0.52, 0.26, 0]} color="#ef4444" />
          <BananaJack position={[0.52, 0.26, 0]} color="#2563eb" />
        </group>
      )}

      {kind === 'dc_motor' && (
        <group>
          <ContactShadow sx={1.45} sz={1.05} />
          <mesh position={[0, 0.46, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.42, 0.42, 0.88, 24]} />
            <meshStandardMaterial color="#0284c7" metalness={0.68} roughness={0.28} />
          </mesh>
          <group ref={motorShaftRef} position={[0, 0.46, 0.5]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.07, 0.07, 0.32, 14]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.2} />
            </mesh>
            <mesh position={[0, 0, 0.14]}>
              <boxGeometry args={[0.48, 0.09, 0.04]} />
              <meshStandardMaterial color="#fbbf24" roughness={0.3} />
            </mesh>
          </group>
          <BananaJack position={[-0.42, 0.2, 0.38]} color="#ef4444" />
          <BananaJack position={[0.42, 0.2, 0.38]} color="#2563eb" />
        </group>
      )}

      {kind === 'fan_load' && (
        <group>
          <ContactShadow sx={1.25} sz={1.25} />
          <mesh position={[0, 0.52, -0.06]} castShadow>
            <cylinderGeometry args={[0.08, 0.14, 1.0, 14]} />
            <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.3} />
          </mesh>
          <group ref={fanRef} position={[0, 1.0, 0.06]}>
            {[0, 1, 2, 3].map((b) => (
              <group key={b} rotation={[0, 0, (b * Math.PI) / 2]}>
                <mesh position={[0, 0.28, 0]}>
                  <boxGeometry args={[0.14, 0.46, 0.03]} />
                  <meshStandardMaterial color={motorSpd > 0.1 ? '#38bdf8' : '#94a3b8'} roughness={0.28} />
                </mesh>
              </group>
            ))}
          </group>
          <BananaJack position={[-0.38, 0.18, 0.34]} color="#ef4444" />
          <BananaJack position={[0.38, 0.18, 0.34]} color="#2563eb" />
        </group>
      )}

      {kind === 'buzzer' && (
        <group>
          <ContactShadow sx={1.15} sz={1.15} />
          <mesh position={[0, 0.36, 0]} castShadow>
            <cylinderGeometry args={[0.42, 0.45, 0.68, 24]} />
            <meshStandardMaterial color="#0f172a" roughness={0.36} metalness={0.4} />
          </mesh>
          <mesh position={[0, 0.72, 0]}>
            <torusGeometry args={[0.22, 0.04, 10, 22]} />
            <meshStandardMaterial color="#f43f5e" />
          </mesh>
          <mesh ref={buzzerRef} position={[0, 0.85, 0]}>
            <sphereGeometry args={[0.26, 16, 16]} />
            <meshBasicMaterial color="#fb7185" transparent opacity={0.45} wireframe />
          </mesh>
          <BananaJack position={[-0.35, 0.22, 0.35]} color="#ef4444" />
          <BananaJack position={[0.35, 0.22, 0.35]} color="#2563eb" />
        </group>
      )}

      {kind === 'heater_coil' && (
        <group>
          <ContactShadow sx={1.65} sz={0.95} />
          <mesh position={[0, 0.16, 0]}>
            <boxGeometry args={[1.38, 0.24, 0.68]} />
            <meshStandardMaterial color="#1e293b" roughness={0.55} />
          </mesh>
          {[-0.4, -0.2, 0, 0.2, 0.4].map((x, idx) => (
            <mesh key={idx} position={[x, 0.48, 0]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.18, 0.04, 10, 18]} />
              <meshStandardMaterial
                color={heatVal > 0.08 ? '#f97316' : '#64748b'}
                emissive="#ef4444"
                emissiveIntensity={heatVal * 2.2}
                metalness={0.8}
                roughness={0.28}
              />
            </mesh>
          ))}
          {heatVal > 0.1 && (
            <pointLight position={[0, 0.65, 0]} color="#f97316" intensity={heatVal * 1.8} distance={3.8} />
          )}
          <BananaJack position={[-0.5, 0.22, 0.28]} color="#ef4444" />
          <BananaJack position={[0.5, 0.22, 0.28]} color="#2563eb" />
        </group>
      )}

      {/* ───────── ELECTROSTATICS ───────── */}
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
          <mesh position={[0, 1.05, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.1, 0.1, 1.45, 18]} />
            <meshStandardMaterial color="#eab308" emissive="#2563eb" emissiveIntensity={Math.abs(value) * 0.03} roughness={0.35} />
          </mesh>
        </group>
      )}

      {kind === 'glass_rod' && (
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
          <mesh position={[0, 1.05, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.1, 0.1, 1.45, 18]} />
            <meshPhysicalMaterial color="#bae6fd" transparent opacity={0.72} roughness={0.08} emissive="#ef4444" emissiveIntensity={Math.abs(value) * 0.03} />
          </mesh>
        </group>
      )}

      {kind === 'silk_cloth' && (
        <group>
          <ContactShadow sx={1.25} sz={1.0} />
          <mesh position={[0, 0.22, 0]} castShadow>
            <boxGeometry args={[1.0, 0.18, 0.72]} />
            <meshStandardMaterial color="#a855f7" roughness={0.88} />
          </mesh>
          <mesh position={[0.12, 0.35, 0.06]} rotation={[0.1, 0.25, -0.08]}>
            <boxGeometry args={[0.74, 0.12, 0.48]} />
            <meshStandardMaterial color="#c084fc" roughness={0.92} />
          </mesh>
        </group>
      )}

      {kind === 'van_de_graaff' && (
        <group>
          <ContactShadow sx={1.35} sz={1.35} />
          <mesh position={[0, 0.14, 0]}>
            <cylinderGeometry args={[0.52, 0.56, 0.26, 24]} />
            <meshStandardMaterial color="#1e293b" roughness={0.48} />
          </mesh>
          <mesh position={[0, 0.78, 0]}>
            <cylinderGeometry args={[0.18, 0.18, 1.08, 18]} />
            <meshStandardMaterial color="#64748b" roughness={0.35} />
          </mesh>
          <mesh position={[0, 1.56, 0]} castShadow>
            <sphereGeometry args={[0.46, 28, 28]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.94} roughness={0.12} />
          </mesh>
          <mesh ref={sparkRef} position={[0.52, 1.56, 0]}>
            <octahedronGeometry args={[0.16, 0]} />
            <meshBasicMaterial color="#38bdf8" wireframe />
          </mesh>
        </group>
      )}

      {/* ───────── MAGNETISM & INDUCTION ───────── */}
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
          <MagneticFieldRings active scale={0.75 + value * 0.2} />
        </group>
      )}

      {kind === 'horseshoe_magnet' && (
        <group>
          <ContactShadow sx={1.6} sz={1.2} />
          <mesh position={[0, 0.22, -0.35]} castShadow>
            <boxGeometry args={[1.28, 0.38, 0.32]} />
            <meshStandardMaterial color="#64748b" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh position={[-0.48, 0.22, 0.16]} castShadow>
            <boxGeometry args={[0.32, 0.38, 0.78]} />
            <meshStandardMaterial color="#ef4444" roughness={0.32} />
          </mesh>
          <mesh position={[0.48, 0.22, 0.16]} castShadow>
            <boxGeometry args={[0.32, 0.38, 0.78]} />
            <meshStandardMaterial color="#2563eb" roughness={0.32} />
          </mesh>
          <LabelPlate text="N" bg="#ef4444" fg="#fff" size={[0.26, 0.26]} position={[-0.48, 0.42, 0.34]} rotation={[-Math.PI / 2, 0, 0]} />
          <LabelPlate text="S" bg="#2563eb" fg="#fff" size={[0.26, 0.26]} position={[0.48, 0.42, 0.34]} rotation={[-Math.PI / 2, 0, 0]} />
          <MagneticFieldRings active scale={0.8 + value * 0.18} />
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
              <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.25} roughness={0.3} />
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
              <meshStandardMaterial
                color="#d97706"
                emissive={liveState?.fieldActive ? '#f59e0b' : '#000'}
                emissiveIntensity={liveState?.fieldActive ? 0.5 : 0}
                metalness={0.92}
                roughness={0.22}
              />
            </mesh>
          ))}
          <MagneticFieldRings active={Boolean(liveState?.fieldActive)} scale={0.92} />
          <BananaJack position={[-0.62, 0.26, 0.28]} color="#ef4444" />
          <BananaJack position={[0.62, 0.26, 0.28]} color="#2563eb" />
        </group>
      )}

      {kind === 'electromagnet' && (
        <group>
          <ContactShadow sx={1.5} sz={1.0} />
          <mesh position={[0, 0.56, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.22, 1.05, 18]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.92} roughness={0.24} />
          </mesh>
          {[0.25, 0.42, 0.59, 0.76].map((y, i) => (
            <mesh key={i} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.28, 0.045, 10, 22]} />
              <meshStandardMaterial
                color="#ea580c"
                emissive={liveState?.fieldActive ? '#f97316' : '#000'}
                emissiveIntensity={liveState?.fieldActive ? 0.6 : 0}
                metalness={0.9}
              />
            </mesh>
          ))}
          <MagneticFieldRings active={Boolean(liveState?.fieldActive)} scale={0.98} />
          <BananaJack position={[-0.46, 0.24, 0.35]} color="#ef4444" />
          <BananaJack position={[0.46, 0.24, 0.35]} color="#2563eb" />
        </group>
      )}

      {kind === 'iron_filings' && (
        <group>
          <ContactShadow sx={1.5} sz={1.5} />
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.72, 0.74, 0.1, 28]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.45} />
          </mesh>
          <group ref={filingsRef} position={[0, 0.13, 0]}>
            {[-0.4, -0.2, 0, 0.2, 0.4].map((z, rz) =>
              [-0.36, -0.18, 0, 0.18, 0.36].map((x, rx) => (
                <mesh key={`${rz}-${rx}`} position={[x, 0, z]}>
                  <boxGeometry args={[0.12, 0.025, 0.025]} />
                  <meshStandardMaterial color="#1e293b" metalness={0.8} roughness={0.4} />
                </mesh>
              ))
            )}
          </group>
        </group>
      )}

      {kind === 'pickup_coil' && (
        <group>
          <ContactShadow sx={1.55} sz={1.05} />
          <mesh position={[0, 0.1, 0]}>
            <boxGeometry args={[1.3, 0.16, 0.72]} />
            <meshStandardMaterial color="#0f766e" roughness={0.48} />
          </mesh>
          <mesh position={[0, 0.56, 0]} rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[0.38, 0.09, 14, 28]} />
            <meshStandardMaterial
              color="#d97706"
              emissive={liveState?.fieldActive ? '#2dd4bf' : '#000'}
              emissiveIntensity={liveState?.fieldActive ? 0.65 : 0}
              metalness={0.92}
              roughness={0.2}
            />
          </mesh>
          <BananaJack position={[-0.52, 0.22, 0.34]} color="#ef4444" />
          <BananaJack position={[0.52, 0.22, 0.34]} color="#2563eb" />
        </group>
      )}

      {/* ───────── OPTICS & RENEWABLE ENERGY ───────── */}
      {kind === 'prism' && (
        <group>
          <ContactShadow sx={1.3} sz={1.3} />
          <mesh position={[0, 0.56, 0]} castShadow>
            <cylinderGeometry args={[0.56, 0.56, 0.96, 3]} />
            <meshPhysicalMaterial color="#c4b5fd" transparent opacity={0.55} roughness={0.05} metalness={0.1} />
          </mesh>
        </group>
      )}

      {kind === 'convex_lens' && (
        <group>
          <ContactShadow sx={1.0} sz={0.9} />
          <mesh position={[0, 0.12, 0]}>
            <boxGeometry args={[0.6, 0.2, 0.42]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.72, 0]} scale={[1, 1, 0.28]}>
            <sphereGeometry args={[0.52, 24, 24]} />
            <meshPhysicalMaterial color="#bae6fd" transparent opacity={0.55} roughness={0.06} />
          </mesh>
        </group>
      )}

      {kind === 'laser_pointer' && (
        <group>
          <ContactShadow sx={1.45} sz={0.75} />
          <mesh position={[0, 0.16, 0]}>
            <boxGeometry args={[0.6, 0.28, 0.45]} />
            <meshStandardMaterial color="#1e293b" roughness={0.48} />
          </mesh>
          <mesh position={[0, 0.46, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.1, 0.1, 1.05, 18]} />
            <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.22} />
          </mesh>
          {value > 0 && running && (
            <mesh position={[2.2, 0.46, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.024, 0.024, 3.4, 10]} />
              <meshBasicMaterial color="#ef4444" transparent opacity={0.85} />
            </mesh>
          )}
        </group>
      )}

      {kind === 'polarizer' && (
        <group>
          <ContactShadow sx={1.1} sz={0.8} />
          <mesh position={[0, 0.12, 0]}>
            <boxGeometry args={[0.7, 0.2, 0.45]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.72, 0]} rotation={[0, 0, THREE.MathUtils.degToRad(value)]}>
            <cylinderGeometry args={[0.5, 0.5, 0.06, 28]} />
            <meshStandardMaterial color="#065f46" transparent opacity={0.68} roughness={0.18} />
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
          <BananaJack position={[-0.45, 0.2, 0.45]} color="#ef4444" />
          <BananaJack position={[0.45, 0.2, 0.45]} color="#2563eb" />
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
          <BananaJack position={[-0.3, 0.2, 0.25]} color="#ef4444" />
          <BananaJack position={[0.3, 0.2, 0.25]} color="#2563eb" />
        </group>
      )}
    </group>
  );
};
