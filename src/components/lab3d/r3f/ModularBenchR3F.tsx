import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import {
  BENCH_SLOTS,
  BenchPresetId,
  BenchSlot,
  CustomWire,
  INSTRUMENT_CATALOG,
  INSTRUMENT_MAP,
  InstrumentCategory,
  InstrumentKind,
  PlacedInstrument,
  PresetWire,
  WIRE_COLORS,
  getPresetWires,
} from './workbenchCatalog';
import { LabLightingR3F } from './LabLightingR3F';
import { LabWorkbenchMeshR3F } from './LabWorkbenchMeshR3F';
import { InstrumentModelR3F } from './InstrumentModelsR3F';
import { Cable, Grid3X3, Plus, RotateCw, Sparkles, Trash2 } from 'lucide-react';

interface JumperWireProps {
  fromSlot: number;
  toSlot: number;
  color: string;
  height?: number;
  animated?: boolean;
  running: boolean;
  onRemove?: () => void;
}

const JumperWireMesh: React.FC<JumperWireProps> = ({
  fromSlot,
  toSlot,
  color,
  height = 0.78,
  animated = true,
  running,
  onRemove,
}) => {
  const particleRef = useRef<THREE.Mesh>(null);
  const progressRef = useRef(Math.random());
  const tmpPt = useMemo(() => new THREE.Vector3(), []);

  const { geometry, curve } = useMemo(() => {
    const a = BENCH_SLOTS[fromSlot];
    const b = BENCH_SLOTS[toSlot];
    const midX = (a.x + b.x) / 2;
    const midZ = (a.z + b.z) / 2;
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(a.x, 0.28, a.z + 0.35),
      new THREE.Vector3(midX, height, midZ + 0.22),
      new THREE.Vector3(b.x, 0.28, b.z + 0.35),
    ]);
    return {
      curve: c,
      geometry: new THREE.TubeGeometry(c, 36, 0.044, 10, false),
    };
  }, [fromSlot, toSlot, height]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame((_, delta) => {
    if (!particleRef.current || !animated || !running) return;
    progressRef.current = (progressRef.current + Math.min(0.05, delta) * 0.42) % 1;
    curve.getPointAt(progressRef.current, tmpPt);
    particleRef.current.position.copy(tmpPt);
  });

  return (
    <group>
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
          emissiveIntensity={0.2}
          roughness={0.38}
          metalness={0.08}
        />
      </mesh>
      {animated && running && (
        <mesh ref={particleRef}>
          <sphereGeometry args={[0.068, 10, 10]} />
          <meshStandardMaterial color="#fde047" emissive="#fde047" emissiveIntensity={1.1} />
        </mesh>
      )}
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
  const targetPosRef = useRef(new THREE.Vector3(0, 5.4, 9.2));
  const targetLookRef = useRef(new THREE.Vector3(0, 0.35, 0));

  useEffect(() => {
    if (!resetSignal) return;
    targetPosRef.current.set(0, 5.4, 9.2);
    targetLookRef.current.set(0, 0.35, 0);
    transitionActiveRef.current = true;
  }, [resetSignal]);

  useEffect(() => {
    if (!zoomSignal.seq || !controlsRef.current) return;
    const ctrl = controlsRef.current;
    const dir = new THREE.Vector3().subVectors(camera.position, ctrl.target);
    const nextLen = THREE.MathUtils.clamp(dir.length() + zoomSignal.delta, 4.0, 17);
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
      minDistance={4.0}
      maxDistance={17}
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
  preset: BenchPresetId;
  onChangePreset: (preset: BenchPresetId) => void;
  running: boolean;
  cameraResetSignal: number;
  zoomSignal: { delta: number; seq: number };
  isSmartBoard?: boolean;
}

const CATEGORY_TABS: { id: 'all' | 'wires' | InstrumentCategory; label: string }[] = [
  { id: 'all', label: 'الكل (22)' },
  { id: 'wires', label: 'أسلاك التوصيل' },
  { id: 'power', label: 'الطاقة' },
  { id: 'meters', label: 'القياس' },
  { id: 'circuit', label: 'الدارة' },
  { id: 'electrostatics', label: 'ساكنة' },
  { id: 'magnetism', label: 'مغناطيسية' },
  { id: 'energy', label: 'متجددة' },
];

export const ModularBenchR3F: React.FC<ModularBenchR3FProps> = ({
  items,
  onChangeItems,
  preset,
  onChangePreset,
  running,
  cameraResetSignal,
  zoomSignal,
  isSmartBoard = false,
}) => {
  const [armedKind, setArmedKind] = useState<InstrumentKind | null>(null);
  const [wireMode, setWireMode] = useState(false);
  const [wireColor, setWireColor] = useState<string>(WIRE_COLORS[0].hex);
  const [wireStartId, setWireStartId] = useState<string | null>(null);
  const [customWires, setCustomWires] = useState<CustomWire[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showGrid, setShowGrid] = useState(true);
  const [trayOpen, setTrayOpen] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'wires' | InstrumentCategory>('all');
  const [webglFailed, setWebglFailed] = useState(false);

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
  const presetWires: PresetWire[] = useMemo(() => getPresetWires(preset, items), [preset, items]);

  const itemById = useMemo(() => {
    const map = new Map<string, PlacedInstrument>();
    items.forEach((it) => map.set(it.id, it));
    return map;
  }, [items]);

  const filteredCatalog = useMemo(() => {
    if (categoryFilter === 'all') return INSTRUMENT_CATALOG;
    if (categoryFilter === 'wires') return [];
    return INSTRUMENT_CATALOG.filter((i) => i.category === categoryFilter);
  }, [categoryFilter]);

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
      const nextWire: CustomWire = {
        id: `wire-${Date.now()}-${Math.floor(Math.random() * 999)}`,
        fromId: wireStartId,
        toId: inst.id,
        color: wireColor,
        animated: true,
      };
      setCustomWires((prev) => [...prev, nextWire]);
      setWireStartId(null);
      return;
    }
    setSelectedId(inst.id);
  };

  const removeSelected = () => {
    if (!selectedItem) return;
    onChangeItems(items.filter((it) => it.id !== selectedItem.id));
    setCustomWires((prev) => prev.filter((w) => w.fromId !== selectedItem.id && w.toId !== selectedItem.id));
    setSelectedId(null);
  };

  const toggleWireMode = (colorHex?: string) => {
    if (colorHex) {
      setWireColor(colorHex);
      setWireMode(true);
      setArmedKind(null);
      setSelectedId(null);
      return;
    }
    setWireMode((v) => !v);
    setWireStartId(null);
    setArmedKind(null);
    setSelectedId(null);
  };

  if (webglFailed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#091629] p-6 text-center text-slate-300">
        <div>
          <p className="text-lg font-bold text-sky-400">تعذّر تشغيل مشهد React Three Fiber</p>
          <p className="mt-2 text-sm text-slate-400">يمكنك استخدام تبويب «المخطط» في الأعلى أو تحديث المتصفح.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-full w-full flex-col bg-[#071120]">
      {/* Top-right compact preset & wire controls */}
      <div className="pointer-events-auto absolute top-3 right-3 z-10 flex flex-wrap items-center gap-1.5 rounded-xl border border-sky-500/25 bg-[#071120]/95 p-1">
        {(
          [
            ['rc_reference', 'دارة RC'],
            ['ohms_bench', 'دارة أوم'],
            ['magnet_electro', 'مغناطيس وكشاف'],
            ['empty', 'تفريغ الطاولة'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => {
              onChangePreset(id);
              setCustomWires([]);
              setSelectedId(null);
              setArmedKind(null);
              setWireStartId(null);
            }}
            className={`rounded-lg px-2.5 py-1 text-xs font-bold transition whitespace-nowrap ${
              preset === id ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:bg-sky-500/15 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
        <button
          onClick={() => toggleWireMode()}
          className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition whitespace-nowrap ${
            wireMode ? 'bg-orange-500 text-slate-950' : 'text-orange-300 hover:bg-orange-500/15'
          }`}
          title="توصيل سلك بين أداتين"
        >
          <Cable className="h-3.5 w-3.5" />
          توصيل سلك
        </button>
        <button
          onClick={() => setShowGrid((g) => !g)}
          title="إظهار / إخفاء شبكة المواضع"
          className={`rounded-lg p-1.5 transition ${
            showGrid ? 'bg-sky-500/20 text-sky-300' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Grid3X3 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Placement / Wire Mode cue banner */}
      {(armedKind || wireMode) && (
        <div className="pointer-events-none absolute top-14 left-1/2 z-10 -translate-x-1/2 rounded-xl border border-sky-400 bg-[#0b2545]/95 px-4 py-1.5 text-xs font-bold text-sky-200 shadow-lg whitespace-nowrap">
          {wireMode
            ? wireStartId
              ? 'الآن انقر على الأداة الثانية لإكمال توصيل السلك'
              : 'وضع الأسلاك: انقر على الأداة الأولى لبدء السلك'
            : `انقر على أي مربع متاح فوق الطاولة لإسقاط «${INSTRUMENT_MAP[armedKind!].shortLabel}»`}
        </div>
      )}

      {/* Selected Instrument inspector */}
      {selectedItem && !armedKind && !wireMode && (
        <div className="pointer-events-auto absolute top-14 right-3 z-10 flex w-64 flex-col gap-2 rounded-xl border border-sky-400/50 bg-[#09182e]/95 p-3 shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-xs font-bold text-sky-300">
              {INSTRUMENT_MAP[selectedItem.kind].shortLabel} · موضع {BENCH_SLOTS[selectedItem.slotIndex]?.label}
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() =>
                  onChangeItems(
                    items.map((it) =>
                      it.id === selectedItem.id ? { ...it, rotationY: it.rotationY + Math.PI / 4 } : it
                    )
                  )
                }
                className="rounded-lg bg-[#122a4b] p-1.5 text-sky-200 hover:bg-sky-500 hover:text-slate-950"
                title="تدوير 45°"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={removeSelected}
                className="rounded-lg bg-red-500/15 p-1.5 text-red-300 hover:bg-red-500 hover:text-white"
                title="إزالة الأداة"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <label className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>القيمة</span>
              <span className="font-mono-num font-bold text-amber-300">
                {selectedItem.value} {INSTRUMENT_MAP[selectedItem.kind].unitLabel}
              </span>
            </div>
            <input
              type="range"
              min={INSTRUMENT_MAP[selectedItem.kind].minValue}
              max={INSTRUMENT_MAP[selectedItem.kind].maxValue}
              step={INSTRUMENT_MAP[selectedItem.kind].stepValue}
              value={selectedItem.value}
              onChange={(e) =>
                onChangeItems(
                  items.map((it) => (it.id === selectedItem.id ? { ...it, value: Number(e.target.value) } : it))
                )
              }
              className="lab-slider w-full"
            />
          </label>
        </div>
      )}

      {/* 3D Canvas */}
      <div className={`h-full w-full flex-1 ${isSmartBoard ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'}`}>
        <Canvas
          shadows={!isSoftwareGl}
          dpr={isSoftwareGl ? 1 : [1, 2]}
          gl={{
            antialias: !isSoftwareGl,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.12,
            powerPreference: 'high-performance',
          }}
          camera={{ position: [0, 5.4, 9.2], fov: 42, near: 0.1, far: 120 }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener('webglcontextlost', (e) => {
              e.preventDefault();
              setWebglFailed(true);
            });
          }}
        >
          <LabLightingR3F isSoftwareGl={isSoftwareGl} />
          <CameraRig resetSignal={cameraResetSignal} zoomSignal={zoomSignal} isSoftwareGl={isSoftwareGl} />

          <LabWorkbenchMeshR3F
            showDropSlots={showGrid}
            armedToPlace={armedKind !== null}
            occupiedSlots={occupiedSlots}
            onSelectSlot={handleDropIntoSlot}
            onClearSelection={() => {
              setSelectedId(null);
              setWireStartId(null);
            }}
          />

          {items.map((item) => {
            const slot = BENCH_SLOTS[item.slotIndex];
            if (!slot) return null;
            return (
              <group key={item.id} position={[slot.x, 0, slot.z]} rotation={[0, item.rotationY, 0]}>
                <InstrumentModelR3F
                  kind={item.kind}
                  value={item.value}
                  selected={selectedId === item.id}
                  wireHighlight={wireMode && wireStartId === item.id}
                  running={running}
                  onClick={() => handleInstrumentClick(item)}
                />
              </group>
            );
          })}

          {presetWires.map((w, idx) => (
            <JumperWireMesh
              key={`pw-${preset}-${idx}`}
              fromSlot={w.fromSlot}
              toSlot={w.toSlot}
              color={w.color}
              height={w.height}
              animated={w.animated}
              running={running}
            />
          ))}

          {customWires.map((cw) => {
            const a = itemById.get(cw.fromId);
            const b = itemById.get(cw.toId);
            if (!a || !b) return null;
            return (
              <JumperWireMesh
                key={cw.id}
                fromSlot={a.slotIndex}
                toSlot={b.slotIndex}
                color={cw.color}
                height={0.88}
                animated={cw.animated}
                running={running}
                onRemove={() => setCustomWires((prev) => prev.filter((x) => x.id !== cw.id))}
              />
            );
          })}
        </Canvas>
      </div>

      {/* Collapsible Bottom Modular Instrument & Wire Library */}
      <div className="pointer-events-auto border-t border-sky-500/20 bg-[#081526]/95">
        <button
          onClick={() => setTrayOpen((v) => !v)}
          className="flex w-full items-center justify-between px-3 py-1.5 text-xs font-bold text-sky-300 hover:bg-[#0e223d]"
        >
          <span className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            مكتبة الأدوات والأسلاك ({items.length}/{BENCH_SLOTS.length} أداة · {customWires.length} سلك مضاف)
          </span>
          <span className="text-[11px] text-slate-400">{trayOpen ? 'إخفاء المكتبة ▾' : 'إظهار المكتبة ▴'}</span>
        </button>

        {trayOpen && (
          <div className="space-y-2 px-3 pb-2.5 pt-1">
            {/* Category Filter Strip */}
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              {CATEGORY_TABS.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold whitespace-nowrap transition ${
                    categoryFilter === cat.id
                      ? 'bg-sky-500/25 text-sky-200 border border-sky-400/50'
                      : 'bg-[#0c1b30] text-slate-400 hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Wire Tools Row */}
            {(categoryFilter === 'all' || categoryFilter === 'wires') && (
              <div className="flex gap-2 overflow-x-auto">
                {WIRE_COLORS.map((wc) => {
                  const active = wireMode && wireColor === wc.hex;
                  return (
                    <button
                      key={wc.id}
                      onClick={() => toggleWireMode(wc.hex)}
                      className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                        active
                          ? 'border-white bg-[#132c4f] text-white'
                          : 'border-sky-500/20 bg-[#0d1f38] text-slate-200 hover:border-sky-400/60'
                      }`}
                    >
                      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: wc.hex }} />
                      <Cable className="h-3.5 w-3.5" />
                      <span>سلك {wc.label}</span>
                    </button>
                  );
                })}
                {customWires.length > 0 && (
                  <button
                    onClick={() => setCustomWires([])}
                    className="flex shrink-0 items-center gap-1 rounded-xl border border-red-500/35 bg-red-500/15 px-3 py-1.5 text-xs font-bold text-red-200 hover:bg-red-500/25 whitespace-nowrap"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    مسح الأسلاك المضافة
                  </button>
                )}
              </div>
            )}

            {/* Physical Instruments Row */}
            {categoryFilter !== 'wires' && (
              <div className="flex gap-2 overflow-x-auto">
                {filteredCatalog.map((inst) => {
                  const isArmed = armedKind === inst.kind;
                  return (
                    <button
                      key={inst.kind}
                      onClick={() => {
                        setWireMode(false);
                        setWireStartId(null);
                        setArmedKind(isArmed ? null : inst.kind);
                        setSelectedId(null);
                      }}
                      className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition whitespace-nowrap ${
                        isArmed
                          ? 'border-sky-400 bg-sky-500 text-slate-950'
                          : 'border-sky-500/20 bg-[#0d1f38] text-slate-200 hover:border-sky-400/60 hover:bg-[#132c4f]'
                      } ${isSmartBoard ? 'py-2.5 px-4 text-sm' : ''}`}
                      title={inst.description}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{inst.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
