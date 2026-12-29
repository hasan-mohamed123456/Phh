import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import {
  BENCH_SLOTS,
  BenchSlot,
  CustomWire,
  INSTRUMENT_CATALOG,
  INSTRUMENT_MAP,
  InstrumentCategory,
  InstrumentKind,
  LOAD_RESISTANCE_MAP,
  POWER_SOURCE_KINDS,
  PlacedInstrument,
  WIRE_COLORS,
  WireTerminal,
  getTerminalWorldPos,
} from './workbenchCatalog';
import { LabLightingR3F } from './LabLightingR3F';
import { LabWorkbenchMeshR3F } from './LabWorkbenchMeshR3F';
import { InstrumentLiveState, InstrumentModelR3F } from './InstrumentModelsR3F';
import {
  Cable,
  CheckCircle2,
  Grid3X3,
  Pause,
  Play,
  Plus,
  Power,
  RotateCw,
  Search,
  Tag,
  Trash2,
  Wrench,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface InstrumentLabelSpriteProps {
  text: string;
  selected: boolean;
}

const InstrumentLabelSprite: React.FC<InstrumentLabelSpriteProps> = ({ text, selected }) => {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const r = 22;
      const x = 12;
      const y = 14;
      const w = canvas.width - 24;
      const h = canvas.height - 28;
      ctx.fillStyle = selected ? 'rgba(14, 165, 233, 0.94)' : 'rgba(7, 17, 32, 0.88)';
      ctx.strokeStyle = selected ? '#e0f2fe' : 'rgba(56, 189, 248, 0.65)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.direction = 'rtl';
      ctx.font = 'bold 34px Cairo, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = selected ? '#071120' : '#f1f5f9';
      ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [text, selected]);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <sprite position={[0, 1.55, 0]} scale={[1.85, 0.46, 1]}>
      <spriteMaterial map={texture} transparent depthTest={false} />
    </sprite>
  );
};

interface TerminalWireMeshProps {
  start: [number, number, number];
  end: [number, number, number];
  color: string;
  arcHeight: number;
  lateralOffset: number;
  animated: boolean;
  running: boolean;
  flowSpeed: number;
  flowDirection: number;
  onRemove?: () => void;
}

const TerminalWireMesh: React.FC<TerminalWireMeshProps> = ({
  start,
  end,
  color,
  arcHeight,
  lateralOffset,
  animated,
  running,
  flowSpeed,
  flowDirection,
  onRemove,
}) => {
  const particleRef = useRef<THREE.Mesh>(null);
  const particle2Ref = useRef<THREE.Mesh>(null);
  const progressRef = useRef(Math.random());
  const tmpPt = useMemo(() => new THREE.Vector3(), []);

  const { geometry, curve } = useMemo(() => {
    const p1 = new THREE.Vector3(start[0], start[1], start[2]);
    const p4 = new THREE.Vector3(end[0], end[1], end[2]);
    const dx = p4.x - p1.x;
    const dz = p4.z - p1.z;
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len;
    const nz = dx / len;

    // Distinct control points so multiple wires between the same pair never collapse into one line
    const p2 = new THREE.Vector3(
      THREE.MathUtils.lerp(p1.x, p4.x, 0.3) + nx * lateralOffset,
      arcHeight,
      THREE.MathUtils.lerp(p1.z, p4.z, 0.3) + nz * lateralOffset + 0.16
    );
    const p3 = new THREE.Vector3(
      THREE.MathUtils.lerp(p1.x, p4.x, 0.7) + nx * lateralOffset,
      arcHeight,
      THREE.MathUtils.lerp(p1.z, p4.z, 0.7) + nz * lateralOffset + 0.16
    );
    const c = new THREE.CatmullRomCurve3([p1, p2, p3, p4]);
    return {
      curve: c,
      geometry: new THREE.TubeGeometry(c, 36, 0.036, 10, false),
    };
  }, [start, end, arcHeight, lateralOffset]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  const activeFlow = animated && running && flowSpeed > 0.01;

  useFrame((_, delta) => {
    if (!activeFlow) return;
    progressRef.current = (progressRef.current + Math.min(0.05, delta) * flowSpeed * flowDirection + 10) % 1;
    if (particleRef.current) {
      curve.getPointAt(progressRef.current, tmpPt);
      particleRef.current.position.copy(tmpPt);
    }
    if (particle2Ref.current) {
      curve.getPointAt((progressRef.current + 0.5) % 1, tmpPt);
      particle2Ref.current.position.copy(tmpPt);
    }
  });

  return (
    <group>
      {/* Plug boots at exact terminal coordinates */}
      <mesh position={start}>
        <sphereGeometry args={[0.058, 12, 12]} />
        <meshStandardMaterial color={color} roughness={0.35} metalness={0.2} />
      </mesh>
      <mesh position={end}>
        <sphereGeometry args={[0.058, 12, 12]} />
        <meshStandardMaterial color={color} roughness={0.35} metalness={0.2} />
      </mesh>
      <mesh
        geometry={geometry}
        castShadow
        onClick={(e) => {
          if (!onRemove) return;
          e.stopPropagation();
          onRemove();
        }}
      >
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={activeFlow ? 0.3 : 0.08}
          roughness={0.36}
          metalness={0.08}
        />
      </mesh>
      {activeFlow && (
        <>
          <mesh ref={particleRef}>
            <sphereGeometry args={[0.062, 10, 10]} />
            <meshStandardMaterial color="#fde047" emissive="#fde047" emissiveIntensity={1.35} />
          </mesh>
          <mesh ref={particle2Ref}>
            <sphereGeometry args={[0.055, 10, 10]} />
            <meshStandardMaterial color="#fde047" emissive="#fde047" emissiveIntensity={1.1} />
          </mesh>
        </>
      )}
    </group>
  );
};

interface MissingWireGuideProps {
  start: [number, number, number];
  end: [number, number, number];
  color: string;
  onConnect: () => void;
}

/** Interactive pulsing dashed arc showing the exact single missing wire the student can tap to fix */
const MissingWireGuideMesh: React.FC<MissingWireGuideProps> = ({
  start,
  end,
  color,
  onConnect,
}) => {
  const pulseRef = useRef<THREE.Group>(null);

  const dots = useMemo(() => {
    const p1 = new THREE.Vector3(start[0], start[1], start[2]);
    const p4 = new THREE.Vector3(end[0], end[1], end[2]);
    const midY = Math.max(start[1], end[1]) + 0.92;
    const p2 = new THREE.Vector3(
      THREE.MathUtils.lerp(p1.x, p4.x, 0.3),
      midY,
      THREE.MathUtils.lerp(p1.z, p4.z, 0.3) + 0.25
    );
    const p3 = new THREE.Vector3(
      THREE.MathUtils.lerp(p1.x, p4.x, 0.7),
      midY,
      THREE.MathUtils.lerp(p1.z, p4.z, 0.7) + 0.25
    );
    const curve = new THREE.CatmullRomCurve3([p1, p2, p3, p4]);
    return curve.getPoints(16);
  }, [start, end]);

  useFrame(({ clock }) => {
    if (!pulseRef.current) return;
    const s = 1 + Math.sin(clock.elapsedTime * 5) * 0.22;
    pulseRef.current.children.forEach((child, idx) => {
      if (idx >= 2) child.scale.setScalar(s);
    });
  });

  return (
    <group
      ref={pulseRef}
      onClick={(e) => {
        e.stopPropagation();
        onConnect();
      }}
    >
      {/* Glowing target rings at the two exact terminals */}
      <mesh position={start}>
        <sphereGeometry args={[0.11, 14, 14]} />
        <meshBasicMaterial color={color} transparent opacity={0.75} />
      </mesh>
      <mesh position={end}>
        <sphereGeometry args={[0.11, 14, 14]} />
        <meshBasicMaterial color={color} transparent opacity={0.75} />
      </mesh>
      {/* Pulsing dashed dots along the missing wire path */}
      {dots.slice(1, -1).map((pt, i) => (
        <mesh key={i} position={[pt.x, pt.y, pt.z]}>
          <sphereGeometry args={[0.048, 10, 10]} />
          <meshStandardMaterial
            color={color}
            emissive={color}
            emissiveIntensity={1.6}
            transparent
            opacity={0.95}
          />
        </mesh>
      ))}
    </group>
  );
};

interface CameraRigProps {
  resetSignal: number;
  zoomSignal: { delta: number; seq: number };
  isSoftwareGl: boolean;
}

const CameraRig: React.FC<CameraRigProps> = ({ resetSignal, zoomSignal, isSoftwareGl }) => {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const transitionActiveRef = useRef(false);
  const targetPosRef = useRef(new THREE.Vector3(0, 5.5, 9.4));
  const targetLookRef = useRef(new THREE.Vector3(0, 0.35, 0));

  useEffect(() => {
    if (!resetSignal) return;
    targetPosRef.current.set(0, 5.5, 9.4);
    targetLookRef.current.set(0, 0.35, 0);
    transitionActiveRef.current = true;
  }, [resetSignal]);

  useEffect(() => {
    if (!zoomSignal.seq || !controlsRef.current) return;
    const ctrl = controlsRef.current;
    const dir = new THREE.Vector3().subVectors(camera.position, ctrl.target);
    const nextLen = THREE.MathUtils.clamp(dir.length() + zoomSignal.delta, 3.8, 17.5);
    dir.normalize().multiplyScalar(nextLen);
    targetPosRef.current.copy(ctrl.target).add(dir);
    targetLookRef.current.copy(ctrl.target);
    transitionActiveRef.current = true;
  }, [zoomSignal, camera]);

  useFrame((_, delta) => {
    if (!transitionActiveRef.current || !controlsRef.current) return;
    const dt = Math.min(0.05, delta);
    camera.position.lerp(targetPosRef.current, 1 - Math.exp(-7 * dt));
    controlsRef.current.target.lerp(targetLookRef.current, 1 - Math.exp(-7 * dt));
    controlsRef.current.update();
    if (camera.position.distanceTo(targetPosRef.current) < 0.05) {
      transitionActiveRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableRotate
      enableZoom
      enablePan
      enableDamping={!isSoftwareGl}
      dampingFactor={0.07}
      minDistance={3.8}
      maxDistance={17.5}
      maxPolarAngle={Math.PI / 2.05}
      minPolarAngle={0.18}
      target={[0, 0.35, 0]}
      onStart={() => {
        transitionActiveRef.current = false;
      }}
    />
  );
};

interface ModularBenchR3FProps {
  items: PlacedInstrument[];
  onChangeItems: (items: PlacedInstrument[]) => void;
  running: boolean;
  onToggleRunning?: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  onResetCamera?: () => void;
  cameraResetSignal: number;
  zoomSignal: { delta: number; seq: number };
  isSmartBoard?: boolean;
}

const CATEGORY_TABS: { id: 'all' | 'wires' | InstrumentCategory; label: string }[] = [
  { id: 'all', label: `الكل (${INSTRUMENT_CATALOG.length})` },
  { id: 'wires', label: 'أسلاك' },
  { id: 'power', label: 'مصادر' },
  { id: 'meters', label: 'قياس' },
  { id: 'circuit', label: 'دارة وأحمال' },
  { id: 'electrostatics', label: 'ساكنة' },
  { id: 'magnetism', label: 'مغناطيسية' },
  { id: 'optics_energy', label: 'بصريات وطاقة' },
];

const TOGGLE_KINDS = new Set<InstrumentKind>([
  'knife_switch',
  'push_button',
  'circuit_breaker',
  'pn_diode',
  'laser_pointer',
]);

interface ComponentState {
  sourceV: number;
  totalR: number;
  currentA: number;
  powerW: number;
  closed: boolean;
  hasSource: boolean;
  blockedBySwitch: boolean;
  blownFuse: boolean;
  hasOpenLoop: boolean;
  missingPolarity: 'pos' | 'neg' | null;
  dischargeMode: boolean;
  flowDirection: number;
  memberIds: Set<string>;
  coreMemberIds: Set<string>;
}

function getSourceVoltage(item: PlacedInstrument, lightBoost: number): number {
  switch (item.kind) {
    case 'psu':
    case 'battery_9v':
    case 'car_battery':
    case 'hand_generator':
      return item.value;
    case 'battery_1_5v':
      return 1.5;
    case 'lemon_cell':
      return 0.92 * (item.value / 100);
    case 'ac_generator':
      return item.value * 0.08;
    case 'solar_panel':
      return Math.min(18, 12 * (item.value / 100) + lightBoost * 4);
    case 'wind_turbine':
      return item.value >= 5.4 ? item.value * 0.8 : 0;
    default:
      return 0;
  }
}

function getLoadResistance(item: PlacedInstrument): number {
  if (item.kind === 'resistor_box' || item.kind === 'rheostat' || item.kind === 'fixed_resistor') {
    return Math.max(1, item.value);
  }
  if (item.kind in LOAD_RESISTANCE_MAP) {
    return Math.max(1, item.value || LOAD_RESISTANCE_MAP[item.kind] || 6);
  }
  return 0;
}

function isSwitchOpen(item: PlacedInstrument): boolean {
  if (
    item.kind === 'knife_switch' ||
    item.kind === 'switch_3way' ||
    item.kind === 'push_button' ||
    item.kind === 'pn_diode' ||
    item.kind === 'circuit_breaker'
  ) {
    return item.value === 0;
  }
  return false;
}

function computeMagneticVectorAt(
  tx: number,
  tz: number,
  sources: { x: number; z: number; mx: number; mz: number }[]
): { bx: number; bz: number; mag: number } {
  let bx = 0;
  let bz = 0;
  for (const s of sources) {
    const dx = tx - s.x;
    const dz = tz - s.z;
    const r2 = dx * dx + dz * dz;
    if (r2 < 0.04) continue;
    const r = Math.sqrt(Math.max(0.45, r2));
    const r3 = r * r * r;
    const dot = s.mx * dx + s.mz * dz;
    bx += ((3 * dot * dx) / Math.max(0.45, r2) - s.mx) / r3;
    bz += ((3 * dot * dz) / Math.max(0.45, r2) - s.mz) / r3;
  }
  return { bx, bz, mag: Math.hypot(bx, bz) };
}

export const ModularBenchR3F: React.FC<ModularBenchR3FProps> = ({
  items,
  onChangeItems,
  running,
  onToggleRunning,
  onZoomIn,
  onZoomOut,
  onResetCamera,
  cameraResetSignal,
  zoomSignal,
  isSmartBoard = false,
}) => {
  const [armedKind, setArmedKind] = useState<InstrumentKind | null>(null);
  const [wireMode, setWireMode] = useState(false);
  const [selectedWireOptIdx, setSelectedWireOptIdx] = useState(0);
  const [wireStartId, setWireStartId] = useState<string | null>(null);
  const [customWires, setCustomWires] = useState<CustomWire[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [trayOpen, setTrayOpen] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'wires' | InstrumentCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [repairOpen, setRepairOpen] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  // Faraday electromagnetic induction pulse state (updates galvanometers when magnet moves near coil)
  const prevCoilFluxRef = useRef<Record<string, number>>({});
  const [inducedPulses, setInducedPulses] = useState<Record<string, number>>({});

  const activeWireOpt = WIRE_COLORS[selectedWireOptIdx] ?? WIRE_COLORS[0];

  const isSoftwareGl = useMemo(() => {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }, []);

  const occupiedSlots = useMemo(() => new Set(items.map((it) => it.slotIndex)), [items]);
  const selectedItem = useMemo(() => items.find((i) => i.id === selectedId) || null, [items, selectedId]);
  const itemById = useMemo(() => {
    const map = new Map<string, PlacedInstrument>();
    items.forEach((it) => map.set(it.id, it));
    return map;
  }, [items]);

  // Clean up dangling wires if an instrument was deleted
  useEffect(() => {
    setCustomWires((prev) => {
      const next = prev.filter((w) => itemById.has(w.fromId) && itemById.has(w.toId));
      return next.length === prev.length ? prev : next;
    });
  }, [itemById]);

  // ───────── Spatial Optics (Laser/Bulb -> Solar Panel & Lux Meter) ─────────
  const lightBoosts = useMemo(() => {
    const boosts: Record<string, number> = {};
    const lasers = items.filter((i) => i.kind === 'laser_pointer' && i.value > 0 && running);
    items.forEach((target) => {
      if (target.kind !== 'solar_panel' && target.kind !== 'lux_meter') return;
      const ts = BENCH_SLOTS[target.slotIndex];
      if (!ts) return;
      let total = 0;
      lasers.forEach((src) => {
        const ss = BENCH_SLOTS[src.slotIndex];
        if (!ss) return;
        const d = Math.hypot(ts.x - ss.x, ts.z - ss.z);
        if (d < 5.5) {
          total += 1 / Math.max(0.8, d * 0.6);
        }
      });
      boosts[target.id] = THREE.MathUtils.clamp(total, 0, 1.5);
    });
    return boosts;
  }, [items, running]);

  // ───────── REAL Circuit Graph Solver (Closed-Loop Topology) ─────────
  const circuitAnalysis = useMemo(() => {
    const validWires = customWires.filter((w) => itemById.has(w.fromId) && itemById.has(w.toId));

    // Build raw adjacency (including open switches so we can accurately explain WHY current is 0 A)
    const rawAdj = new Map<string, Set<string>>();
    // Build conducting adjacency (excluding any open switch or tripped breaker)
    const condAdj = new Map<string, CustomWire[]>();

    items.forEach((it) => {
      rawAdj.set(it.id, new Set());
      condAdj.set(it.id, []);
    });

    validWires.forEach((w) => {
      rawAdj.get(w.fromId)?.add(w.toId);
      rawAdj.get(w.toId)?.add(w.fromId);
      // Earth/ground wires never complete a DC battery/source loop
      if (w.fromTerminal === 'earth' || w.toTerminal === 'earth') return;
      const a = itemById.get(w.fromId)!;
      const b = itemById.get(w.toId)!;
      if (!isSwitchOpen(a) && !isSwitchOpen(b)) {
        condAdj.get(w.fromId)?.push(w);
        condAdj.get(w.toId)?.push(w);
      }
    });

    // Helper: BFS connected component
    const compByItemId = new Map<string, ComponentState>();
    const activeWireIds = new Set<string>();
    const wireFlowMap = new Map<string, { speed: number; dir: number }>();
    const blownFuseIds = new Set<string>();
    const visited = new Set<string>();

    const getRawNeighborsHasOpenSwitch = (memberIds: Set<string>): boolean => {
      for (const id of memberIds) {
        const it = itemById.get(id);
        if (it && isSwitchOpen(it)) return true;
        const neighbors = rawAdj.get(id);
        if (!neighbors) continue;
        for (const nid of neighbors) {
          const nItem = itemById.get(nid);
          if (nItem && isSwitchOpen(nItem)) return true;
        }
      }
      return false;
    };

    for (const startItem of items) {
      if (visited.has(startItem.id)) continue;
      if (isSwitchOpen(startItem)) {
        visited.add(startItem.id);
        continue;
      }

      const memberIds = new Set<string>();
      const compWireIds = new Set<string>();
      const queue = [startItem.id];
      visited.add(startItem.id);
      memberIds.add(startItem.id);

      while (queue.length > 0) {
        const curr = queue.shift()!;
        const edges = condAdj.get(curr) || [];
        for (const w of edges) {
          compWireIds.add(w.id);
          const next = w.fromId === curr ? w.toId : w.fromId;
          if (!visited.has(next)) {
            visited.add(next);
            memberIds.add(next);
            queue.push(next);
          }
        }
      }

      const members = Array.from(memberIds)
        .map((id) => itemById.get(id)!)
        .filter(Boolean);

      const sources = members.filter((m) => POWER_SOURCE_KINDS.has(m.kind));
      const threeWayDischarge = members.some((m) => m.kind === 'switch_3way' && m.value < 0);
      const hasCapacitor = members.some((m) => m.kind === 'capacitor');
      const dischargeMode = threeWayDischarge && hasCapacitor;

      let sourceV = sources.reduce(
        (sum, s) => sum + getSourceVoltage(s, lightBoosts[s.id] ?? 0),
        0
      );
      if (dischargeMode && sourceV <= 0) {
        sourceV = 9;
      }

      // Real 2-core pruning: remove degree-1 dangling nodes so no device turns on with a single wire
      const deg = new Map<string, number>();
      memberIds.forEach((id) => deg.set(id, 0));
      const compWiresList = validWires.filter((w) => compWireIds.has(w.id));
      compWiresList.forEach((w) => {
        deg.set(w.fromId, (deg.get(w.fromId) ?? 0) + 1);
        deg.set(w.toId, (deg.get(w.toId) ?? 0) + 1);
      });
      const activeNodes = new Set(memberIds);
      const activeEdges = new Set(compWiresList.map((w) => w.id));
      let pruned = true;
      while (pruned) {
        pruned = false;
        for (const id of Array.from(activeNodes)) {
          if ((deg.get(id) ?? 0) < 2) {
            activeNodes.delete(id);
            pruned = true;
            for (const w of compWiresList) {
              if (!activeEdges.has(w.id)) continue;
              if (w.fromId === id || w.toId === id) {
                activeEdges.delete(w.id);
                const other = w.fromId === id ? w.toId : w.fromId;
                if (activeNodes.has(other)) {
                  deg.set(other, Math.max(0, (deg.get(other) ?? 0) - 1));
                }
              }
            }
          }
        }
      }

      // Check BOTH topology (2-core) AND polarity: source MUST have BOTH red (+) AND blue (−) wires in the active loop!
      const coreMembers = Array.from(activeNodes)
        .map((id) => itemById.get(id)!)
        .filter(Boolean);
      const activeEdgesList = compWiresList.filter((w) => activeEdges.has(w.id));
      const coreSources = coreMembers.filter((m) => POWER_SOURCE_KINDS.has(m.kind));
      const coreNonSources = coreMembers.filter((m) => !POWER_SOURCE_KINDS.has(m.kind));
      const hasTermIn = (nodeId: string, term: WireTerminal, list: CustomWire[]) =>
        list.some(
          (w) =>
            (w.fromId === nodeId && w.fromTerminal === term) ||
            (w.toId === nodeId && w.toTerminal === term)
        );
      const hasBothTermsIn = (nodeId: string, list: CustomWire[]) =>
        hasTermIn(nodeId, 'pos', list) && hasTermIn(nodeId, 'neg', list);

      const coreSourceHasBoth = coreSources.some((s) => hasBothTermsIn(s.id, activeEdgesList));
      const coreCapHasBoth =
        dischargeMode &&
        hasCapacitor &&
        coreMembers.some((m) => m.kind === 'capacitor' && hasBothTermsIn(m.id, activeEdgesList));
      const coreLoadHasBoth = coreNonSources.some((m) => hasBothTermsIn(m.id, activeEdgesList));
      const hasBothPolarities = (coreSourceHasBoth || coreCapHasBoth) && coreLoadHasBoth;

      // Determine which polarity is missing on the source(s) for crystal-clear Arabic guidance
      let missingPolarity: 'pos' | 'neg' | null = null;
      const sourceNodes = sources.length > 0 ? sources : dischargeMode ? members.filter((m) => m.kind === 'capacitor') : [];
      if (sourceNodes.length > 0 && !hasBothPolarities) {
        const anyPos = sourceNodes.some((s) => hasTermIn(s.id, 'pos', compWiresList));
        const anyNeg = sourceNodes.some((s) => hasTermIn(s.id, 'neg', compWiresList));
        if (anyPos && !anyNeg) missingPolarity = 'neg';
        else if (!anyPos && anyNeg) missingPolarity = 'pos';
      }

      const hasSource = sources.length > 0 || dischargeMode;
      const blockedBySwitch = getRawNeighborsHasOpenSwitch(memberIds);
      const isClosedLoop = activeNodes.size >= 2 && hasBothPolarities;
      const effectiveActiveNodes = isClosedLoop ? activeNodes : new Set<string>();

      const loopR = (isClosedLoop ? coreMembers : members).reduce((sum, m) => sum + getLoadResistance(m), 0);
      const effectiveR = loopR > 0 ? Math.max(1, loopR) : 10;
      const potentialCurrent = hasSource && isClosedLoop && sourceV > 0 ? sourceV / effectiveR : 0;

      // Check fuse limit inside the active loop
      let blownFuse = false;
      (isClosedLoop ? coreMembers : members).forEach((m) => {
        if (m.kind === 'fuse_holder' && potentialCurrent > m.value) {
          blownFuse = true;
          blownFuseIds.add(m.id);
        }
      });

      const closed = running && hasSource && isClosedLoop && !blownFuse && sourceV > 0;
      const currentA = closed ? potentialCurrent : 0;
      const powerW = closed ? sourceV * currentA : 0;
      const flowDirection = dischargeMode ? -1 : 1;
      const flowSpeed = currentA <= 0.005 ? 0 : THREE.MathUtils.clamp(currentA * 0.42, 0.2, 2.5);

      const state: ComponentState = {
        sourceV: hasSource ? sourceV : 0,
        totalR: loopR,
        currentA,
        powerW,
        closed,
        hasSource,
        blockedBySwitch,
        blownFuse,
        hasOpenLoop: hasSource && !isClosedLoop && !blockedBySwitch,
        missingPolarity,
        dischargeMode,
        flowDirection,
        memberIds,
        coreMemberIds: effectiveActiveNodes,
      };

      memberIds.forEach((id) => compByItemId.set(id, state));
      if (closed && currentA > 0.005) {
        activeEdges.forEach((wid) => {
          activeWireIds.add(wid);
          wireFlowMap.set(wid, { speed: flowSpeed, dir: flowDirection });
        });
      }
    }

    // Check raw connections for pickup_coil <-> galvanometer pairs (Faraday induction)
    const coilToGalv = new Map<string, string[]>();
    const galvToCoils = new Map<string, string[]>();
    items.forEach((it) => {
      if (it.kind === 'pickup_coil' || it.kind === 'solenoid') {
        const visitedRaw = new Set<string>([it.id]);
        const q = [it.id];
        const linkedGalvs: string[] = [];
        while (q.length > 0) {
          const curr = q.shift()!;
          const cItem = itemById.get(curr);
          if (cItem && cItem.kind === 'galvanometer') {
            linkedGalvs.push(cItem.id);
          }
          const neighbors = rawAdj.get(curr);
          if (!neighbors) continue;
          for (const nid of neighbors) {
            if (visitedRaw.has(nid)) continue;
            const nItem = itemById.get(nid);
            if (nItem && !isSwitchOpen(nItem)) {
              visitedRaw.add(nid);
              q.push(nid);
            }
          }
        }
        if (linkedGalvs.length > 0) {
          coilToGalv.set(it.id, linkedGalvs);
          linkedGalvs.forEach((gid) => {
            const list = galvToCoils.get(gid) || [];
            list.push(it.id);
            galvToCoils.set(gid, list);
          });
        }
      }
    });

    // Global summary for the compact top status pill
    const energizedComps = Array.from(new Set(compByItemId.values())).filter((c) => c.closed);
    const primaryComp =
      energizedComps[0] ||
      Array.from(new Set(compByItemId.values())).find((c) => c.hasSource) ||
      null;

    const anyOpenSwitch = items.some((it) => isSwitchOpen(it));
    const anySource = items.some((it) => POWER_SOURCE_KINDS.has(it.kind));

    return {
      compByItemId,
      activeWireIds,
      wireFlowMap,
      blownFuseIds,
      coilToGalv,
      galvToCoils,
      primaryComp,
      anyOpenSwitch,
      anySource,
    };
  }, [items, customWires, itemById, running, lightBoosts]);

  // ───────── Spatial Magnetism Solver (Permanent Magnets + Energized Solenoids/Electromagnets) ─────────
  const magnetismData = useMemo(() => {
    const sources: { x: number; z: number; mx: number; mz: number }[] = [];
    items.forEach((it) => {
      const slot = BENCH_SLOTS[it.slotIndex];
      if (!slot) return;
      if (it.kind === 'bar_magnet') {
        const s = it.value * 1.1;
        sources.push({
          x: slot.x,
          z: slot.z,
          mx: Math.cos(it.rotationY) * s,
          mz: -Math.sin(it.rotationY) * s,
        });
      } else if (it.kind === 'horseshoe_magnet') {
        const s = it.value * 1.45;
        sources.push({
          x: slot.x,
          z: slot.z,
          mx: Math.cos(it.rotationY) * s,
          mz: -Math.sin(it.rotationY) * s,
        });
      } else if (it.kind === 'solenoid' || it.kind === 'electromagnet') {
        const comp = circuitAnalysis.compByItemId.get(it.id);
        if (comp && comp.closed && comp.coreMemberIds.has(it.id) && comp.currentA > 0.05) {
          const s = Math.min(2.6, comp.currentA * 0.55) * (it.kind === 'electromagnet' ? 1.35 : 1);
          sources.push({
            x: slot.x,
            z: slot.z,
            mx: Math.cos(it.rotationY) * s,
            mz: -Math.sin(it.rotationY) * s,
          });
        }
      }
    });

    const anglesById: Record<string, { rad: number; mag: number }> = {};
    const coilFlux: Record<string, number> = {};

    items.forEach((it) => {
      const slot = BENCH_SLOTS[it.slotIndex];
      if (!slot) return;
      if (it.kind === 'compass' || it.kind === 'iron_filings') {
        const { bx, bz, mag } = computeMagneticVectorAt(slot.x, slot.z, sources);
        anglesById[it.id] = {
          rad: mag > 0.015 ? Math.atan2(-bz, bx) - it.rotationY : 0,
          mag,
        };
      }
      if (it.kind === 'pickup_coil' || it.kind === 'solenoid') {
        const { mag } = computeMagneticVectorAt(slot.x, slot.z, sources);
        coilFlux[it.id] = mag * (it.kind === 'pickup_coil' ? it.value / 100 : 1.5);
      }
    });

    return { anglesById, coilFlux, hasSources: sources.length > 0 };
  }, [items, circuitAnalysis.compByItemId]);

  // Detect changes in magnetic flux through pickup coils / solenoids → Faraday induction pulse!
  useEffect(() => {
    const prev = prevCoilFluxRef.current;
    const updates: Record<string, number> = {};
    let changed = false;

    Object.entries(magnetismData.coilFlux).forEach(([coilId, flux]) => {
      if (coilId in prev) {
        const delta = flux - prev[coilId];
        if (Math.abs(delta) > 0.015) {
          const ma = THREE.MathUtils.clamp(delta * 420, -490, 490);
          updates[coilId] = ma;
          changed = true;
        }
      }
    });

    prevCoilFluxRef.current = { ...magnetismData.coilFlux };

    if (changed) {
      setInducedPulses((cur) => ({ ...cur, ...updates }));
    }
  }, [magnetismData.coilFlux]);

  // Smooth decay of Faraday induction pulses
  useEffect(() => {
    const hasPulse = Object.values(inducedPulses).some((v) => Math.abs(v) > 2);
    if (!hasPulse) return;
    const id = window.setTimeout(() => {
      setInducedPulses((cur) => {
        const next: Record<string, number> = {};
        Object.entries(cur).forEach(([k, v]) => {
          const decayed = v * 0.65;
          if (Math.abs(decayed) > 2) next[k] = decayed;
        });
        return next;
      });
    }, 110);
    return () => window.clearTimeout(id);
  }, [inducedPulses]);

  // ───────── Spatial Electrostatics Solver (Charged Rods / Sphere / Van de Graaff -> Electroscope) ─────────
  const electroscopeAngles = useMemo(() => {
    const chargeSources = items
      .filter(
        (it) =>
          it.kind === 'rubber_rod' ||
          it.kind === 'glass_rod' ||
          it.kind === 'metal_sphere' ||
          it.kind === 'van_de_graaff'
      )
      .map((it) => {
        const slot = BENCH_SLOTS[it.slotIndex];
        const q = it.kind === 'van_de_graaff' ? Math.abs(it.value) * 0.9 : Math.abs(it.value);
        return slot ? { x: slot.x, z: slot.z, q } : null;
      })
      .filter((s): s is { x: number; z: number; q: number } => Boolean(s && s.q > 0));

    const map: Record<string, number> = {};
    items.forEach((it) => {
      if (it.kind !== 'electroscope') return;
      const slot = BENCH_SLOTS[it.slotIndex];
      if (!slot) return;
      let field = 0;
      chargeSources.forEach((s) => {
        const d2 = Math.pow(slot.x - s.x, 2) + Math.pow(slot.z - s.z, 2);
        field += s.q / Math.max(1.2, d2);
      });
      // Allow manual baseline value OR strong proximity induction
      map[it.id] = THREE.MathUtils.clamp(Math.max(it.value, field * 18), 0, 56);
    });
    return map;
  }, [items]);

  // Build per-instrument live display state
  const liveStateById = useMemo(() => {
    const map: Record<string, InstrumentLiveState> = {};

    items.forEach((it) => {
      const comp = circuitAnalysis.compByItemId.get(it.id);
      const isClosed = Boolean(comp?.closed);
      const I = comp?.currentA ?? 0;
      const V = comp?.sourceV ?? 0;
      const R = comp?.totalR ?? 0;
      const P = comp?.powerW ?? 0;
      const blown = circuitAnalysis.blownFuseIds.has(it.id);

      const inCore = Boolean(comp?.coreMemberIds.has(it.id));
      const activeHere = isClosed && inCore;
      const wireCountHere = customWires.reduce(
        (n, w) => (w.fromId === it.id || w.toId === it.id ? n + 1 : n),
        0
      );

      const statusSub = !running
        ? 'PAUSED'
        : !comp
          ? 'UNWIRED'
          : blown || comp.blownFuse
            ? 'FUSE BLOWN'
            : comp.blockedBySwitch && !isClosed
              ? 'SWITCH OFF'
              : comp.missingPolarity === 'neg'
                ? 'NEED − BLUE'
                : comp.missingPolarity === 'pos'
                  ? 'NEED + RED'
                  : comp.hasOpenLoop
                    ? 'OPEN LOOP'
                    : isClosed
                      ? inCore
                        ? `${R.toFixed(0)} Ω LOOP`
                        : 'NOT IN LOOP'
                      : 'NO SOURCE';

      switch (it.kind) {
        case 'psu':
          map[it.id] = {
            displayValue: `${it.value.toFixed(0)} V`,
            displaySub: activeHere
              ? `${I.toFixed(2)} A`
              : comp?.missingPolarity === 'neg'
                ? 'NEED −'
                : comp?.missingPolarity === 'pos'
                  ? 'NEED +'
                  : running
                    ? 'OPEN'
                    : 'STANDBY',
            displayAccent: activeHere ? '#4ade80' : '#f8fafc',
          };
          break;
        case 'ammeter': {
          const ammeterI = activeHere ? I : 0;
          map[it.id] = {
            displayValue: `${ammeterI.toFixed(2)} A`,
            displaySub: statusSub,
            displayAccent: ammeterI > 0.005 ? '#fbbf24' : '#94a3b8',
          };
          break;
        }
        case 'voltmeter': {
          const voltActive = activeHere && comp?.hasSource && !comp.blownFuse;
          map[it.id] = {
            displayValue: `${(voltActive ? V : 0).toFixed(2)} V`,
            displaySub: voltActive
              ? 'CONNECTED'
              : wireCountHere === 1
                ? '1 WIRE ONLY'
                : statusSub,
            displayAccent: voltActive ? '#38bdf8' : '#94a3b8',
          };
          break;
        }
        case 'galvanometer': {
          const linkedCoils = circuitAnalysis.galvToCoils.get(it.id) || [];
          const inducedMa = linkedCoils.reduce((sum, cid) => sum + (inducedPulses[cid] ?? 0), 0);
          const dcMa = activeHere ? THREE.MathUtils.clamp(I * 120 * (comp?.flowDirection ?? 1), -490, 490) : 0;
          const totalMa = Math.abs(inducedMa) > Math.abs(dcMa) ? inducedMa : dcMa;
          map[it.id] = {
            displayValue: `${totalMa > 0 ? '+' : ''}${totalMa.toFixed(0)} mA`,
            displaySub: Math.abs(inducedMa) > 5 ? 'INDUCED!' : activeHere ? 'CURRENT' : 'MOVE MAGNET',
            displayAccent: Math.abs(totalMa) > 5 ? '#34d399' : '#94a3b8',
          };
          break;
        }
        case 'ohmmeter':
          map[it.id] = {
            displayValue: comp && wireCountHere >= 2 && comp.totalR > 0 ? `${comp.totalR.toFixed(1)} Ω` : '--- Ω',
            displaySub: comp && wireCountHere >= 2 ? 'MEASURED' : wireCountHere === 1 ? '1 WIRE ONLY' : 'UNWIRED',
            displayAccent: '#fb923c',
          };
          break;
        case 'multimeter': {
          const meterI = activeHere ? I : 0;
          map[it.id] = {
            displayValue: `${meterI.toFixed(2)} A`,
            displaySub: activeHere ? `${V.toFixed(0)}V · ${P.toFixed(1)}W` : statusSub,
            displayAccent: meterI > 0.005 ? '#facc15' : '#cbd5e1',
          };
          break;
        }
        case 'oscilloscope':
          map[it.id] = {
            displayValue: `${it.value} Hz`,
            displaySub: activeHere ? `${V.toFixed(1)}V · ${I.toFixed(2)}A` : statusSub,
          };
          break;
        case 'lux_meter': {
          const boost = lightBoosts[it.id] ?? 0;
          const lx = Math.round(it.value + boost * 650);
          map[it.id] = {
            displayValue: `${lx} lx`,
            displaySub: boost > 0.1 ? 'LIGHT DETECTED' : 'AMBIENT',
            lightFactor: THREE.MathUtils.clamp(lx / 900, 0.1, 1),
          };
          break;
        }
        case 'bulb':
        case 'led_diode':
          map[it.id] = {
            bulbGlow: activeHere ? THREE.MathUtils.clamp(I / 1.1, 0.25, 2.0) : 0,
            circuitClosed: activeHere,
          };
          break;
        case 'dc_motor':
        case 'fan_load':
          map[it.id] = {
            motorSpeed: activeHere ? THREE.MathUtils.clamp(I * 5.2, 2.0, 22) : 0,
            circuitClosed: activeHere,
          };
          break;
        case 'buzzer':
          map[it.id] = {
            buzzerActive: activeHere && I > 0.05,
            circuitClosed: activeHere,
          };
          break;
        case 'heater_coil':
          map[it.id] = {
            heatGlow: activeHere ? THREE.MathUtils.clamp((I * I * it.value) / 14, 0.15, 2.0) : 0,
            circuitClosed: activeHere,
          };
          break;
        case 'fuse_holder':
          map[it.id] = {
            circuitClosed: !blown,
            displaySub: blown ? 'BLOWN!' : `MAX ${it.value}A`,
          };
          break;
        case 'solenoid':
        case 'electromagnet': {
          const hasPulse = Math.abs(inducedPulses[it.id] ?? 0) > 5;
          map[it.id] = {
            fieldActive: (activeHere && I > 0.05) || hasPulse,
            circuitClosed: activeHere,
          };
          break;
        }
        case 'pickup_coil':
          map[it.id] = {
            fieldActive: Math.abs(inducedPulses[it.id] ?? 0) > 5,
          };
          break;
        case 'compass': {
          const m = magnetismData.anglesById[it.id];
          map[it.id] = {
            compassAngleRad: m ? m.rad : 0,
          };
          break;
        }
        case 'iron_filings': {
          const m = magnetismData.anglesById[it.id];
          map[it.id] = {
            ironAngleRad: m ? m.rad : 0,
          };
          break;
        }
        case 'electroscope':
          map[it.id] = {
            leafAngleDeg: electroscopeAngles[it.id] ?? it.value,
          };
          break;
        default:
          break;
      }
    });

    return map;
  }, [items, customWires, circuitAnalysis, running, lightBoosts, inducedPulses, magnetismData, electroscopeAngles]);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return INSTRUMENT_CATALOG.filter((item) => {
      if (q) {
        return (
          item.name.toLowerCase().includes(q) ||
          item.shortLabel.toLowerCase().includes(q) ||
          item.categoryLabel.toLowerCase().includes(q) ||
          item.chapterRef.toLowerCase().includes(q)
        );
      }
      if (categoryFilter === 'wires') return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }
      return true;
    });
  }, [categoryFilter, searchQuery]);

  const handleDropIntoSlot = (slot: BenchSlot) => {
    if (!armedKind || occupiedSlots.has(slot.index)) return;
    const spec = INSTRUMENT_MAP[armedKind];
    const nextItem: PlacedInstrument = {
      id: `inst-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      kind: armedKind,
      slotIndex: slot.index,
      rotationY: 0,
      value: spec.defaultValue,
    };
    onChangeItems([...items, nextItem]);
    setSelectedId(nextItem.id);
    setArmedKind(null);
  };

  const toggleItemState = (target: PlacedInstrument) => {
    onChangeItems(
      items.map((it) =>
        it.id === target.id ? { ...it, value: it.value > 0 ? 0 : 1 } : it
      )
    );
  };

  const handleInstrumentClick = (inst: PlacedInstrument) => {
    if (wireMode) {
      if (!wireStartId) {
        setWireStartId(inst.id);
        return;
      }
      if (wireStartId === inst.id) {
        setWireStartId(null);
        return;
      }
      const term: WireTerminal = activeWireOpt.terminal;
      // Avoid creating an identical duplicate wire on the exact same terminals
      const exists = customWires.some(
        (w) =>
          w.fromTerminal === term &&
          w.toTerminal === term &&
          ((w.fromId === wireStartId && w.toId === inst.id) ||
            (w.fromId === inst.id && w.toId === wireStartId))
      );
      if (!exists) {
        const nextWire: CustomWire = {
          id: `wire-${Date.now()}-${Math.floor(Math.random() * 999)}`,
          fromId: wireStartId,
          toId: inst.id,
          fromTerminal: term,
          toTerminal: term,
          color: activeWireOpt.hex,
          animated: true,
        };
        setCustomWires((prev) => [...prev, nextWire]);
      }
      setWireStartId(null);
      return;
    }

    setSelectedId(inst.id);
    // Direct intuitive click toggles switches, push buttons, breaker, diode, and laser immediately
    if (TOGGLE_KINDS.has(inst.kind)) {
      toggleItemState(inst);
    }
  };

  const handleRotateSelected = () => {
    if (!selectedId) return;
    onChangeItems(
      items.map((it) =>
        it.id === selectedId ? { ...it, rotationY: it.rotationY + Math.PI / 4 } : it
      )
    );
  };

  const handleDeleteSelected = () => {
    if (!selectedId) return;
    onChangeItems(items.filter((it) => it.id !== selectedId));
    setCustomWires((prev) => prev.filter((w) => w.fromId !== selectedId && w.toId !== selectedId));
    setSelectedId(null);
  };

  const handleValueChange = (val: number) => {
    if (!selectedId) return;
    onChangeItems(items.map((it) => (it.id === selectedId ? { ...it, value: val } : it)));
  };

  const handleClearTable = () => {
    onChangeItems([]);
    setCustomWires([]);
    setSelectedId(null);
    setArmedKind(null);
    setWireStartId(null);
    setWireMode(false);
    setInducedPulses({});
    prevCoilFluxRef.current = {};
  };

  // Instruments that belong in an electric circuit (excludes purely optical/electrostatic/magnet items)
  const circuitItems = useMemo(
    () =>
      items.filter((it) => {
        const cat = INSTRUMENT_MAP[it.kind]?.category;
        return cat === 'power' || cat === 'meters' || cat === 'circuit' || it.kind === 'solenoid' || it.kind === 'electromagnet' || it.kind === 'pickup_coil' || it.kind === 'solar_panel' || it.kind === 'wind_turbine';
      }),
    [items]
  );

  // Live Circuit Diagnostics for the student repair panel
  const circuitDiagnostics = useMemo(() => {
    const issues: {
      id: string;
      text: string;
      fixLabel?: string;
      onFix?: () => void;
    }[] = [];

    if (circuitItems.length === 0) {
      return { issues, healthy: false, hasCircuit: false };
    }

    const sources = circuitItems.filter((it) => POWER_SOURCE_KINDS.has(it.kind));
    if (sources.length === 0) {
      issues.push({
        id: 'no-source',
        text: 'لا يوجد مصدر جهد (أضف مجهّز DC أو بطارية).',
      });
    }

    if (!running) {
      issues.push({
        id: 'paused',
        text: 'المحاكاة متوقفة مؤقتاً — اضغط تشغيل لبدء سريان التيار.',
        fixLabel: 'تشغيل',
        onFix: () => onToggleRunning?.(),
      });
    }

    circuitItems.forEach((it) => {
      if (isSwitchOpen(it)) {
        const name = INSTRUMENT_MAP[it.kind].shortLabel;
        issues.push({
          id: `sw-${it.id}`,
          text: `${name} مفصول ويمنع مرور التيار (0.00 A).`,
          fixLabel: 'تشغيل',
          onFix: () =>
            onChangeItems(
              items.map((x) => (x.id === it.id ? { ...x, value: 1 } : x))
            ),
        });
      }
    });

    circuitAnalysis.blownFuseIds.forEach((fid) => {
      const fItem = itemById.get(fid);
      if (!fItem) return;
      issues.push({
        id: `fuse-${fid}`,
        text: `انصهر فاصم الأمان لأن التيار تجاوز ${fItem.value} A.`,
        fixLabel: 'استبدال',
        onFix: () =>
          onChangeItems(
            items.map((x) => (x.id === fid ? { ...x, value: Math.max(10, x.value + 5) } : x))
          ),
      });
    });

    // Check wire count per circuit device
    const wireDegree = new Map<string, number>();
    circuitItems.forEach((it) => wireDegree.set(it.id, 0));
    customWires.forEach((w) => {
      if (wireDegree.has(w.fromId)) wireDegree.set(w.fromId, (wireDegree.get(w.fromId) ?? 0) + 1);
      if (wireDegree.has(w.toId)) wireDegree.set(w.toId, (wireDegree.get(w.toId) ?? 0) + 1);
    });

    const unwired = circuitItems.filter((it) => (wireDegree.get(it.id) ?? 0) === 0);
    if (unwired.length > 0) {
      issues.push({
        id: 'unwired',
        text: `أدوات غير موصولة بالأسلاك: ${unwired.map((u) => INSTRUMENT_MAP[u.kind].shortLabel).join('، ')}.`,
      });
    }

    const dangling = circuitItems.filter((it) => (wireDegree.get(it.id) ?? 0) === 1);
    if (dangling.length > 0 && !circuitAnalysis.primaryComp?.closed) {
      issues.push({
        id: 'dangling',
        text: `مسار مفتوح عند: ${dangling.map((d) => INSTRUMENT_MAP[d.kind].shortLabel).join('، ')} — اربط السلك الثاني لإغلاق الحلقة.`,
      });
    } else if (dangling.length > 0) {
      issues.push({
        id: 'dangling-meter',
        text: `موصول بسلك واحد فقط (لا يعمل): ${dangling.map((d) => INSTRUMENT_MAP[d.kind].shortLabel).join('، ')}.`,
      });
    }

    if (circuitAnalysis.primaryComp?.missingPolarity === 'neg') {
      issues.push({
        id: 'missing-neg',
        text: 'موصول بالسلك الموجب (+ أحمر) فقط — ناقص السلك السالب (− أزرق) ولن تعمل الدارة (0.00 A).',
      });
    } else if (circuitAnalysis.primaryComp?.missingPolarity === 'pos') {
      issues.push({
        id: 'missing-pos',
        text: 'موصول بالسلك السالب (− أزرق) فقط — ناقص السلك الموجب (+ أحمر) ولن تعمل الدارة (0.00 A).',
      });
    }

    const healthy = Boolean(circuitAnalysis.primaryComp?.closed && circuitAnalysis.primaryComp.currentA > 0.005 && issues.length === 0);
    return { issues, healthy, hasCircuit: true };
  }, [circuitItems, items, customWires, circuitAnalysis, running, itemById, onChangeItems, onToggleRunning]);

  // Identify the EXACT single missing wire to complete or repair the circuit
  const missingWireHint = useMemo((): {
    fromId: string;
    toId: string;
    fromTerminal: WireTerminal;
    toTerminal: WireTerminal;
    color: string;
    label: string;
  } | null => {
    if (circuitItems.length < 2) return null;
    if (circuitAnalysis.primaryComp?.closed && circuitDiagnostics.issues.every((i) => i.id !== 'dangling-meter' && i.id !== 'unwired')) {
      return null;
    }

    const deg = new Map<string, number>();
    circuitItems.forEach((it) => deg.set(it.id, 0));
    customWires.forEach((w) => {
      if (deg.has(w.fromId)) deg.set(w.fromId, (deg.get(w.fromId) ?? 0) + 1);
      if (deg.has(w.toId)) deg.set(w.toId, (deg.get(w.toId) ?? 0) + 1);
    });

    const isAlreadyDirectlyLinked = (aId: string, bId: string, term: WireTerminal) =>
      customWires.some(
        (w) =>
          w.fromTerminal === term &&
          w.toTerminal === term &&
          ((w.fromId === aId && w.toId === bId) || (w.fromId === bId && w.toId === aId))
      );

    const sources = circuitItems.filter((it) => POWER_SOURCE_KINDS.has(it.kind));
    const dangling = circuitItems.filter((it) => (deg.get(it.id) ?? 0) === 1);
    const unwired = circuitItems.filter((it) => (deg.get(it.id) ?? 0) === 0);

    // Case 0: Loop is wired with ONLY ONE polarity (all red + OR all blue −) -> guide the exact missing opposite wire!
    const missingPol = circuitAnalysis.primaryComp?.missingPolarity;
    if (missingPol && sources.length > 0 && unwired.length === 0) {
      const src = sources[0];
      const other = circuitItems.find((it) => it.id !== src.id && !POWER_SOURCE_KINDS.has(it.kind)) || circuitItems.find((it) => it.id !== src.id);
      if (other && !isAlreadyDirectlyLinked(other.id, src.id, missingPol)) {
        const isBlue = missingPol === 'neg';
        return {
          fromId: other.id,
          toId: src.id,
          fromTerminal: missingPol,
          toTerminal: missingPol,
          color: isBlue ? '#2563eb' : '#ef4444',
          label: `السلك الناقص: (${INSTRUMENT_MAP[other.kind].shortLabel}) ← (${INSTRUMENT_MAP[src.kind].shortLabel}) ${isBlue ? 'أزرق (−)' : 'أحمر (+)'}`,
        };
      }
    }

    // Case 1: Two open ends in an open chain (e.g., PSU -> Switch -> Ammeter -> Bulb) -> ONE opposite-polarity return wire closes the entire circuit!
    if (dangling.length >= 2) {
      const a = dangling.find((d) => !POWER_SOURCE_KINDS.has(d.kind)) || dangling[dangling.length - 1];
      const b = dangling.find((d) => d.id !== a.id && POWER_SOURCE_KINDS.has(d.kind)) || dangling.find((d) => d.id !== a.id)!;
      const srcHasPos = customWires.some(
        (w) => (w.fromId === b.id && w.fromTerminal === 'pos') || (w.toId === b.id && w.toTerminal === 'pos')
      );
      const srcHasNeg = customWires.some(
        (w) => (w.fromId === b.id && w.fromTerminal === 'neg') || (w.toId === b.id && w.toTerminal === 'neg')
      );
      const term: WireTerminal = srcHasPos && !srcHasNeg ? 'neg' : !srcHasPos && srcHasNeg ? 'pos' : 'neg';
      const useBlue = term === 'neg';
      if (!isAlreadyDirectlyLinked(a.id, b.id, term)) {
        return {
          fromId: a.id,
          toId: b.id,
          fromTerminal: term,
          toTerminal: term,
          color: useBlue ? '#2563eb' : '#ef4444',
          label: `السلك الناقص: (${INSTRUMENT_MAP[a.kind].shortLabel}) ← (${INSTRUMENT_MAP[b.kind].shortLabel}) ${useBlue ? 'أزرق (−)' : 'أحمر (+)'}`,
        };
      }
    }

    // Case 2: One dangling node + at least one unwired node -> connect them next!
    if (dangling.length >= 1 && unwired.length >= 1) {
      const a = dangling[0];
      const b = unwired[0];
      return {
        fromId: a.id,
        toId: b.id,
        fromTerminal: 'pos',
        toTerminal: 'pos',
        color: '#ef4444',
        label: `السلك الناقص: (${INSTRUMENT_MAP[a.kind].shortLabel}) ← (${INSTRUMENT_MAP[b.kind].shortLabel}) أحمر (+)`,
      };
    }

    // Case 3: Fresh unwired instruments -> start from power source (+) to the next item
    if (unwired.length >= 2) {
      const a = sources.find((s) => (deg.get(s.id) ?? 0) === 0) || unwired[0];
      const b = unwired.find((u) => u.id !== a.id)!;
      return {
        fromId: a.id,
        toId: b.id,
        fromTerminal: 'pos',
        toTerminal: 'pos',
        color: '#ef4444',
        label: `ابدأ بربط: (${INSTRUMENT_MAP[a.kind].shortLabel}) ← (${INSTRUMENT_MAP[b.kind].shortLabel}) أحمر (+)`,
      };
    }

    // Case 4: Single leftover unwired device alongside an already wired source/loop
    if (unwired.length === 1 && circuitItems.length >= 2) {
      const a = unwired[0];
      const b = sources[0] || circuitItems.find((it) => it.id !== a.id)!;
      return {
        fromId: b.id,
        toId: a.id,
        fromTerminal: 'pos',
        toTerminal: 'pos',
        color: '#ef4444',
        label: `أضف سلكاً لـ: (${INSTRUMENT_MAP[b.kind].shortLabel}) ← (${INSTRUMENT_MAP[a.kind].shortLabel}) أحمر (+)`,
      };
    }

    // Case 5: Single dangling device -> close back to the power source with blue (−)
    if (dangling.length === 1) {
      const a = dangling[0];
      const b = sources.find((s) => s.id !== a.id) || circuitItems.find((it) => it.id !== a.id)!;
      const term: WireTerminal = 'neg';
      if (!isAlreadyDirectlyLinked(a.id, b.id, term)) {
        return {
          fromId: a.id,
          toId: b.id,
          fromTerminal: term,
          toTerminal: term,
          color: '#2563eb',
          label: `أغلق المسار: (${INSTRUMENT_MAP[a.kind].shortLabel}) ← (${INSTRUMENT_MAP[b.kind].shortLabel}) أزرق (−)`,
        };
      }
    }

    return null;
  }, [circuitItems, customWires, circuitAnalysis.primaryComp?.closed, circuitAnalysis.primaryComp?.missingPolarity, circuitDiagnostics.issues]);

  // Connect ONLY the single missing wire (preserving every other wire the student already placed!)
  const handleConnectSingleMissingWire = () => {
    if (!missingWireHint) return;
    const nextWire: CustomWire = {
      id: `fix-wire-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      fromId: missingWireHint.fromId,
      toId: missingWireHint.toId,
      fromTerminal: missingWireHint.fromTerminal,
      toTerminal: missingWireHint.toTerminal,
      color: missingWireHint.color,
      animated: true,
    };
    setCustomWires((prev) => [...prev, nextWire]);
    setWireStartId(null);
  };

  // One-tap Auto-Repair: closes open switches, unpauses, lifts blown fuse, and wires placed circuit items into a proper red (+)/blue (−) closed loop
  const handleAutoRepairCircuit = () => {
    if (circuitItems.length < 2) return;
    const fixedItems = items.map((it) => {
      if (isSwitchOpen(it)) return { ...it, value: 1 };
      if (circuitAnalysis.blownFuseIds.has(it.id)) return { ...it, value: Math.max(10, it.value + 5) };
      return it;
    });
    onChangeItems(fixedItems);
    if (!running && onToggleRunning) onToggleRunning();

    // Order loop starting from a power source
    const ordered = [...circuitItems].sort((a, b) => {
      const aSrc = POWER_SOURCE_KINDS.has(a.kind) ? 0 : 1;
      const bSrc = POWER_SOURCE_KINDS.has(b.kind) ? 0 : 1;
      return aSrc - bSrc;
    });

    const newWires: CustomWire[] = [];
    const now = Date.now();
    for (let i = 0; i < ordered.length; i++) {
      const from = ordered[i];
      const to = ordered[(i + 1) % ordered.length];
      const isReturn = i === ordered.length - 1;
      newWires.push({
        id: `auto-wire-${now}-${i}`,
        fromId: from.id,
        toId: to.id,
        fromTerminal: isReturn ? 'neg' : 'pos',
        toTerminal: isReturn ? 'neg' : 'pos',
        color: isReturn ? '#2563eb' : '#ef4444',
        animated: true,
      });
    }
    setCustomWires(newWires);
    setWireMode(false);
    setWireStartId(null);
  };

  // Optional Broken-Circuit Repair Challenges (only loaded when student clicks!)
  const loadRepairChallenge = (challenge: 'switch_wire' | 'unwired_ohm' | 'blown_fuse') => {
    const t = Date.now();
    setSelectedId(null);
    setArmedKind(null);
    setWireStartId(null);
    setWireMode(true);
    setSelectedWireOptIdx(1); // Start on blue (−) return wire for quick intuitive repair!

    if (challenge === 'switch_wire') {
      const psu: PlacedInstrument = { id: `c-psu-${t}`, kind: 'psu', slotIndex: 5, rotationY: 0, value: 12 };
      const sw: PlacedInstrument = { id: `c-sw-${t}`, kind: 'knife_switch', slotIndex: 6, rotationY: 0, value: 0 };
      const amm: PlacedInstrument = { id: `c-amm-${t}`, kind: 'ammeter', slotIndex: 7, rotationY: 0, value: 0 };
      const bulb: PlacedInstrument = { id: `c-bulb-${t}`, kind: 'bulb', slotIndex: 8, rotationY: 0, value: 6 };
      onChangeItems([psu, sw, amm, bulb]);
      setCustomWires([
        { id: `cw-1-${t}`, fromId: psu.id, toId: sw.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `cw-2-${t}`, fromId: sw.id, toId: amm.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `cw-3-${t}`, fromId: amm.id, toId: bulb.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
      ]);
      // Missing: turn ON switch + connect blue (−) wire from Bulb to PSU!
    } else if (challenge === 'unwired_ohm') {
      const psu: PlacedInstrument = { id: `c-psu-${t}`, kind: 'psu', slotIndex: 6, rotationY: 0, value: 10 };
      const amm: PlacedInstrument = { id: `c-amm-${t}`, kind: 'ammeter', slotIndex: 7, rotationY: 0, value: 0 };
      const res: PlacedInstrument = { id: `c-res-${t}`, kind: 'resistor_box', slotIndex: 8, rotationY: 0, value: 10 };
      onChangeItems([psu, amm, res]);
      setCustomWires([]);
      setSelectedWireOptIdx(0); // Start on red (+) wire
    } else {
      const bat: PlacedInstrument = { id: `c-bat-${t}`, kind: 'car_battery', slotIndex: 5, rotationY: 0, value: 12 };
      const fuse: PlacedInstrument = { id: `c-fuse-${t}`, kind: 'fuse_holder', slotIndex: 6, rotationY: 0, value: 1 };
      const amm: PlacedInstrument = { id: `c-amm-${t}`, kind: 'ammeter', slotIndex: 7, rotationY: 0, value: 0 };
      const heat: PlacedInstrument = { id: `c-heat-${t}`, kind: 'heater_coil', slotIndex: 8, rotationY: 0, value: 8 };
      onChangeItems([bat, fuse, amm, heat]);
      setCustomWires([
        { id: `cw-1-${t}`, fromId: bat.id, toId: fuse.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `cw-2-${t}`, fromId: fuse.id, toId: amm.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `cw-3-${t}`, fromId: amm.id, toId: heat.id, fromTerminal: 'pos', toTerminal: 'pos', color: '#ef4444', animated: true },
        { id: `cw-4-${t}`, fromId: heat.id, toId: bat.id, fromTerminal: 'neg', toTerminal: 'neg', color: '#2563eb', animated: true },
      ]);
      setWireMode(false);
    }
    setRepairOpen(true);
  };

  const selectedSpec = selectedItem ? INSTRUMENT_MAP[selectedItem.kind] : null;

  // Smart Arabic circuit status summary pill
  const statusPill = useMemo(() => {
    if (items.length === 0) {
      return { text: 'الطاولة فارغة', cls: 'border-sky-500/25 bg-[#09182e] text-slate-300' };
    }
    const comp = circuitAnalysis.primaryComp;
    if (comp?.blownFuse) {
      return { text: 'انصهر الفاصم! (0.00 A)', cls: 'border-red-400/60 bg-red-500/20 text-red-200' };
    }
    if (comp?.closed && comp.currentA > 0.005) {
      return {
        text: `${comp.sourceV.toFixed(1)}V · ${comp.currentA.toFixed(2)}A · ${comp.totalR.toFixed(0)}Ω`,
        cls: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300',
      };
    }
    if (circuitAnalysis.anyOpenSwitch) {
      return { text: 'المفتاح مفصول (0.00 A)', cls: 'border-red-400/50 bg-red-500/20 text-red-200' };
    }
    if (comp?.missingPolarity === 'neg') {
      return {
        text: 'ناقص السلك السالب (− أزرق) — 0.00 A',
        cls: 'border-amber-400/50 bg-amber-500/15 text-amber-200',
      };
    }
    if (comp?.missingPolarity === 'pos') {
      return {
        text: 'ناقص السلك الموجب (+ أحمر) — 0.00 A',
        cls: 'border-amber-400/50 bg-amber-500/15 text-amber-200',
      };
    }
    if (comp?.hasOpenLoop) {
      return {
        text: 'دارة مفتوحة — وصّل سلك راجع لإغلاقها',
        cls: 'border-amber-400/50 bg-amber-500/15 text-amber-200',
      };
    }
    if (circuitAnalysis.anySource && customWires.length === 0) {
      return {
        text: 'اربط الأسلاك (+ أحمر و − أزرق)',
        cls: 'border-sky-400/40 bg-sky-500/15 text-sky-200',
      };
    }
    if (!running) {
      return { text: 'متوقف (0.00 A)', cls: 'border-slate-500/40 bg-slate-500/15 text-slate-300' };
    }
    return null;
  }, [items.length, circuitAnalysis, customWires.length, running]);

  if (webglFailed) {
    return (
      <div className="flex h-full min-h-[360px] flex-col items-center justify-center rounded-2xl border border-amber-500/30 bg-[#081326] p-6 text-center">
        <p className="text-base font-bold text-amber-300">تعذّر تهيئة طاولة المختبر ثلاثية الأبعاد</p>
        <p className="mt-2 max-w-md text-xs text-slate-300">
          يمكنك التبديل إلى «محاكاة 3D» أو «المخطط» من الأعلى لمتابعة التجارب.
        </p>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-0 w-full flex-1 flex-col overflow-hidden bg-[#060f1f]">
      {/* Slim Top Toolbar (NO preset buttons — only clean Clear Table + tools) */}
      <div className="z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-sky-500/20 bg-[#091525]/95 px-2.5 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleClearTable}
            className="flex items-center gap-1 rounded-lg border border-red-400/35 bg-red-500/15 px-2.5 py-1.5 text-xs font-bold text-red-200 transition hover:bg-red-500/25 whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" />
            تفريغ الطاولة
          </button>

          <button
            type="button"
            onClick={() => {
              setWireMode((v) => !v);
              setWireStartId(null);
              setArmedKind(null);
            }}
            className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition whitespace-nowrap ${
              wireMode
                ? 'border-amber-400 bg-amber-500 text-slate-950'
                : 'border-sky-500/25 bg-[#0c1b30] text-sky-200 hover:bg-[#132946]'
            }`}
          >
            <Cable className="h-3.5 w-3.5" />
            {wireMode ? 'إيقاف التوصيل' : 'ربط سلك'}
          </button>

          <button
            type="button"
            onClick={() => setRepairOpen((v) => !v)}
            className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition whitespace-nowrap ${
              repairOpen
                ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                : circuitDiagnostics.healthy
                  ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                  : circuitDiagnostics.issues.length > 0
                    ? 'border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                    : 'border-sky-500/25 bg-[#0c1b30] text-sky-200 hover:bg-[#132946]'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            إصلاح الدائرة
            {circuitDiagnostics.issues.length > 0 && !circuitDiagnostics.healthy && (
              <span className="rounded-full bg-amber-400 px-1.5 text-[10px] font-extrabold text-slate-950">
                {circuitDiagnostics.issues.length}
              </span>
            )}
          </button>

          {wireMode && (
            <div className="flex items-center gap-1 rounded-lg border border-amber-400/35 bg-[#0c1b30] px-1.5 py-1">
              {WIRE_COLORS.map((wc, idx) => (
                <button
                  key={wc.id}
                  type="button"
                  onClick={() => setSelectedWireOptIdx(idx)}
                  className={`flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold transition whitespace-nowrap ${
                    selectedWireOptIdx === idx
                      ? 'bg-white/15 text-white ring-1 ring-white/50'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: wc.hex }} />
                  {wc.terminal === 'pos' ? '+ أحمر' : wc.terminal === 'neg' ? '− أزرق' : 'E'}
                </button>
              ))}
            </div>
          )}

          {statusPill && (
            <span
              className={`rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-bold whitespace-nowrap ${statusPill.cls}`}
            >
              {statusPill.text}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          {onToggleRunning && (
            <button
              type="button"
              onClick={onToggleRunning}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold whitespace-nowrap ${
                running ? 'bg-sky-500 text-slate-950' : 'bg-emerald-500 text-slate-950'
              }`}
              title="تشغيل / إيقاف"
            >
              {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowLabels((v) => !v)}
            className={`rounded-lg p-1.5 transition ${
              showLabels ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:text-white'
            }`}
            title="إظهار / إخفاء أسماء الأدوات"
          >
            <Tag className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowGrid((v) => !v)}
            className={`rounded-lg p-1.5 transition ${
              showGrid ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:text-white'
            }`}
            title="إظهار / إخفاء شبكة التثبيت"
          >
            <Grid3X3 className="h-4 w-4" />
          </button>
          {onZoomIn && (
            <button
              type="button"
              onClick={onZoomIn}
              className="rounded-lg p-1.5 text-slate-200 hover:bg-sky-500/20"
              title="تقريب"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          )}
          {onZoomOut && (
            <button
              type="button"
              onClick={onZoomOut}
              className="rounded-lg p-1.5 text-slate-200 hover:bg-sky-500/20"
              title="إبعاد"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
          )}
          {onResetCamera && (
            <button
              type="button"
              onClick={onResetCamera}
              className="rounded-lg px-2 py-1 text-[11px] font-bold text-slate-200 hover:bg-sky-500/20"
            >
              توسيط
            </button>
          )}
        </div>
      </div>

      {/* Interactive Circuit Repair & Diagnostics Strip */}
      {repairOpen && (
        <div className="z-20 shrink-0 border-b border-emerald-400/30 bg-[#081a2d]/98 px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-extrabold text-white">
              {circuitDiagnostics.healthy ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  <span className="text-emerald-300">أحسنت! الدائرة مغلقة وتعمل والأميتر يقرأ فعلياً</span>
                </>
              ) : (
                <>
                  <Wrench className="h-4 w-4 text-amber-400" />
                  <span>نظام إصلاح الدائرة وفحص التوصيل</span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {circuitItems.length >= 2 && !circuitDiagnostics.healthy && (
                <button
                  type="button"
                  onClick={handleAutoRepairCircuit}
                  className="flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-extrabold text-slate-950 hover:bg-emerald-400 whitespace-nowrap"
                >
                  <Zap className="h-3.5 w-3.5" />
                  إصلاح الأسلاك تلقائياً
                </button>
              )}
              <button
                type="button"
                onClick={() => setRepairOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:text-white"
                title="إغلاق"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {missingWireHint && (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-sky-400/45 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-bold text-sky-100">
              <span>⚡ {missingWireHint.label} (أو انقر على الخط المتقطع داخل الطاولة)</span>
              <button
                type="button"
                onClick={handleConnectSingleMissingWire}
                className="shrink-0 rounded-md bg-sky-400 px-2.5 py-1 text-[10px] font-extrabold text-slate-950 hover:bg-sky-300 whitespace-nowrap"
              >
                وصّل هذا السلك
              </button>
            </div>
          )}

          {circuitDiagnostics.issues.length > 0 && (
            <div className="mt-1.5 flex flex-col gap-1 max-h-20 overflow-y-auto">
              {circuitDiagnostics.issues.map((issue) => (
                <div
                  key={issue.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-amber-400/25 bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-100"
                >
                  <span>• {issue.text}</span>
                  {issue.fixLabel && issue.onFix && (
                    <button
                      type="button"
                      onClick={issue.onFix}
                      className="shrink-0 rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-slate-950 hover:bg-amber-300"
                    >
                      {issue.fixLabel}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-sky-500/15 pt-1.5">
            <span className="text-[10px] font-bold text-slate-400 whitespace-nowrap">تمارين إصلاح:</span>
            <button
              type="button"
              onClick={() => loadRepairChallenge('switch_wire')}
              className="rounded-md border border-sky-500/30 bg-[#0d223d] px-2 py-1 text-[10px] font-bold text-sky-200 hover:bg-sky-500/20 whitespace-nowrap"
            >
              1. مفتاح مفصول + سلك ناقص
            </button>
            <button
              type="button"
              onClick={() => loadRepairChallenge('unwired_ohm')}
              className="rounded-md border border-sky-500/30 bg-[#0d223d] px-2 py-1 text-[10px] font-bold text-sky-200 hover:bg-sky-500/20 whitespace-nowrap"
            >
              2. ربط دارة أوم والأميتر
            </button>
            <button
              type="button"
              onClick={() => loadRepairChallenge('blown_fuse')}
              className="rounded-md border border-sky-500/30 bg-[#0d223d] px-2 py-1 text-[10px] font-bold text-sky-200 hover:bg-sky-500/20 whitespace-nowrap"
            >
              3. فاصم أمان محترق
            </button>
          </div>
        </div>
      )}

      {/* Ultra-compact single-row Inspector Strip (never wraps or pushes the bottom tray off-screen on mobile!) */}
      {selectedItem && selectedSpec && (
        <div className="z-20 flex shrink-0 items-center gap-2 overflow-x-auto border-b border-sky-400/30 bg-[#0b1e38]/95 px-2.5 py-1.5 text-xs">
          <div className="flex shrink-0 items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: selectedSpec.accent }}
            />
            <span className="font-extrabold text-white whitespace-nowrap">{selectedSpec.shortLabel}</span>
            <span className="text-[10px] text-sky-300 whitespace-nowrap">
              {BENCH_SLOTS[selectedItem.slotIndex]?.label}
            </span>
          </div>

          <div className="flex shrink-0 flex-1 items-center justify-end gap-1.5">
            {selectedItem.kind === 'switch_3way' ? (
              <div className="flex items-center gap-1">
                {(
                  [
                    [1, 'شحن'],
                    [0, 'فصل (0A)'],
                    [-1, 'تفريغ'],
                  ] as const
                ).map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => handleValueChange(val)}
                    className={`rounded-md px-2 py-1 text-[11px] font-bold transition ${
                      selectedItem.value === val
                        ? val === 0
                          ? 'bg-red-500 text-white'
                          : val < 0
                            ? 'bg-orange-500 text-slate-950'
                            : 'bg-emerald-500 text-slate-950'
                        : 'bg-[#10243f] text-slate-200'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            ) : TOGGLE_KINDS.has(selectedItem.kind) ? (
              <button
                type="button"
                onClick={() => toggleItemState(selectedItem)}
                className={`flex items-center gap-1 rounded-md px-3 py-1 text-[11px] font-extrabold transition ${
                  selectedItem.value > 0
                    ? 'bg-emerald-500 text-slate-950'
                    : 'border border-red-400/50 bg-red-500/25 text-red-100'
                }`}
              >
                <Power className="h-3.5 w-3.5" />
                {selectedItem.value > 0 ? 'شغّال — انقر للإطفاء' : 'مطفأ — انقر للتشغيل'}
              </button>
            ) : selectedSpec.maxValue > selectedSpec.minValue ? (
              <div className="flex items-center gap-2">
                <span className="font-mono-num text-[11px] font-bold text-amber-300 whitespace-nowrap">
                  {selectedItem.value} {selectedSpec.unitLabel}
                </span>
                <input
                  type="range"
                  min={selectedSpec.minValue}
                  max={selectedSpec.maxValue}
                  step={selectedSpec.stepValue}
                  value={selectedItem.value}
                  onChange={(e) => handleValueChange(Number(e.target.value))}
                  className="lab-slider w-24 sm:w-32"
                />
              </div>
            ) : null}

            <button
              type="button"
              onClick={handleRotateSelected}
              className="rounded-md bg-[#132946] p-1.5 text-sky-200 hover:bg-sky-500/25"
              title="تدوير 45°"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleDeleteSelected}
              className="rounded-md bg-red-500/20 p-1.5 text-red-300 hover:bg-red-500/35"
              title="حذف الأداة"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="rounded-md p-1 text-slate-400 hover:text-white"
              title="إغلاق"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main R3F 3D Canvas */}
      <div className="relative min-h-[340px] flex-1 md:min-h-[420px]">
        <Canvas
          shadows={!isSoftwareGl}
          dpr={isSoftwareGl ? 1 : [1, 1.75]}
          camera={{ position: [0, 5.5, 9.4], fov: 40, near: 0.1, far: 80 }}
          gl={{
            antialias: !isSoftwareGl,
            alpha: false,
            powerPreference: 'default',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener('webglcontextlost', (e) => {
              e.preventDefault();
              setWebglFailed(true);
            });
          }}
          onPointerMissed={() => {
            setSelectedId(null);
            if (wireMode) setWireStartId(null);
          }}
        >
          <LabLightingR3F isSoftwareGl={isSoftwareGl} />
          <LabWorkbenchMeshR3F
            showDropSlots={showGrid || Boolean(armedKind)}
            armedToPlace={Boolean(armedKind)}
            occupiedSlots={occupiedSlots}
            onSelectSlot={handleDropIntoSlot}
            onClearSelection={() => {
              setSelectedId(null);
              if (wireMode) setWireStartId(null);
            }}
          />

          {/* Exact terminal-to-terminal wires with staggered arcs & polarity colors */}
          {customWires.map((cw, idx) => {
            const a = itemById.get(cw.fromId);
            const b = itemById.get(cw.toId);
            if (!a || !b) return null;
            const start = getTerminalWorldPos(a, cw.fromTerminal);
            const end = getTerminalWorldPos(b, cw.toTerminal);
            const flow = circuitAnalysis.wireFlowMap.get(cw.id);
            const arcHeight = 0.56 + (idx % 4) * 0.15;
            const lateralOffset = ((idx % 3) - 1) * 0.14;
            return (
              <TerminalWireMesh
                key={cw.id}
                start={start}
                end={end}
                color={cw.color}
                arcHeight={arcHeight}
                lateralOffset={lateralOffset}
                animated={cw.animated}
                running={running}
                flowSpeed={flow?.speed ?? 0}
                flowDirection={flow?.dir ?? 1}
                onRemove={() =>
                  setCustomWires((prev) => prev.filter((item) => item.id !== cw.id))
                }
              />
            );
          })}

          {/* Interactive dashed pulsing guide showing the EXACT single missing wire to repair */}
          {repairOpen && missingWireHint && (() => {
            const a = itemById.get(missingWireHint.fromId);
            const b = itemById.get(missingWireHint.toId);
            if (!a || !b) return null;
            return (
              <MissingWireGuideMesh
                start={getTerminalWorldPos(a, missingWireHint.fromTerminal)}
                end={getTerminalWorldPos(b, missingWireHint.toTerminal)}
                color={missingWireHint.color}
                onConnect={handleConnectSingleMissingWire}
              />
            );
          })()}

          {/* Placed 3D Instruments */}
          {items.map((item) => {
            const slot = BENCH_SLOTS[item.slotIndex];
            if (!slot) return null;
            const spec = INSTRUMENT_MAP[item.kind];
            if (!spec) return null;
            return (
              <group key={item.id} position={[slot.x, 0, slot.z]} rotation={[0, item.rotationY, 0]}>
                <InstrumentModelR3F
                  kind={item.kind}
                  value={item.value}
                  selected={selectedId === item.id}
                  wireHighlight={wireMode && wireStartId === item.id}
                  showTerminals={wireMode}
                  activeTerminal={activeWireOpt.terminal}
                  running={running}
                  liveState={liveStateById[item.id]}
                  onClick={() => handleInstrumentClick(item)}
                />
                {showLabels && (
                  <InstrumentLabelSprite
                    text={spec.shortLabel}
                    selected={selectedId === item.id}
                  />
                )}
              </group>
            );
          })}

          <CameraRig
            resetSignal={cameraResetSignal}
            zoomSignal={zoomSignal}
            isSoftwareGl={isSoftwareGl}
          />
        </Canvas>

        {/* Contextual Hint Badges */}
        {armedKind && (
          <div className="pointer-events-none absolute top-3 left-1/2 z-10 -translate-x-1/2 rounded-xl border border-sky-400/50 bg-[#071120]/95 px-3 py-1.5 text-xs font-bold text-sky-200 shadow-lg whitespace-nowrap">
            انقر على أي مربع متاح لوضع «{INSTRUMENT_MAP[armedKind].shortLabel}»
          </div>
        )}
        {wireMode && (
          <div className="pointer-events-none absolute top-3 left-1/2 z-10 -translate-x-1/2 rounded-xl border border-amber-400/50 bg-[#071120]/95 px-3 py-1.5 text-xs font-bold text-amber-200 shadow-lg whitespace-nowrap">
            {wireStartId
              ? 'الآن انقر على الجهاز الثاني لإتمام الربط'
              : `انقر على الجهاز الأول (${activeWireOpt.terminal === 'pos' ? 'موجب + أحمر' : activeWireOpt.terminal === 'neg' ? 'سالب − أزرق' : 'تأريض E'})`}
          </div>
        )}
        {!armedKind && !wireMode && items.length === 0 && (
          <div className="pointer-events-none absolute inset-x-0 top-1/2 z-10 flex -translate-y-1/2 justify-center px-4">
            <div className="rounded-2xl border border-sky-500/25 bg-[#071120]/85 px-5 py-3 text-center shadow-xl">
              <p className="text-sm font-extrabold text-white">الطاولة فارغة وجاهزة لتجربتك</p>
              <p className="mt-1 text-xs text-slate-300">
                اختر أي أداة من الشريط السفلي ثم انقر على مربع في الطاولة لوضعها، واستخدم «ربط سلك» للتوصيل.
              </p>
            </div>
          </div>
        )}
        {customWires.length > 0 && !armedKind && !wireMode && (
          <div className="pointer-events-none absolute bottom-2 left-3 z-10 rounded-lg bg-[#071120]/80 px-2 py-0.5 text-[10px] text-slate-300">
            انقر على أي سلك لحذفه · {customWires.length} أسلاك موصولة
          </div>
        )}
      </div>

      {/* Expanded 52-Tool Instrument & Wire Tray (strictly shrink-0 so cards never disappear on mobile!) */}
      <div className="z-20 shrink-0 border-t border-sky-500/25 bg-[#091525]/98">
        <div className="flex items-center gap-1.5 overflow-x-auto px-2 py-1.5">
          <button
            type="button"
            onClick={() => setTrayOpen((v) => !v)}
            className="shrink-0 rounded-lg bg-[#10243f] px-2.5 py-1 text-[11px] font-bold text-sky-300 hover:text-white whitespace-nowrap"
          >
            {trayOpen ? 'إخفاء ▾' : `الأدوات (${INSTRUMENT_CATALOG.length}) ▴`}
          </button>

          {trayOpen && categoryFilter !== 'wires' && (
            <div className="relative flex shrink-0 items-center">
              <Search className="pointer-events-none absolute right-2 h-3 w-3 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث..."
                className="w-24 rounded-lg border border-sky-500/25 bg-[#071120] py-1 pr-6 pl-5 text-[11px] text-white placeholder-slate-400 outline-none focus:border-sky-400 sm:w-36"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute left-1.5 rounded p-0.5 text-slate-400 hover:text-white"
                  title="مسح البحث"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          )}

          {trayOpen &&
            CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold transition whitespace-nowrap ${
                  categoryFilter === tab.id
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-[#0c1b30] text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
        </div>

        {trayOpen && (
          <div className="flex min-h-[60px] shrink-0 gap-2 overflow-x-auto px-2.5 pb-2.5 pt-0.5">
            {categoryFilter === 'wires' ? (
              <div className="flex flex-wrap items-center gap-2 py-1">
                {WIRE_COLORS.map((wc, idx) => {
                  const active = wireMode && selectedWireOptIdx === idx;
                  return (
                    <button
                      key={wc.id}
                      type="button"
                      onClick={() => {
                        setSelectedWireOptIdx(idx);
                        setWireMode(true);
                        setWireStartId(null);
                        setArmedKind(null);
                      }}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition whitespace-nowrap ${
                        active
                          ? 'border-amber-400 bg-amber-500/20 text-white'
                          : 'border-sky-500/20 bg-[#0c1b30] text-slate-200 hover:border-sky-400/50'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full ring-2 ring-white/25"
                        style={{ backgroundColor: wc.hex }}
                      />
                      {wc.label}
                    </button>
                  );
                })}
                {customWires.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCustomWires([])}
                    className="rounded-xl border border-red-400/40 bg-red-500/15 px-3 py-2 text-xs font-bold text-red-200 hover:bg-red-500/25 whitespace-nowrap"
                  >
                    حذف جميع الأسلاك ({customWires.length})
                  </button>
                )}
              </div>
            ) : filteredCatalog.length === 0 ? (
              <p className="py-2 text-xs text-slate-400">لا توجد أداة مطابقة للبحث.</p>
            ) : (
              filteredCatalog.map((tool) => {
                const isArmed = armedKind === tool.kind;
                return (
                  <button
                    key={tool.kind}
                    type="button"
                    onClick={() => {
                      setWireMode(false);
                      setWireStartId(null);
                      setArmedKind(isArmed ? null : tool.kind);
                    }}
                    className={`flex shrink-0 flex-col items-start gap-0.5 rounded-xl border px-3 py-1.5 text-right transition ${
                      isArmed
                        ? 'border-sky-400 bg-sky-500/25 text-white ring-1 ring-sky-400'
                        : 'border-sky-500/20 bg-[#0c1b30] text-slate-200 hover:border-sky-400/45 hover:bg-[#10243f]'
                    } ${isSmartBoard ? 'min-w-[130px] py-2.5' : 'min-w-[104px]'}`}
                  >
                    <div className="flex w-full items-center justify-between gap-1.5">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: tool.accent }}
                      />
                      <Plus className="h-3 w-3 text-sky-400" />
                    </div>
                    <span className="text-[11px] font-extrabold leading-tight whitespace-nowrap">
                      {tool.shortLabel}
                    </span>
                    <span className="text-[9px] text-slate-400 whitespace-nowrap">
                      {tool.categoryLabel}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
};
