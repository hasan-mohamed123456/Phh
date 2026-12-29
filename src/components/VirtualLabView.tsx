import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Box,
  CheckCircle2,
  Hand,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Square,
  Volume2,
  ZoomIn,
  ZoomOut,
  Activity,
  BookOpen,
  LayoutGrid,
} from 'lucide-react';
import { EXPERIMENTS_LIST, ExperimentCardData, SimulationMode } from '../data/experiments';
import { GRADE6_ACTIVITIES } from '../data/grade6Curriculum';
import { calculateRcState, calculateTroposphereConditions } from '../engine/physicsEngine';
import { useVoiceNarration } from '../hooks/useVoiceNarration';
import { CurriculumGrade } from '../services/storage';
import { LabSimState, LabWorkbench3D } from './lab3d/LabWorkbench3D';
import { SchematicView } from './lab3d/SchematicView';
import { ModularBenchR3F } from './lab3d/r3f/ModularBenchR3F';
import { PlacedInstrument } from './lab3d/r3f/workbenchCatalog';

export type DeviceMode = 'desktop' | 'smartboard' | 'mobile';

interface VirtualLabViewProps {
  activeExperimentId: string;
  onSelectExperiment: (id: string) => void;
  deviceMode: DeviceMode;
  grade: CurriculumGrade;
  completedIds: string[];
  onMarkComplete: (id: string) => void;
  onOpenExperimentCard: (exp: ExperimentCardData) => void;
  onAskTutor: (prompt: string, title: string, details: string) => void;
  onContextChange?: (title: string, details: string) => void;
  launchSeq?: number;
}

const INITIAL_SIM_STATE: LabSimState = {
  rcVoltage: 10,
  rcResistanceKOhm: 10,
  rcCapacitanceUf: 47,
  rcSwitch: 'off',
  rcVc: 1.02,
  rcCurrentMa: 0,
  rcTime: 1.07,

  chargeMethod: 'induction',
  chargeProgress: 0.45,
  grounded: false,
  rodPolarity: 'negative',
  electroscopeBaseCharge: 'neutral',
  q1Uc: 4,
  q2Uc: -6,
  distanceCm: 10,
  showFieldLines: true,

  magnetStrength: 1.0,
  showIronFilings: true,
  barrierType: 'none',

  circuitMode: 'series',
  circuitVoltage: 12,
  r1Ohm: 4,
  r2Ohm: 8,
  switchClosed: true,
  wrongAmmeterParallel: false,

  cellType: 'lemon',
  acidConcentration: 0.85,

  mainsAppliances: { heater: true, iron: false, washer: false, lamp: true, fan: true },
  fuseLimitA: 10,
  fuseBlown: false,

  emCurrentA: 2.5,
  emTurns: 120,
  emReversed: false,
  genType: 'ac',
  genSpeedRpm: 120,
  trSourceType: 'ac',
  trN1: 500,
  trN2: 1000,
  trV1: 220,
  trEfficiency: 95,

  energySource: 'solar',
  sunIntensity: 80,
  windSpeedMs: 7.5,
  waterHeadM: 55,
  altitudeKm: 25,
  waveType: 'sky',
  isRunning: true,

  eddyPlateType: 'solid',
  acFreqHz: 50,
  inductorCoreIn: true,
  opticsSlitMm: 0.4,
  opticsAngleDeg: 30,
  opticsWavelengthNm: 632,
  stoppingVoltage: 0.5,
  diodeBias: 'forward',
  transistorIbUa: 40,
  laserPumpPct: 85,
  radiationShield: 'none',
};

const ACTIVITY_PRESETS: Record<string, Partial<LabSimState>> = {
  // Grade 3 - Chapters 1 to 5
  ch1_charges_attraction_repulsion: { chargeMethod: 'friction', rodPolarity: 'negative' },
  electrostatics_charging: { chargeMethod: 'induction', rodPolarity: 'negative' },
  electroscope_lab: { chargeMethod: 'contact', rodPolarity: 'negative', electroscopeBaseCharge: 'neutral' },
  ch1_electroscope_induction: { chargeMethod: 'induction', rodPolarity: 'positive', electroscopeBaseCharge: 'neutral', grounded: false },
  ch2_magnetic_poles_force: { barrierType: 'none', showIronFilings: false },
  magnetism_field: { barrierType: 'none', showIronFilings: true },
  ch2_field_through_body: { barrierType: 'hand', showIronFilings: false, magnetStrength: 1.2 },
  ch2_field_through_materials: { barrierType: 'cardboard', showIronFilings: true },
  ch3_ammeter_current: { circuitMode: 'single', circuitVoltage: 6, r1Ohm: 4 },
  ch3_voltmeter_potential: { circuitMode: 'single', circuitVoltage: 6, r1Ohm: 6 },
  circuit_ohms_law: { circuitMode: 'single', circuitVoltage: 12, r1Ohm: 6 },
  ch3_resistance_length: { circuitMode: 'single', circuitVoltage: 9, r1Ohm: 10 },
  ch3_resistance_area: { circuitMode: 'parallel', circuitVoltage: 9, r1Ohm: 8, r2Ohm: 8 },
  ch3_series_bulbs: { circuitMode: 'series', circuitVoltage: 12, r1Ohm: 6, r2Ohm: 6 },
  ch3_parallel_bulbs: { circuitMode: 'parallel', circuitVoltage: 12, r1Ohm: 6, r2Ohm: 6 },
  battery_lemon_cell: { cellType: 'lemon', acidConcentration: 0.85 },
  ch4_simple_galvanic_cell: { cellType: 'voltaic', acidConcentration: 0.9 },
  power_safety_lab: { circuitVoltage: 6, mainsAppliances: { heater: false, iron: false, washer: false, lamp: true, fan: false } },
  ch5_home_appliances_power: { mainsAppliances: { heater: true, iron: true, washer: true, lamp: true, fan: true }, fuseLimitA: 10 },

  // Grade 3 - Chapters 6 to 9
  electromagnetism_oersted: { emCurrentA: 3.5, emTurns: 80, emReversed: false },
  ch6_straight_wire_field: { emCurrentA: 4.0, emTurns: 40, emReversed: false },
  ch6_circular_loop_field: { emCurrentA: 4.5, emTurns: 120, emReversed: false },
  ch6_induced_current_wire: { genType: 'ac', genSpeedRpm: 120, isRunning: true },
  electromagnetic_induction: { genType: 'ac', genSpeedRpm: 180, isRunning: true },
  transformer_lab: { trSourceType: 'ac', trV1: 220, trN1: 500, trN2: 1000, isRunning: true },
  energy_sources_lab: { energySource: 'solar', sunIntensity: 85, windSpeedMs: 7.5, waterHeadM: 60, isRunning: true },
  atmosphere_waves_lab: { altitudeKm: 25, waveType: 'sky' },

  // Grade 6 - Chapters 1 to 9
  g6_cap_dielectric: { rcVoltage: 12, rcResistanceKOhm: 2, rcCapacitanceUf: 470, rcSwitch: 'charge' },
  g6_cap_area: { rcVoltage: 12, rcResistanceKOhm: 2, rcCapacitanceUf: 680, rcSwitch: 'charge' },
  g6_cap_distance: { rcVoltage: 12, rcResistanceKOhm: 2, rcCapacitanceUf: 1000, rcSwitch: 'charge' },
  g6_rc_charge: { rcVoltage: 12, rcResistanceKOhm: 4, rcCapacitanceUf: 470, rcSwitch: 'charge', rcVc: 0 },
  g6_rc_discharge: { rcVoltage: 12, rcResistanceKOhm: 4, rcCapacitanceUf: 470, rcSwitch: 'discharge', rcVc: 12 },
  g6_faraday_induction: { genType: 'ac', genSpeedRpm: 160, isRunning: true },
  g6_eddy_currents: { eddyPlateType: 'solid', magnetStrength: 1.4, isRunning: true },
  g6_self_induction: { switchClosed: true, isRunning: true },
  g6_ac_xl_freq: { acFreqHz: 50, inductorCoreIn: false, isRunning: true },
  g6_ac_xl_inductance: { acFreqHz: 50, inductorCoreIn: true, isRunning: true },
  g6_ac_xc_freq: { rcVoltage: 12, rcResistanceKOhm: 2, rcCapacitanceUf: 330, rcSwitch: 'charge' },
  g6_ac_xc_cap: { rcVoltage: 12, rcResistanceKOhm: 2, rcCapacitanceUf: 680, rcSwitch: 'charge' },
  g6_hertz_waves: { opticsAngleDeg: 0, isRunning: true },
  g6_wave_interference: { opticsWavelengthNm: 580, opticsSlitMm: 0.5, isRunning: true },
  g6_young_slits: { opticsWavelengthNm: 632, opticsSlitMm: 0.4, isRunning: true },
  g6_diffraction: { opticsWavelengthNm: 532, opticsSlitMm: 0.3, isRunning: true },
  g6_wave_polarization: { opticsAngleDeg: 0, opticsWavelengthNm: 589, isRunning: true },
  g6_polarization: { opticsAngleDeg: 30, opticsWavelengthNm: 589, isRunning: true },
  g6_polarizer_intensity: { opticsAngleDeg: 45, opticsWavelengthNm: 589, isRunning: true },
  g6_brewster: { opticsAngleDeg: 56, opticsWavelengthNm: 589, isRunning: true },
  g6_photoelectric: { opticsWavelengthNm: 360, stoppingVoltage: 0.5, sunIntensity: 90, isRunning: true },
  g6_heisenberg: { opticsWavelengthNm: 480, opticsSlitMm: 0.4, isRunning: true },
  g6_pn_diode: { diodeBias: 'forward', isRunning: true },
  g6_transistor: { transistorIbUa: 40, isRunning: true },
  g6_atomic_spectra: { laserPumpPct: 80, isRunning: true },
  g6_laser_principle: { laserPumpPct: 85, isRunning: true },
  g6_nuclear_decay: { radiationShield: 'none', isRunning: true },
};

function getActivityPreset(expId: string): LabSimState {
  const override = ACTIVITY_PRESETS[expId];
  return override ? { ...INITIAL_SIM_STATE, ...override } : INITIAL_SIM_STATE;
}

export const VirtualLabView: React.FC<VirtualLabViewProps> = ({
  activeExperimentId,
  onSelectExperiment,
  deviceMode,
  grade,
  completedIds,
  onMarkComplete,
  onOpenExperimentCard,
  onAskTutor,
  onContextChange,
  launchSeq = 0,
}) => {
  const voice = useVoiceNarration();

  const sourceExperiments = useMemo(
    () => (grade === 'grade6' ? GRADE6_ACTIVITIES : EXPERIMENTS_LIST),
    [grade]
  );

  const activeExp = useMemo(
    () => sourceExperiments.find((e) => e.id === activeExperimentId) || sourceExperiments[0],
    [sourceExperiments, activeExperimentId]
  );

  useEffect(() => {
    if (!sourceExperiments.some((e) => e.id === activeExperimentId)) {
      onSelectExperiment(sourceExperiments[0].id);
    }
  }, [grade, sourceExperiments, activeExperimentId, onSelectExperiment]);

  const [viewTab, setViewTab] = useState<'r3f' | '3d' | 'schematic'>('r3f');
  const [placedItems, setPlacedItems] = useState<PlacedInstrument[]>([]);
  const [simState, setSimState] = useState<LabSimState>(INITIAL_SIM_STATE);
  const [rcHistory, setRcHistory] = useState<{ t: number; v: number }[]>([{ t: 0, v: 0 }]);
  const [dragEnabled, setDragEnabled] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [showStepsDrawer, setShowStepsDrawer] = useState(false);
  const [cameraResetSignal, setCameraResetSignal] = useState(0);
  const [zoomSignal, setZoomSignal] = useState({ delta: 0, seq: 0 });
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const vStartRef = useRef<number>(0);
  const tModeRef = useRef<number>(0);

  // When an experiment is launched from ExperimentsView, jump directly to its 3D simulation
  useEffect(() => {
    if (launchSeq > 0) {
      setViewTab('3d');
    }
  }, [launchSeq]);

  const isSmart = deviceMode === 'smartboard';
  const isMobile = deviceMode === 'mobile';

  const activeExpIdRef = useRef<string>(activeExperimentId);

  // Strictly reset simulation state whenever switching experiments so data never leaks or mixes
  useEffect(() => {
    activeExpIdRef.current = activeExperimentId;
    vStartRef.current = 0;
    tModeRef.current = 0;
    setRcHistory([{ t: 0, v: 0 }]);
    setDragEnabled(false);
    setSimState(getActivityPreset(activeExperimentId));
  }, [activeExperimentId]);

  const [selectedLabChapter, setSelectedLabChapter] = useState<number>(() => activeExp.chapterId);

  useEffect(() => {
    setSelectedLabChapter(activeExp.chapterId);
  }, [activeExp.chapterId]);

  const chapterExperiments = useMemo(
    () => sourceExperiments.filter((e) => e.chapterId === selectedLabChapter),
    [sourceExperiments, selectedLabChapter]
  );

  // Sync fuse trip when mains current exceeds limit
  useEffect(() => {
    if (activeExp.simMode !== 'power_safety_lab') return;
    const totalW =
      (simState.mainsAppliances.heater ? 1600 : 0) +
      (simState.mainsAppliances.iron ? 1000 : 0) +
      (simState.mainsAppliances.washer ? 500 : 0) +
      (simState.mainsAppliances.lamp ? 100 : 0) +
      (simState.mainsAppliances.fan ? 200 : 0);
    const totalI = totalW / 220;
    if (totalI > simState.fuseLimitA && !simState.fuseBlown) {
      setSimState((prev) => ({ ...prev, fuseBlown: true }));
    }
  }, [activeExp.simMode, simState.mainsAppliances, simState.fuseLimitA, simState.fuseBlown]);

  // Real-time RC Capacitor transient physics loop
  useEffect(() => {
    if (activeExp.simMode !== 'circuit_rc_visual') return;
    if (!simState.isRunning || simState.rcSwitch === 'off') return;

    const timer = window.setInterval(() => {
      tModeRef.current += 0.08;
      setSimState((prev) => {
        const res = calculateRcState(
          prev.rcVoltage,
          prev.rcResistanceKOhm * 1000,
          prev.rcCapacitanceUf * 1e-6,
          tModeRef.current,
          prev.rcSwitch,
          vStartRef.current
        );
        const nextT = Number((prev.rcTime + 0.08).toFixed(2));
        setRcHistory((h) => [...h.slice(-60), { t: nextT, v: Number(res.vc.toFixed(2)) }]);
        return {
          ...prev,
          rcVc: res.vc,
          rcCurrentMa: res.currentA * 1000,
          rcTime: nextT,
        };
      });
    }, 80);

    return () => window.clearInterval(timer);
  }, [activeExp.simMode, simState.isRunning, simState.rcSwitch]);

  const setRcMode = (mode: 'charge' | 'off' | 'discharge') => {
    vStartRef.current = simState.rcVc;
    tModeRef.current = 0;
    setSimState((prev) => ({
      ...prev,
      rcSwitch: mode,
      rcCurrentMa: mode === 'off' ? 0 : prev.rcCurrentMa,
      isRunning: mode !== 'off',
    }));
  };

  const resetExperiment = () => {
    vStartRef.current = 0;
    tModeRef.current = 0;
    setRcHistory([{ t: 0, v: 0 }]);
    setSimState({
      ...getActivityPreset(activeExpIdRef.current),
      rcVc: 0,
      rcTime: 0,
      rcSwitch: 'off',
    });
    setCameraResetSignal((n) => n + 1);
  };

  // Keyboard shortcuts for Desktop Mode
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setSimState((prev) => ({ ...prev, isRunning: !prev.isRunning }));
      } else if (e.key.toLowerCase() === 'r') {
        vStartRef.current = 0;
        tModeRef.current = 0;
        setRcHistory([{ t: 0, v: 0 }]);
        setSimState({
          ...getActivityPreset(activeExpIdRef.current),
          rcVc: 0,
          rcTime: 0,
          rcSwitch: 'off',
        });
        setCameraResetSignal((n) => n + 1);
      } else if (e.key.toLowerCase() === 'f') {
        setFullscreen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Compute primary live telemetry for the reference-inspired left panel
  const telemetry = useMemo(() => {
    const m: SimulationMode = activeExp.simMode;
    if (m === 'circuit_rc_visual') {
      const statusText = simState.rcSwitch === 'charge' ? 'شحن جارٍ' : simState.rcSwitch === 'discharge' ? 'تفريغ جارٍ' : 'مفصول · متوقف';
      return {
        status: statusText,
        mainLabel: 'جهد المتسعة',
        mainValue: `${simState.rcVc.toFixed(2)} V`,
        sub1Label: 'الزمن',
        sub1Value: `${simState.rcTime.toFixed(2)} s`,
        sub2Label: 'التيار',
        sub2Value: `${simState.rcCurrentMa.toFixed(1)} mA`,
      };
    }
    if (m === 'coulomb_lab') {
      const F = (9e9 * Math.abs(simState.q1Uc * 1e-6) * Math.abs(simState.q2Uc * 1e-6)) / Math.pow(simState.distanceCm / 100, 2);
      return {
        status: simState.q1Uc * simState.q2Uc >= 0 ? 'قوة تنافر' : 'قوة تجاذب',
        mainLabel: 'القوة الكهربائية (F)',
        mainValue: `${F.toFixed(2)} N`,
        sub1Label: 'البعد (r)',
        sub1Value: `${simState.distanceCm} cm`,
        sub2Label: 'الشحنتان',
        sub2Value: `${simState.q1Uc}/${simState.q2Uc} µC`,
      };
    }
    if (m === 'circuit_ohms_law') {
      const req =
        simState.circuitMode === 'series'
          ? simState.r1Ohm + simState.r2Ohm
          : simState.circuitMode === 'parallel'
            ? 1 / (1 / Math.max(0.1, simState.r1Ohm) + 1 / Math.max(0.1, simState.r2Ohm))
            : simState.circuitMode === 'short'
              ? 0.2
              : simState.r1Ohm;
      const cur = simState.switchClosed ? simState.circuitVoltage / Math.max(0.1, req) : 0;
      return {
        status: simState.wrongAmmeterParallel ? 'خطأ توصيل!' : simState.switchClosed ? 'دائرة مغلقة' : 'دائرة مفتوحة',
        mainLabel: 'التيار الكلي (I)',
        mainValue: `${cur.toFixed(2)} A`,
        sub1Label: 'المقاومة المكافئة',
        sub1Value: `${req.toFixed(2)} Ω`,
        sub2Label: 'الجهد (V)',
        sub2Value: `${simState.circuitVoltage} V`,
      };
    }
    if (m === 'battery_lemon_cell') {
      const emf = (simState.cellType === 'lemon' ? 0.92 : 1.1) * simState.acidConcentration;
      return {
        status: simState.cellType === 'lemon' ? 'بطارية الليمون' : 'الخلية البسيطة',
        mainLabel: 'القوة الدافعة (emf)',
        mainValue: `${emf.toFixed(2)} V`,
        sub1Label: 'القطب (+)',
        sub1Value: 'النحاس Cu',
        sub2Label: 'القطب (−)',
        sub2Value: 'الخارصين Zn',
      };
    }
    if (m === 'power_safety_lab') {
      const p =
        (simState.mainsAppliances.heater ? 1600 : 0) +
        (simState.mainsAppliances.iron ? 1000 : 0) +
        (simState.mainsAppliances.washer ? 500 : 0) +
        (simState.mainsAppliances.lamp ? 100 : 0) +
        (simState.mainsAppliances.fan ? 200 : 0);
      const cur = simState.fuseBlown ? 0 : p / 220;
      return {
        status: simState.fuseBlown ? 'انصهر الفاصم!' : 'حماية فعّالة',
        mainLabel: 'القدرة الكلية (P)',
        mainValue: `${p} W`,
        sub1Label: 'التيار الكلي',
        sub1Value: `${cur.toFixed(2)} A`,
        sub2Label: 'حد الفاصم',
        sub2Value: `${simState.fuseLimitA} A`,
      };
    }
    if (m === 'transformer_lab') {
      const ratio = simState.trN2 / Math.max(1, simState.trN1);
      const v2 = simState.trSourceType === 'ac' ? simState.trV1 * ratio : 0;
      return {
        status: simState.trSourceType === 'dc' ? 'لا تعمل بـ DC!' : ratio > 1 ? 'محولة رافعة' : ratio < 1 ? 'محولة خافضة' : 'متكافئة',
        mainLabel: 'الفولطية الخارجة (V₂)',
        mainValue: `${v2.toFixed(1)} V`,
        sub1Label: 'نسبة التحويل',
        sub1Value: ratio.toFixed(2),
        sub2Label: 'الكفاءة (η)',
        sub2Value: `${simState.trEfficiency}%`,
      };
    }
    if (m === 'atmosphere_waves_lab') {
      const info = calculateTroposphereConditions(simState.altitudeKm);
      return {
        status: info.layerName.split(' ')[0],
        mainLabel: 'الارتفاع (h)',
        mainValue: `${simState.altitudeKm} km`,
        sub1Label: 'الحرارة',
        sub1Value: `${info.tempC}°C`,
        sub2Label: 'الضغط',
        sub2Value: `${info.pressurePct}%`,
      };
    }
    if (m === 'energy_sources_lab') {
      const power =
        simState.energySource === 'solar'
          ? (simState.sunIntensity / 100) * 180
          : simState.energySource === 'wind'
            ? simState.windSpeedMs >= 5.4
              ? Math.pow(simState.windSpeedMs, 2.2) * 1.4
              : 4
            : simState.waterHeadM * 4.5;
      return {
        status: simState.energySource === 'wind' && simState.windSpeedMs < 5.4 ? 'سرعة أقل من 5.4' : 'توليد مستمر',
        mainLabel: 'القدرة الناتجة',
        mainValue: `${power.toFixed(0)} W`,
        sub1Label: 'النمط',
        sub1Value: simState.energySource === 'solar' ? 'شمسية' : simState.energySource === 'wind' ? 'رياح' : 'مائية',
        sub2Label: 'الحالة',
        sub2Value: 'متجددة',
      };
    }
    if (m === 'magnetism_field') {
      const barrierLabel =
        simState.barrierType === 'hand'
          ? 'يد الإنسان'
          : simState.barrierType === 'cardboard'
            ? 'كارتون'
            : simState.barrierType === 'water'
              ? 'ماء'
              : 'بدون حاجز';
      return {
        status: simState.barrierType === 'hand' ? 'ينفذ عبر اليد!' : simState.barrierType === 'none' ? 'مجال حر' : `ينفذ عبر ${barrierLabel}`,
        mainLabel: 'شدة المغناطيس',
        mainValue: `${simState.magnetStrength.toFixed(1)}×`,
        sub1Label: 'الحاجز',
        sub1Value: barrierLabel,
        sub2Label: 'المرجع',
        sub2Value: activeExp.pageBook ? `ص ${activeExp.pageBook}` : 'الفصل 2',
      };
    }
    if (m === 'electromagnetic_induction') {
      return {
        status: simState.genType === 'ac' ? 'مولّد AC (متناوب)' : 'مولّد DC (مستمر)',
        mainLabel: 'سرعة الدوران',
        mainValue: `${simState.genSpeedRpm} RPM`,
        sub1Label: 'المرجع',
        sub1Value: activeExp.pageBook ? `ص ${activeExp.pageBook}` : 'الفصل 6',
        sub2Label: 'الحالة',
        sub2Value: simState.isRunning ? 'يولّد' : 'متوقف',
      };
    }
    if (m === 'g6_eddy_currents') {
      return {
        status: simState.eddyPlateType === 'solid' ? 'كبح فوري (صماء)' : 'تأرجح حر (مشطية)',
        mainLabel: 'نوع الصفيحة',
        mainValue: simState.eddyPlateType === 'solid' ? 'صماء كاملة' : 'مقطّعة مشطية',
        sub1Label: 'قوة المغناطيس',
        sub1Value: `${simState.magnetStrength.toFixed(1)}×`,
        sub2Label: 'الحالة',
        sub2Value: simState.isRunning ? 'يتأرجح' : 'متوقف',
      };
    }
    if (m === 'g6_self_induction') {
      return {
        status: simState.switchClosed ? 'تيار مستقر (9V)' : 'تلاشٍ سريع (>80V)',
        mainLabel: 'حالة المفتاح',
        mainValue: simState.switchClosed ? 'مغلق (ON)' : 'مفتوح (OFF)',
        sub1Label: 'جهد البطارية',
        sub1Value: '9.0 V',
        sub2Label: 'مصباح النيون',
        sub2Value: simState.switchClosed ? 'منطفئ' : 'توهج لحظي',
      };
    }
    if (m === 'g6_ac_inductor_lab') {
      const indL = simState.inductorCoreIn ? 0.35 : 0.04;
      const xl = 2 * Math.PI * Math.max(10, simState.acFreqHz) * indL;
      const iMa = simState.isRunning ? (12 / Math.max(0.5, xl)) * 1000 : 0;
      return {
        status: simState.inductorCoreIn ? 'قلب حديدي داخل الملف' : 'قلب هوائي مجوّف',
        mainLabel: 'رادة الحث (X_L)',
        mainValue: `${xl.toFixed(1)} Ω`,
        sub1Label: 'تيار المحث',
        sub1Value: `${iMa.toFixed(1)} mA`,
        sub2Label: 'الحث الذاتي',
        sub2Value: `${indL.toFixed(2)} H`,
      };
    }
    if (m === 'g6_hertz_waves_lab') {
      const cos2 = Math.pow(Math.cos((simState.opticsAngleDeg * Math.PI) / 180), 2);
      const pct = simState.isRunning ? Math.round(cos2 * 100) : 0;
      return {
        status: pct > 15 ? 'استقبال بالرنين' : 'مستقطب متعامد (ضعيف)',
        mainLabel: 'اقتران الشرارة',
        mainValue: `${pct}%`,
        sub1Label: 'زاوية الحلقة',
        sub1Value: `${simState.opticsAngleDeg}°`,
        sub2Label: 'الحالة',
        sub2Value: simState.isRunning ? 'يبث' : 'متوقف',
      };
    }
    if (m === 'g6_optics_lab') {
      const isPolar =
        activeExp.id === 'g6_polarization' ||
        activeExp.id === 'g6_wave_polarization' ||
        activeExp.id === 'g6_polarizer_intensity';
      const isBrewster = activeExp.id === 'g6_brewster';
      if (isPolar || isBrewster) {
        const cos2 = Math.pow(Math.cos((simState.opticsAngleDeg * Math.PI) / 180), 2);
        return {
          status: isBrewster ? 'الاستقطاب بالانعكاس' : 'قانون مالوس',
          mainLabel: isBrewster ? 'زاوية السقوط (θ)' : 'الشدة النافذة',
          mainValue: isBrewster ? `${simState.opticsAngleDeg}°` : `${Math.round(cos2 * 100)}%`,
          sub1Label: 'الزاوية (θ)',
          sub1Value: `${simState.opticsAngleDeg}°`,
          sub2Label: 'الطول الموجي',
          sub2Value: `${simState.opticsWavelengthNm} nm`,
        };
      }
      return {
        status: activeExp.id === 'g6_diffraction' ? 'حيود الشق الضيق' : 'أهداب التداخل',
        mainLabel: 'الطول الموجي (λ)',
        mainValue: `${simState.opticsWavelengthNm} nm`,
        sub1Label: 'عرض الشق',
        sub1Value: `${simState.opticsSlitMm.toFixed(1)} mm`,
        sub2Label: 'الحالة',
        sub2Value: simState.isRunning ? 'يعمل' : 'متوقف',
      };
    }
    if (m === 'g6_modern_physics_lab') {
      if (activeExp.id === 'g6_heisenberg') {
        const dpRel = 1 / Math.max(0.15, simState.opticsSlitMm);
        return {
          status: 'مبدأ اللادقة لهايزنبرغ',
          mainLabel: 'عدم دقة الموضع Δx',
          mainValue: `${simState.opticsSlitMm.toFixed(2)} mm`,
          sub1Label: 'تشتت الزخم Δp',
          sub1Value: `${dpRel.toFixed(2)}×`,
          sub2Label: 'الطول الموجي',
          sub2Value: `${simState.opticsWavelengthNm} nm`,
        };
      }
      const ePh = 1240 / Math.max(180, simState.opticsWavelengthNm);
      const kMax = Math.max(0, ePh - 2.2);
      const iPh =
        simState.isRunning && ePh > 2.2 && simState.stoppingVoltage < kMax
          ? (kMax - simState.stoppingVoltage) * (simState.sunIntensity / 100) * 42
          : 0;
      return {
        status: ePh > 2.2 ? (simState.stoppingVoltage < kMax ? 'انبعاث إلكترونات' : 'توقف عند Vs') : 'تردد أقل من العتبة',
        mainLabel: 'التيار الكهروضوئي',
        mainValue: `${iPh.toFixed(1)} µA`,
        sub1Label: 'الطاقة الحركية',
        sub1Value: `${kMax.toFixed(2)} eV`,
        sub2Label: 'جهد الإيقاف',
        sub2Value: `${simState.stoppingVoltage.toFixed(1)} V`,
      };
    }
    if (m === 'g6_electronics_lab') {
      if (activeExp.id === 'g6_transistor') {
        const icMa = simState.isRunning ? (simState.transistorIbUa * 80) / 1000 : 0;
        return {
          status: simState.isRunning ? 'تضخيم NPN (β=80)' : 'متوقف',
          mainLabel: 'تيار الجامع (I_C)',
          mainValue: `${icMa.toFixed(2)} mA`,
          sub1Label: 'تيار القاعدة',
          sub1Value: `${simState.transistorIbUa} µA`,
          sub2Label: 'الجهد V_CC',
          sub2Value: '12.0 V',
        };
      }
      const iMa = simState.isRunning ? (simState.diodeBias === 'forward' ? 24.5 : 0) : 0;
      return {
        status: simState.diodeBias === 'forward' ? 'انحياز أمامي (يمر)' : 'انحياز عكسي (حجب)',
        mainLabel: 'تيار الثنائي',
        mainValue: `${iMa.toFixed(1)} mA`,
        sub1Label: 'منطقة الاستنزاف',
        sub1Value: simState.diodeBias === 'forward' ? 'ضيقة' : 'واسعة',
        sub2Label: 'التوصيل',
        sub2Value: simState.diodeBias === 'forward' ? 'مفتوح +' : 'مغلق −',
      };
    }
    if (m === 'g6_spectra_laser_lab') {
      const isLaser = activeExp.id === 'g6_laser_principle';
      return {
        status: isLaser ? (simState.laserPumpPct >= 55 ? 'توزيع معكوس فعّال' : 'تحت العتبة') : 'طيف ذري خطي',
        mainLabel: 'مستوى الضخ',
        mainValue: `${simState.laserPumpPct}%`,
        sub1Label: 'النوع',
        sub1Value: isLaser ? 'ليزر' : 'بالمر H₂',
        sub2Label: 'الحالة',
        sub2Value: simState.isRunning ? 'مضاء' : 'متوقف',
      };
    }
    if (m === 'g6_nuclear_lab') {
      const factor =
        simState.radiationShield === 'paper'
          ? 0.65
          : simState.radiationShield === 'aluminum'
            ? 0.32
            : simState.radiationShield === 'lead'
              ? 0.05
              : 1.0;
      const cpm = simState.isRunning ? Math.round(1280 * factor) : 0;
      return {
        status: 'عداد غايغر-مولر',
        mainLabel: 'معدل الإشعاع',
        mainValue: `${cpm} CPM`,
        sub1Label: 'الحاجز',
        sub1Value:
          simState.radiationShield === 'none'
            ? 'لا يوجد'
            : simState.radiationShield === 'paper'
              ? 'ورقة'
              : simState.radiationShield === 'aluminum'
                ? 'ألومنيوم'
                : 'رصاص',
        sub2Label: 'الحالة',
        sub2Value: simState.isRunning ? 'يرصد' : 'متوقف',
      };
    }
    return {
      status: activeExp.isAlternativeInteractive ? 'نشاط تفاعلي بديل' : 'جاهز للتشغيل',
      mainLabel: 'قوة التأثير',
      mainValue:
        m === 'electrostatics_charging'
          ? `${Math.round(simState.chargeProgress * 100)}%`
          : m === 'electroscope_lab'
            ? simState.grounded
              ? 'مؤرّض (0°)'
              : `${Math.round(simState.chargeProgress * 45)}°`
            : `${simState.emCurrentA.toFixed(1)} A`,
      sub1Label: 'المرجع',
      sub1Value: activeExp.pageBook ? `ص ${activeExp.pageBook}` : 'إثرائي',
      sub2Label: 'الحالة',
      sub2Value: simState.isRunning ? 'يعمل' : 'متوقف',
    };
  }, [activeExp, simState]);

  const warningMessage = useMemo(() => {
    if (activeExp.simMode === 'circuit_ohms_law' && simState.wrongAmmeterParallel) {
      return 'تنبيه تعليمي: الأميتر مقاومته الداخلية صغيرة جداً؛ ربطه على التوازي يؤدي لمرور تيار عالٍ قد يتلف الجهاز والبطارية (ص 64 و 85). يجب ربطه على التوالي!';
    }
    if (activeExp.simMode === 'transformer_lab' && simState.trSourceType === 'dc') {
      return 'تنبيه تعليمي: المحولة الكهربائية لا تعمل على التيار المستمر (DC) لأنه ثابت المقدار والاتجاه ولا يولّد تغيراً في الفيض المغناطيسي (ص 154).';
    }
    if (activeExp.simMode === 'power_safety_lab' && simState.fuseBlown) {
      return `تنبيه أمان: انصهر الفاصم الكهربائي لأن التيار الكلي تجاوز ${simState.fuseLimitA} A! أطفئ أحد الأجهزة ثم اضغط «استبدال الفاصم».`;
    }
    if (activeExp.simMode === 'circuit_ohms_law' && simState.circuitMode === 'short') {
      return 'ملاحظة علمية: السلك الغليظ كوّن دائرة قصيرة فمر فيه معظم التيار وانطفأ المصباح الأول وزاد توهج الثاني (ص 81).';
    }
    if (activeExp.simMode === 'energy_sources_lab' && simState.energySource === 'wind' && simState.windSpeedMs < 5.4) {
      return 'معلومة من الملزمة (ص 174): تحتاج توربينات الرياح إلى سرعة لا تقل عن 5.4 m/s للعمل بكفاءة.';
    }
    if (activeExp.simMode === 'magnetism_field' && simState.barrierType === 'hand') {
      return 'نشاط (1) ص 40: نضع المغناطيس على ظهر اليد فتنجذب مثبتات الورق الفولاذية أسفل راحة اليد، مما يثبت أن المجال المغناطيسي ينفذ خلال جسم الإنسان!';
    }
    return null;
  }, [activeExp.simMode, simState]);

  const isDone = completedIds.includes(activeExp.id);

  // Sync live active experiment context to AI Tutor drawer
  useEffect(() => {
    if (!onContextChange) return;
    if (viewTab === 'r3f') {
      onContextChange('طاولة المختبر الحرة (3D)', `عدد الأدوات على الطاولة: ${placedItems.length}`);
    } else {
      onContextChange(
        activeExp.title,
        `${telemetry.mainLabel}: ${telemetry.mainValue} | ${telemetry.sub1Label}: ${telemetry.sub1Value} | ${telemetry.sub2Label}: ${telemetry.sub2Value}`
      );
    }
  }, [onContextChange, viewTab, placedItems.length, activeExp.title, telemetry]);

  const narrationText = `${activeExp.title}. الهدف: ${activeExp.objective}. الاستنتاج العلمي: ${activeExp.conclusion}.`;

  // Fullscreen CSS toggle
  const containerClass = fullscreen
    ? 'fixed inset-0 z-50 flex flex-col bg-[#071120] p-3 md:p-5 overflow-y-auto'
    : 'flex flex-col gap-4 animate-lab-enter';

  return (
    <div ref={stageContainerRef} className={containerClass}>
      {/* Top Experiment Header Bar (inspired by reference Smartboard layout) */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-500/20 bg-[#0c1b30] px-4 py-3">
        <div className="min-w-0 flex-1">
          {viewTab === 'r3f' ? (
            <>
              <p className="text-xs text-sky-400">52 أداة فيزيائية وأسلاك توصيل</p>
              <h1 className={`${isSmart ? 'text-2xl md:text-3xl' : 'text-lg md:text-2xl'} truncate font-extrabold text-white`}>
                طاولة المختبر الحرة
              </h1>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>{activeExp.isVisualReferenceExtra ? 'مختبر إثرائي مستقل' : `الفصل ${activeExp.chapterId}`}</span>
                <span aria-hidden="true">·</span>
                <span className={activeExp.isVisualReferenceExtra ? 'text-amber-400' : 'text-sky-400'}>
                  {activeExp.pageLabel}
                </span>
              </div>
              <h1 className={`${isSmart ? 'text-2xl md:text-3xl' : 'text-lg md:text-2xl'} truncate font-extrabold text-white`}>
                {activeExp.title}
              </h1>
            </>
          )}
        </div>

        {/* Segmented Control: طاولة التركيب | التجارب 3D | المخطط */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl bg-[#071120] p-1 border border-sky-500/20">
            <button
              onClick={() => setViewTab('r3f')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs md:text-sm font-bold transition whitespace-nowrap ${
                viewTab === 'r3f' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
              الطاولة الحرة
            </button>
            <button
              onClick={() => setViewTab('3d')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs md:text-sm font-bold transition whitespace-nowrap ${
                viewTab === '3d' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Box className="h-4 w-4" />
              محاكاة 3D
            </button>
            <button
              onClick={() => setViewTab('schematic')}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs md:text-sm font-bold transition whitespace-nowrap ${
                viewTab === 'schematic' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Activity className="h-4 w-4" />
              المخطط
            </button>
          </div>

          {viewTab !== 'r3f' && (
            <>
              <button
                onClick={() =>
                  voice.speakingId === `lab-${activeExp.id}`
                    ? voice.stop()
                    : void voice.speakAi(`lab-${activeExp.id}`, narrationText)
                }
                disabled={voice.loadingId === `lab-${activeExp.id}`}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs md:text-sm font-semibold whitespace-nowrap ${
                  voice.speakingId === `lab-${activeExp.id}`
                    ? 'border-red-400/50 bg-red-500/20 text-red-200'
                    : 'border-sky-500/25 bg-[#10243f] text-sky-200 hover:bg-[#163156]'
                }`}
                title="شرح صوتي للتجربة"
              >
                {voice.loadingId === `lab-${activeExp.id}` ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : voice.speakingId === `lab-${activeExp.id}` ? (
                  <Square className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
                شرح صوتي
              </button>
              <button
                onClick={() =>
                  onAskTutor(
                    `ساعدني بفهم تجربة «${activeExp.title}» دون إعطائي الاستنتاج النهائي مباشرة.`,
                    activeExp.title,
                    `${telemetry.mainLabel}: ${telemetry.mainValue} | ${telemetry.sub1Label}: ${telemetry.sub1Value}`
                  )
                }
                className="flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs md:text-sm font-semibold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap"
              >
                <Bot className="h-4 w-4" />
                اسأل المساعد
              </button>
              <button
                onClick={() => setShowStepsDrawer((v) => !v)}
                className="flex items-center gap-1.5 rounded-xl border border-sky-500/25 bg-[#10243f] px-3 py-2 text-xs md:text-sm font-semibold text-sky-200 hover:bg-[#163156] whitespace-nowrap"
              >
                <BookOpen className="h-4 w-4" />
                الخطوات
              </button>
            </>
          )}

          <button
            onClick={() => setFullscreen((v) => !v)}
            className="flex items-center gap-1.5 rounded-xl border border-sky-500/25 bg-[#10243f] p-2 text-sky-200 hover:bg-[#163156]"
            title="ملء الشاشة (F)"
          >
            {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Strictly Separated Chapter + Experiment Selector (only shown in guided 3D & schematic modes) */}
      {!fullscreen && viewTab !== 'r3f' && (
        <div className="flex flex-col gap-2 rounded-2xl border border-sky-500/15 bg-[#091525] p-2.5">
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((ch) => {
              const activeCh = selectedLabChapter === ch;
              return (
                <button
                  key={ch}
                  onClick={() => {
                    setSelectedLabChapter(ch);
                    const first = sourceExperiments.find((e) => e.chapterId === ch);
                    if (first) {
                      onSelectExperiment(first.id);
                      setViewTab('3d');
                    }
                  }}
                  className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                    activeCh
                      ? 'bg-sky-500 text-slate-950'
                      : 'bg-[#0c1b30] text-slate-300 hover:text-white'
                  }`}
                >
                  فصل {ch}
                </button>
              );
            })}
          </div>

          {chapterExperiments.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pt-1 border-t border-sky-500/10">
              {chapterExperiments.map((exp) => {
                const active = exp.id === activeExp.id;
                const done = completedIds.includes(exp.id);
                return (
                  <button
                    key={exp.id}
                    onClick={() => {
                      onSelectExperiment(exp.id);
                      setViewTab('3d');
                    }}
                    className={`shrink-0 rounded-xl border px-3 py-1.5 text-right transition whitespace-nowrap ${
                      active
                        ? exp.isVisualReferenceExtra
                          ? 'border-amber-400 bg-amber-500/20 text-white font-bold'
                          : 'border-sky-400 bg-sky-500/20 text-white font-bold'
                        : 'border-sky-500/15 bg-[#0c1b30] text-slate-300 hover:border-sky-400/40 hover:text-white'
                    } ${isSmart ? 'text-sm px-4 py-2' : 'text-xs'}`}
                  >
                    <span>{done ? '✓ ' : ''}</span>
                    <span>{exp.title}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Educational Warning Alert */}
      {warningMessage && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <p className="leading-relaxed">{warningMessage}</p>
        </div>
      )}

      {/* Inline Voice Narration Feedback */}
      {viewTab !== 'r3f' && (voice.error || voice.notice) && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
            voice.error
              ? 'border-red-400/40 bg-red-500/15 text-red-200'
              : 'border-sky-400/35 bg-sky-500/10 text-sky-200'
          }`}
        >
          <span>{voice.error || voice.notice}</span>
          <button
            type="button"
            onClick={() => voice.clearError()}
            className="rounded-md px-2 py-0.5 text-[11px] font-bold hover:bg-white/10"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* Main Workspace: Full-bleed in free R3F workbench; compact live telemetry in guided 3D/schematic */}
      {viewTab === 'r3f' ? (
        <div
          className={`relative flex flex-col overflow-hidden rounded-2xl border border-sky-500/25 bg-[#071120] ${
            fullscreen
              ? 'flex-1 min-h-[520px]'
              : isMobile
                ? 'h-[calc(100dvh-180px)] min-h-[520px]'
                : 'h-[calc(100dvh-200px)] min-h-[580px]'
          }`}
        >
          <ModularBenchR3F
            items={placedItems}
            onChangeItems={setPlacedItems}
            running={simState.isRunning}
            onToggleRunning={() => setSimState((p) => ({ ...p, isRunning: !p.isRunning }))}
            onZoomIn={() => setZoomSignal((z) => ({ delta: -1.4, seq: z.seq + 1 }))}
            onZoomOut={() => setZoomSignal((z) => ({ delta: 1.4, seq: z.seq + 1 }))}
            onResetCamera={() => setCameraResetSignal((n) => n + 1)}
            cameraResetSignal={cameraResetSignal}
            zoomSignal={zoomSignal}
            isSmartBoard={isSmart}
          />
        </div>
      ) : (
        <div className={`grid flex-1 gap-3 ${isMobile ? 'grid-cols-1' : 'lg:grid-cols-[260px_1fr]'} min-h-[420px]`}>
          {/* Telemetry Readout Panel: compact live strip on mobile, clean sidebar on desktop */}
          <aside className={`flex flex-col justify-between gap-3 rounded-2xl border border-sky-500/20 bg-[#0c1b30] p-3.5 ${isMobile ? 'order-2' : 'order-1'}`}>
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-amber-400">{telemetry.status}</span>
                <span className="text-slate-400">
                  {activeExp.isVisualReferenceExtra ? 'مرجع بصري' : `فصل ${activeExp.chapterId}`}
                </span>
              </div>

              {isMobile ? (
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-xl border border-sky-500/20 bg-[#071120] p-2.5 text-center">
                    <p className="text-[10px] text-slate-400 truncate">{telemetry.mainLabel}</p>
                    <p className="mt-0.5 font-mono-num text-sm font-bold text-white">{telemetry.mainValue}</p>
                  </div>
                  <div className="rounded-xl border border-sky-500/10 bg-[#071120] p-2.5 text-center">
                    <p className="text-[10px] text-slate-400 truncate">{telemetry.sub1Label}</p>
                    <p className="mt-0.5 font-mono-num text-sm font-bold text-sky-300">{telemetry.sub1Value}</p>
                  </div>
                  <div className="rounded-xl border border-sky-500/10 bg-[#071120] p-2.5 text-center">
                    <p className="text-[10px] text-slate-400 truncate">{telemetry.sub2Label}</p>
                    <p className="mt-0.5 font-mono-num text-sm font-bold text-amber-300">{telemetry.sub2Value}</p>
                  </div>
                </div>
              ) : (
                <>
                  <div className="rounded-xl border border-sky-500/20 bg-[#071120] p-4 text-center">
                    <p className="text-xs text-slate-400">{telemetry.mainLabel}</p>
                    <p className={`mt-1 font-mono-num font-bold text-white ${isSmart ? 'text-4xl' : 'text-3xl'}`}>
                      {telemetry.mainValue}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl bg-[#071120] p-3 text-center border border-sky-500/10">
                      <p className="text-[11px] text-slate-400">{telemetry.sub1Label}</p>
                      <p className="mt-0.5 font-mono-num text-sm font-bold text-sky-300">{telemetry.sub1Value}</p>
                    </div>
                    <div className="rounded-xl bg-[#071120] p-3 text-center border border-sky-500/10">
                      <p className="text-[11px] text-slate-400">{telemetry.sub2Label}</p>
                      <p className="mt-0.5 font-mono-num text-sm font-bold text-amber-300">{telemetry.sub2Value}</p>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="space-y-2 pt-2 border-t border-sky-500/15">
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setSimState((p) => ({ ...p, isRunning: !p.isRunning }))}
                  className={`flex items-center justify-center gap-1.5 rounded-xl bg-sky-500 font-bold text-slate-950 hover:bg-sky-400 transition ${isSmart ? 'py-3 text-base' : 'py-2 text-xs md:text-sm'}`}
                >
                  {simState.isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {simState.isRunning ? 'إيقاف' : 'تشغيل'}
                </button>
                <button
                  onClick={resetExperiment}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border border-sky-500/25 bg-[#10243f] font-bold text-slate-200 hover:bg-[#163156] transition ${isSmart ? 'py-3 text-base' : 'py-2 text-xs md:text-sm'}`}
                >
                  <RotateCcw className="h-4 w-4" />
                  إعادة
                </button>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => onMarkComplete(activeExp.id)}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11px] font-bold transition whitespace-nowrap ${
                    isDone
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {isDone ? 'منجزة ✓' : 'إتمام'}
                </button>

                <button
                  onClick={() => onOpenExperimentCard(activeExp)}
                  className="flex items-center justify-center rounded-xl border border-sky-500/20 bg-[#10243f] px-3 py-2 text-[11px] font-bold text-slate-200 hover:text-sky-300 transition whitespace-nowrap"
                >
                  البطاقة ←
                </button>
              </div>
            </div>
          </aside>

          {/* Interactive 3D Viewport Stage */}
          <div className={`relative flex flex-col overflow-hidden rounded-2xl border border-sky-500/25 bg-[#071120] ${isMobile ? 'order-1 h-[360px] shrink-0' : `order-2 min-h-[430px] ${fullscreen ? 'flex-1' : ''}`}`}>
            {/* Non-overlapping top overlay row: Experiment title badge + camera toolbar */}
            <div className="pointer-events-none absolute inset-x-2.5 top-2.5 z-10 flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1 rounded-xl border border-sky-400/40 bg-[#071120]/90 px-2.5 py-1.5 shadow-lg">
                <p className="truncate text-[11px] font-extrabold text-sky-200 sm:text-xs">{activeExp.title}</p>
                <p className="truncate text-[10px] text-slate-400">{activeExp.pageLabel}</p>
              </div>
              <div className="pointer-events-auto flex shrink-0 items-center gap-1 rounded-xl border border-sky-500/25 bg-[#071120]/90 p-1">
                <button
                  onClick={() => setZoomSignal((z) => ({ delta: -1.4, seq: z.seq + 1 }))}
                  className="rounded-lg p-1.5 text-slate-200 hover:bg-sky-500/20 hover:text-white"
                  title="تقريب"
                >
                  <ZoomIn className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </button>
                <button
                  onClick={() => setZoomSignal((z) => ({ delta: 1.4, seq: z.seq + 1 }))}
                  className="rounded-lg p-1.5 text-slate-200 hover:bg-sky-500/20 hover:text-white"
                  title="إبعاد"
                >
                  <ZoomOut className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </button>
                <button
                  onClick={() => setCameraResetSignal((n) => n + 1)}
                  className="rounded-lg px-1.5 py-1 text-[11px] font-bold text-slate-200 hover:bg-sky-500/20 sm:px-2 sm:text-xs"
                  title="إعادة زاوية الكاميرا"
                >
                  توسيط
                </button>
                {activeExp.simMode === 'circuit_rc_visual' && (
                  <button
                    onClick={() => setDragEnabled((v) => !v)}
                    className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition sm:text-xs ${
                      dragEnabled ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-sky-500/20'
                    }`}
                    title="تفعيل سحب الأجهزة فوق الطاولة"
                  >
                    <Hand className="h-3.5 w-3.5" />
                    {dragEnabled ? 'سحب' : 'تدوير'}
                  </button>
                )}
              </div>
            </div>

            <div className="h-full w-full flex-1">
              {viewTab === '3d' ? (
                <LabWorkbench3D
                  simMode={activeExp.simMode}
                  experimentId={activeExp.id}
                  simState={simState}
                  cameraResetSignal={cameraResetSignal}
                  zoomSignal={zoomSignal}
                  dragEnabled={dragEnabled}
                  isSmartBoard={isSmart}
                />
              ) : (
                <SchematicView simMode={activeExp.simMode} simState={simState} rcHistory={rcHistory} />
              )}
            </div>

            <div className="pointer-events-none absolute bottom-2 right-3 text-[11px] text-slate-400/90">
              {isMobile
                ? 'اسحب للتدوير · قرّب بإصبعين للتكبير'
                : 'اسحب لتدوير المشهد · عجلة الفأرة للتقريب · Space تشغيل/إيقاف'}
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Steps Drawer (only in guided 3D & schematic modes) */}
      {showStepsDrawer && viewTab !== 'r3f' && (
        <div className="rounded-2xl border border-sky-500/25 bg-[#0c1b30] p-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="text-sm font-bold text-sky-400">خطوات العمل</h3>
              <ol className="mt-2 list-decimal space-y-1.5 pr-5 text-sm text-slate-200">
                {activeExp.steps.map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ol>
            </div>
            <div>
              <h3 className="text-sm font-bold text-amber-400">الاستنتاج العلمي</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">{activeExp.conclusion}</p>
              <p className="mt-2 text-xs text-slate-400">{activeExp.explanation}</p>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Interactive Controls Deck (only shown when controls actually affect the active view) */}
      {viewTab !== 'r3f' && (
      <section className="rounded-2xl border border-sky-500/20 bg-[#0c1b30] p-4">
        <div className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-300">
          <SlidersHorizontal className="h-4 w-4 text-sky-400" />
          إعدادات التجربة والتحكم الفيزيائي
        </div>

        {/* RC Capacitor Controls */}
        {activeExp.simMode === 'circuit_rc_visual' && (
          <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">جهد المصدر</span>
                  <span className="font-mono-num font-bold text-sky-400">{simState.rcVoltage} V</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={24}
                  value={simState.rcVoltage}
                  onChange={(e) => setSimState((p) => ({ ...p, rcVoltage: Number(e.target.value) }))}
                  className="lab-slider w-full"
                />
              </label>
              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">المقاومة (R)</span>
                  <span className="font-mono-num font-bold text-sky-400">{simState.rcResistanceKOhm} kΩ</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={50}
                  value={simState.rcResistanceKOhm}
                  onChange={(e) => setSimState((p) => ({ ...p, rcResistanceKOhm: Number(e.target.value) }))}
                  className="lab-slider w-full"
                />
              </label>
              <label className="block space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">سعة المتسعة (C)</span>
                  <span className="font-mono-num font-bold text-sky-400">{simState.rcCapacitanceUf} µF</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={1000}
                  value={simState.rcCapacitanceUf}
                  onChange={(e) => setSimState((p) => ({ ...p, rcCapacitanceUf: Number(e.target.value) }))}
                  className="lab-slider w-full"
                />
              </label>
            </div>
            <div className="flex items-center gap-2">
              {(['charge', 'off', 'discharge'] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setRcMode(m)}
                  className={`flex-1 rounded-xl font-bold transition whitespace-nowrap ${
                    isSmart ? 'px-7 py-3.5 text-lg' : 'px-5 py-2.5 text-sm'
                  } ${
                    simState.rcSwitch === m
                      ? m === 'discharge'
                        ? 'bg-orange-500 text-slate-950'
                        : 'bg-sky-500 text-slate-950'
                      : 'border border-sky-500/25 bg-[#10243f] text-slate-200 hover:bg-[#163156]'
                  }`}
                >
                  {m === 'charge' ? 'شحن' : m === 'off' ? 'فصل' : 'تفريغ'}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Electrostatics Controls */}
        {activeExp.simMode === 'electrostatics_charging' && (
          <div className="grid gap-4 md:grid-cols-3">
            <div className="flex gap-2">
              {(['friction', 'contact', 'induction'] as const).map((cm) => (
                <button
                  key={cm}
                  onClick={() => setSimState((p) => ({ ...p, chargeMethod: cm }))}
                  className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
                    simState.chargeMethod === cm ? 'bg-sky-500 text-slate-950' : 'bg-[#10243f] text-slate-200'
                  }`}
                >
                  {cm === 'friction' ? 'بالدلك' : cm === 'contact' ? 'بالتماس' : 'بالحث'}
                </button>
              ))}
            </div>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs">
                <span>مقدار التقريب / الدلك</span>
                <span className="font-mono-num text-sky-400">{Math.round(simState.chargeProgress * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(simState.chargeProgress * 100)}
                onChange={(e) => setSimState((p) => ({ ...p, chargeProgress: Number(e.target.value) / 100 }))}
                className="lab-slider w-full"
              />
            </label>
            <div className="flex gap-2">
              <button
                onClick={() => setSimState((p) => ({ ...p, rodPolarity: p.rodPolarity === 'negative' ? 'positive' : 'negative' }))}
                className="flex-1 rounded-xl border border-sky-500/25 bg-[#10243f] py-2 text-xs font-bold text-slate-200"
              >
                الساق: {simState.rodPolarity === 'negative' ? 'مطاط (−)' : 'زجاج (+)'}
              </button>
              <button
                onClick={() => setSimState((p) => ({ ...p, grounded: !p.grounded }))}
                className={`flex-1 rounded-xl py-2 text-xs font-bold transition ${
                  simState.grounded ? 'bg-emerald-500 text-slate-950' : 'border border-emerald-500/30 bg-[#10243f] text-emerald-300'
                }`}
              >
                {simState.grounded ? 'التأريض متصل' : 'وصل بالأرض'}
              </button>
            </div>
          </div>
        )}

        {/* Electroscope Controls */}
        {activeExp.simMode === 'electroscope_lab' && (
          <div className="grid gap-4 md:grid-cols-3">
            <div className="flex gap-2">
              {(['neutral', 'positive', 'negative'] as const).map((bc) => (
                <button
                  key={bc}
                  onClick={() => setSimState((p) => ({ ...p, electroscopeBaseCharge: bc }))}
                  className={`flex-1 rounded-xl py-2 text-xs font-bold ${
                    simState.electroscopeBaseCharge === bc ? 'bg-sky-500 text-slate-950' : 'bg-[#10243f] text-slate-200'
                  }`}
                >
                  {bc === 'neutral' ? 'متعادل' : bc === 'positive' ? 'موجب (+)' : 'سالب (−)'}
                </button>
              ))}
            </div>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs">
                <span>تقريب الساق من القرص</span>
                <span className="font-mono-num text-sky-400">{Math.round(simState.chargeProgress * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(simState.chargeProgress * 100)}
                onChange={(e) => setSimState((p) => ({ ...p, chargeProgress: Number(e.target.value) / 100 }))}
                className="lab-slider w-full"
              />
            </label>
            <div className="flex gap-2">
              <button
                onClick={() => setSimState((p) => ({ ...p, rodPolarity: p.rodPolarity === 'negative' ? 'positive' : 'negative' }))}
                className="flex-1 rounded-xl bg-[#10243f] py-2 text-xs font-bold text-slate-200"
              >
                شحنة الساق: {simState.rodPolarity === 'negative' ? 'سالبة (−)' : 'موجبة (+)'}
              </button>
              <button
                onClick={() => setSimState((p) => ({ ...p, grounded: !p.grounded }))}
                className={`flex-1 rounded-xl py-2 text-xs font-bold ${
                  simState.grounded ? 'bg-emerald-500 text-slate-950' : 'bg-[#10243f] text-emerald-300'
                }`}
              >
                {simState.grounded ? 'قطع التأريض' : 'تأريض القرص'}
              </button>
            </div>
          </div>
        )}

        {/* Coulomb Controls */}
        {activeExp.simMode === 'coulomb_lab' && (
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block space-y-1">
              <div className="flex justify-between text-xs">
                <span>الشحنة الأولى (q₁)</span>
                <span className="font-mono-num text-sky-400">{simState.q1Uc} µC</span>
              </div>
              <input type="range" min={-10} max={10} value={simState.q1Uc} onChange={(e) => setSimState((p) => ({ ...p, q1Uc: Number(e.target.value) || 1 }))} className="lab-slider w-full" />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs">
                <span>الشحنة الثانية (q₂)</span>
                <span className="font-mono-num text-sky-400">{simState.q2Uc} µC</span>
              </div>
              <input type="range" min={-10} max={10} value={simState.q2Uc} onChange={(e) => setSimState((p) => ({ ...p, q2Uc: Number(e.target.value) || -1 }))} className="lab-slider w-full" />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs">
                <span>البعد بين الشحنتين (r)</span>
                <span className="font-mono-num text-sky-400">{simState.distanceCm} cm</span>
              </div>
              <input type="range" min={4} max={30} value={simState.distanceCm} onChange={(e) => setSimState((p) => ({ ...p, distanceCm: Number(e.target.value) }))} className="lab-slider w-full" />
            </label>
          </div>
        )}

        {/* Magnetism Controls */}
        {activeExp.simMode === 'magnetism_field' && (
          <div className="grid gap-4 md:grid-cols-3">
            <label className="block space-y-1">
              <div className="flex justify-between text-xs">
                <span>شدة المغناطيس</span>
                <span className="font-mono-num text-sky-400">{simState.magnetStrength.toFixed(1)}×</span>
              </div>
              <input type="range" min={5} max={16} value={simState.magnetStrength * 10} onChange={(e) => setSimState((p) => ({ ...p, magnetStrength: Number(e.target.value) / 10 }))} className="lab-slider w-full" />
            </label>
            <button
              onClick={() => setSimState((p) => ({ ...p, showIronFilings: !p.showIronFilings }))}
              className={`rounded-xl py-2.5 text-xs font-bold ${simState.showIronFilings ? 'bg-sky-500 text-slate-950' : 'bg-[#10243f] text-slate-200'}`}
            >
              {simState.showIronFilings ? 'إخفاء برادة الحديد' : 'إظهار برادة الحديد'}
            </button>
            <div className="flex flex-wrap gap-1.5">
              {(['none', 'hand', 'cardboard', 'water'] as const).map((b) => (
                <button
                  key={b}
                  onClick={() =>
                    setSimState((p) => ({
                      ...p,
                      barrierType: b,
                      showIronFilings: b === 'hand' ? false : p.showIronFilings,
                    }))
                  }
                  className={`flex-1 rounded-xl px-2 py-2 text-xs font-bold whitespace-nowrap ${simState.barrierType === b ? 'bg-amber-500 text-slate-950' : 'bg-[#10243f] text-slate-200'}`}
                >
                  {b === 'none' ? 'بدون حاجز' : b === 'hand' ? 'يد الإنسان' : b === 'cardboard' ? 'كارتون' : 'ماء'}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Ohm's Law & Circuits Controls */}
        {activeExp.simMode === 'circuit_ohms_law' && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {(['single', 'series', 'parallel', 'short'] as const).map((cm) => (
                <button
                  key={cm}
                  onClick={() => setSimState((p) => ({ ...p, circuitMode: cm }))}
                  className={`rounded-xl px-4 py-2 text-xs font-bold ${
                    simState.circuitMode === cm ? 'bg-sky-500 text-slate-950' : 'bg-[#10243f] text-slate-200'
                  }`}
                >
                  {cm === 'single' ? 'مقاومة مفردة' : cm === 'series' ? 'توالي' : cm === 'parallel' ? 'توازي' : 'دائرة قصيرة'}
                </button>
              ))}
              <button
                onClick={() => setSimState((p) => ({ ...p, switchClosed: !p.switchClosed }))}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                  simState.switchClosed
                    ? 'bg-emerald-500 text-slate-950'
                    : 'border border-red-400/50 bg-red-500/25 text-red-200'
                }`}
              >
                {simState.switchClosed ? 'المفتاح شغّال (التيار ينساب)' : 'المفتاح مطفأ (0 A — لا ينساب تيار)'}
              </button>
              <button
                onClick={() => setSimState((p) => ({ ...p, wrongAmmeterParallel: !p.wrongAmmeterParallel }))}
                className={`rounded-xl px-4 py-2 text-xs font-bold ${simState.wrongAmmeterParallel ? 'bg-red-500 text-white' : 'border border-red-500/30 bg-[#10243f] text-red-300'}`}
              >
                اختبار خطأ ربط الأميتر
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block space-y-1">
                <div className="flex justify-between text-xs"><span>فرق الجهد (V)</span><span className="font-mono-num text-sky-400">{simState.circuitVoltage} V</span></div>
                <input type="range" min={3} max={24} value={simState.circuitVoltage} onChange={(e) => setSimState((p) => ({ ...p, circuitVoltage: Number(e.target.value) }))} className="lab-slider w-full" />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs"><span>المقاومة الأولى (R₁)</span><span className="font-mono-num text-sky-400">{simState.r1Ohm} Ω</span></div>
                <input type="range" min={1} max={20} value={simState.r1Ohm} onChange={(e) => setSimState((p) => ({ ...p, r1Ohm: Number(e.target.value) }))} className="lab-slider w-full" />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs"><span>المقاومة الثانية (R₂)</span><span className="font-mono-num text-sky-400">{simState.r2Ohm} Ω</span></div>
                <input type="range" min={1} max={20} value={simState.r2Ohm} onChange={(e) => setSimState((p) => ({ ...p, r2Ohm: Number(e.target.value) }))} className="lab-slider w-full" />
              </label>
            </div>
          </div>
        )}

        {/* Battery / Lemon Cell */}
        {activeExp.simMode === 'battery_lemon_cell' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex gap-2">
              <button onClick={() => setSimState((p) => ({ ...p, cellType: 'lemon' }))} className={`flex-1 rounded-xl py-2.5 text-sm font-bold ${simState.cellType === 'lemon' ? 'bg-sky-500 text-slate-950' : 'bg-[#10243f] text-slate-200'}`}>بطارية الليمون</button>
              <button onClick={() => setSimState((p) => ({ ...p, cellType: 'voltaic' }))} className={`flex-1 rounded-xl py-2.5 text-sm font-bold ${simState.cellType === 'voltaic' ? 'bg-sky-500 text-slate-950' : 'bg-[#10243f] text-slate-200'}`}>الخلية البسيطة (H₂SO₄)</button>
            </div>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs"><span>تركيز المحلول الحامضي</span><span className="font-mono-num text-sky-400">{Math.round(simState.acidConcentration * 100)}%</span></div>
              <input type="range" min={30} max={100} value={Math.round(simState.acidConcentration * 100)} onChange={(e) => setSimState((p) => ({ ...p, acidConcentration: Number(e.target.value) / 100 }))} className="lab-slider w-full" />
            </label>
          </div>
        )}

        {/* Power & Safety Appliances */}
        {activeExp.simMode === 'power_safety_lab' && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['heater', 'مدفأة زيتية (1600W)'],
                  ['iron', 'مكواة (1000W)'],
                  ['washer', 'غسالة (500W)'],
                  ['fan', 'مروحة (200W)'],
                  ['lamp', 'مصباح (100W)'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() =>
                    setSimState((p) => ({
                      ...p,
                      mainsAppliances: { ...p.mainsAppliances, [key]: !p.mainsAppliances[key] },
                    }))
                  }
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    simState.mainsAppliances[key] ? 'bg-amber-500 text-slate-950' : 'bg-[#10243f] text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
              {simState.fuseBlown && (
                <button
                  onClick={() => setSimState((p) => ({ ...p, fuseBlown: false, mainsAppliances: { heater: false, iron: false, washer: false, lamp: true, fan: true } }))}
                  className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950"
                >
                  استبدال الفاصم وإعادة التشغيل
                </button>
              )}
            </div>
            <label className="block max-w-xs space-y-1">
              <div className="flex justify-between text-xs"><span>حد الفاصم الكهربائي (Fuse)</span><span className="font-mono-num text-amber-400">{simState.fuseLimitA} A</span></div>
              <input type="range" min={5} max={20} value={simState.fuseLimitA} onChange={(e) => setSimState((p) => ({ ...p, fuseLimitA: Number(e.target.value), fuseBlown: false }))} className="lab-slider w-full" />
            </label>
          </div>
        )}

        {/* Oersted & Electromagnet */}
        {activeExp.simMode === 'electromagnetism_oersted' && (
          <div className="grid gap-4 md:grid-cols-3">
            <label className="block space-y-1">
              <div className="flex justify-between text-xs"><span>شدة التيار المستمر</span><span className="font-mono-num text-sky-400">{simState.emCurrentA.toFixed(1)} A</span></div>
              <input type="range" min={0} max={50} value={simState.emCurrentA * 10} onChange={(e) => setSimState((p) => ({ ...p, emCurrentA: Number(e.target.value) / 10 }))} className="lab-slider w-full" />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs"><span>عدد لفات الملف</span><span className="font-mono-num text-sky-400">{simState.emTurns}</span></div>
              <input type="range" min={20} max={300} value={simState.emTurns} onChange={(e) => setSimState((p) => ({ ...p, emTurns: Number(e.target.value) }))} className="lab-slider w-full" />
            </label>
            <button onClick={() => setSimState((p) => ({ ...p, emReversed: !p.emReversed }))} className="rounded-xl bg-sky-500 py-2.5 text-sm font-bold text-slate-950">
              عكس قطبية البطارية ({simState.emReversed ? 'معكوسة' : 'اعتيادية'})
            </button>
          </div>
        )}

        {/* Electromagnetic Induction AC/DC Generator */}
        {activeExp.simMode === 'electromagnetic_induction' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex gap-2">
              <button onClick={() => setSimState((p) => ({ ...p, genType: 'ac' }))} className={`flex-1 rounded-xl py-2.5 text-sm font-bold ${simState.genType === 'ac' ? 'bg-sky-500 text-slate-950' : 'bg-[#10243f] text-slate-200'}`}>مولد AC (حلقتان)</button>
              <button onClick={() => setSimState((p) => ({ ...p, genType: 'dc' }))} className={`flex-1 rounded-xl py-2.5 text-sm font-bold ${simState.genType === 'dc' ? 'bg-emerald-500 text-slate-950' : 'bg-[#10243f] text-slate-200'}`}>مولد DC (المبادل)</button>
            </div>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs"><span>سرعة دوران الملف</span><span className="font-mono-num text-sky-400">{simState.genSpeedRpm} RPM</span></div>
              <input type="range" min={30} max={300} value={simState.genSpeedRpm} onChange={(e) => setSimState((p) => ({ ...p, genSpeedRpm: Number(e.target.value) }))} className="lab-slider w-full" />
            </label>
          </div>
        )}

        {/* Transformer */}
        {activeExp.simMode === 'transformer_lab' && (
          <div className="space-y-3">
            <div className="flex gap-2">
              <button onClick={() => setSimState((p) => ({ ...p, trSourceType: 'ac' }))} className={`rounded-xl px-4 py-2 text-xs font-bold ${simState.trSourceType === 'ac' ? 'bg-sky-500 text-slate-950' : 'bg-[#10243f] text-slate-200'}`}>مصدر متناوب (AC)</button>
              <button onClick={() => setSimState((p) => ({ ...p, trSourceType: 'dc' }))} className={`rounded-xl px-4 py-2 text-xs font-bold ${simState.trSourceType === 'dc' ? 'bg-red-500 text-white' : 'bg-[#10243f] text-slate-200'}`}>اختبار بطارية (DC)</button>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block space-y-1">
                <div className="flex justify-between text-xs"><span>لفات الابتدائي (N₁)</span><span className="font-mono-num text-sky-400">{simState.trN1}</span></div>
                <input type="range" min={100} max={2000} step={50} value={simState.trN1} onChange={(e) => setSimState((p) => ({ ...p, trN1: Number(e.target.value) }))} className="lab-slider w-full" />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs"><span>لفات الثانوي (N₂)</span><span className="font-mono-num text-sky-400">{simState.trN2}</span></div>
                <input type="range" min={50} max={2000} step={50} value={simState.trN2} onChange={(e) => setSimState((p) => ({ ...p, trN2: Number(e.target.value) }))} className="lab-slider w-full" />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between text-xs"><span>الفولطية الداخلة (V₁)</span><span className="font-mono-num text-sky-400">{simState.trV1} V</span></div>
                <input type="range" min={12} max={240} value={simState.trV1} onChange={(e) => setSimState((p) => ({ ...p, trV1: Number(e.target.value) }))} className="lab-slider w-full" />
              </label>
            </div>
          </div>
        )}

        {/* Energy Sources */}
        {activeExp.simMode === 'energy_sources_lab' && (
          <div className="grid gap-4 md:grid-cols-3">
            <div className="flex gap-2">
              {(['solar', 'wind', 'hydro'] as const).map((es) => (
                <button key={es} onClick={() => setSimState((p) => ({ ...p, energySource: es }))} className={`flex-1 rounded-xl py-2 text-xs font-bold ${simState.energySource === es ? 'bg-sky-500 text-slate-950' : 'bg-[#10243f] text-slate-200'}`}>
                  {es === 'solar' ? 'شمسية' : es === 'wind' ? 'رياح' : 'مائية'}
                </button>
              ))}
            </div>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs"><span>شدة الضوء / ارتفاع الماء</span><span className="font-mono-num text-sky-400">{simState.energySource === 'hydro' ? `${simState.waterHeadM} m` : `${simState.sunIntensity}%`}</span></div>
              <input
                type="range"
                min={10}
                max={100}
                value={simState.energySource === 'hydro' ? simState.waterHeadM : simState.sunIntensity}
                onChange={(e) =>
                  setSimState((p) =>
                    p.energySource === 'hydro' ? { ...p, waterHeadM: Number(e.target.value) } : { ...p, sunIntensity: Number(e.target.value) }
                  )
                }
                className="lab-slider w-full"
              />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs"><span>سرعة الرياح</span><span className="font-mono-num text-sky-400">{simState.windSpeedMs.toFixed(1)} m/s</span></div>
              <input type="range" min={10} max={150} value={Math.round(simState.windSpeedMs * 10)} onChange={(e) => setSimState((p) => ({ ...p, windSpeedMs: Number(e.target.value) / 10 }))} className="lab-slider w-full" />
            </label>
          </div>
        )}

        {/* Atmosphere & Waves */}
        {activeExp.simMode === 'atmosphere_waves_lab' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <div className="flex justify-between text-xs"><span>الارتفاع عن سطح الأرض</span><span className="font-mono-num text-sky-400">{simState.altitudeKm} km</span></div>
              <input type="range" min={0} max={550} value={simState.altitudeKm} onChange={(e) => setSimState((p) => ({ ...p, altitudeKm: Number(e.target.value) }))} className="lab-slider w-full" />
            </label>
            <div className="flex gap-2">
              {(['ground', 'sky', 'microwave'] as const).map((wt) => (
                <button key={wt} onClick={() => setSimState((p) => ({ ...p, waveType: wt }))} className={`flex-1 rounded-xl py-2 text-xs font-bold ${simState.waveType === wt ? 'bg-sky-500 text-slate-950' : 'bg-[#10243f] text-slate-200'}`}>
                  {wt === 'ground' ? 'موجات أرضية' : wt === 'sky' ? 'موجات سماوية' : 'مايكرووية'}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Grade 6 Eddy Currents Controls */}
        {activeExp.simMode === 'g6_eddy_currents' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex gap-2">
              <button onClick={() => setSimState((p) => ({ ...p, eddyPlateType: 'solid' }))} className={`flex-1 rounded-xl py-2 text-xs font-bold ${simState.eddyPlateType === 'solid' ? 'bg-sky-500 text-slate-950' : 'bg-[#10243f] text-slate-200'}`}>صفيحة كاملة (عزم كبح)</button>
              <button onClick={() => setSimState((p) => ({ ...p, eddyPlateType: 'slotted' }))} className={`flex-1 rounded-xl py-2 text-xs font-bold ${simState.eddyPlateType === 'slotted' ? 'bg-emerald-500 text-slate-950' : 'bg-[#10243f] text-slate-200'}`}>صفيحة مشطية (مقطّعة)</button>
            </div>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs"><span>قوة المغناطيس</span><span className="font-mono-num text-sky-400">{simState.magnetStrength.toFixed(1)}×</span></div>
              <input type="range" min={5} max={18} value={simState.magnetStrength * 10} onChange={(e) => setSimState((p) => ({ ...p, magnetStrength: Number(e.target.value) / 10 }))} className="lab-slider w-full" />
            </label>
          </div>
        )}

        {/* Grade 6 Self Induction Controls */}
        {activeExp.simMode === 'g6_self_induction' && (
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => setSimState((p) => ({ ...p, switchClosed: !p.switchClosed }))}
              className={`rounded-xl px-5 py-2.5 text-xs font-bold transition ${
                simState.switchClosed ? 'bg-emerald-500 text-slate-950' : 'bg-amber-500 text-slate-950'
              }`}
            >
              {simState.switchClosed ? 'فتح المفتاح (إشعال مصباح النيون لحظياً)' : 'إغلاق المفتاح'}
            </button>
            <span className="text-xs text-slate-300">الجهد المتولد عند الفتح: <strong className="text-amber-400">&gt; 80 V (لحظي)</strong></span>
          </div>
        )}

        {/* Grade 6 AC Inductor Reactance Controls */}
        {activeExp.simMode === 'g6_ac_inductor_lab' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <div className="flex justify-between text-xs"><span>تردد المصدر المتناوب (f)</span><span className="font-mono-num text-sky-400">{simState.acFreqHz} Hz</span></div>
              <input type="range" min={10} max={200} step={5} value={simState.acFreqHz} onChange={(e) => setSimState((p) => ({ ...p, acFreqHz: Number(e.target.value) }))} className="lab-slider w-full" />
            </label>
            <div className="flex gap-2">
              <button onClick={() => setSimState((p) => ({ ...p, inductorCoreIn: false }))} className={`flex-1 rounded-xl py-2 text-xs font-bold ${!simState.inductorCoreIn ? 'bg-sky-500 text-slate-950' : 'bg-[#10243f] text-slate-200'}`}>ملف مجوّف (قلب هوائي)</button>
              <button onClick={() => setSimState((p) => ({ ...p, inductorCoreIn: true }))} className={`flex-1 rounded-xl py-2 text-xs font-bold ${simState.inductorCoreIn ? 'bg-amber-500 text-slate-950' : 'bg-[#10243f] text-slate-200'}`}>إدخال قلب الحديد المطاوع</button>
            </div>
          </div>
        )}

        {/* Grade 6 Hertz Electromagnetic Waves Controls */}
        {activeExp.simMode === 'g6_hertz_waves_lab' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <div className="flex justify-between text-xs"><span>زاوية دوران حلقة الاستقبال (θ)</span><span className="font-mono-num text-sky-400">{simState.opticsAngleDeg}°</span></div>
              <input type="range" min={0} max={90} value={simState.opticsAngleDeg} onChange={(e) => setSimState((p) => ({ ...p, opticsAngleDeg: Number(e.target.value) }))} className="lab-slider w-full" />
            </label>
            <div className="flex items-center rounded-xl border border-sky-500/20 bg-[#091525] px-3 py-2 text-xs text-slate-300">
              عند θ = 0° يتطابق الاستقطاب وتقفز الشرارة؛ وعند 90° ينعدم الاستقبال.
            </div>
          </div>
        )}

        {/* Grade 6 Optics / Interference / Young / Polarization / Brewster Controls */}
        {activeExp.simMode === 'g6_optics_lab' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <div className="flex justify-between text-xs"><span>الطول الموجي (λ)</span><span className="font-mono-num text-sky-400">{simState.opticsWavelengthNm} nm</span></div>
              <input type="range" min={380} max={720} value={simState.opticsWavelengthNm} onChange={(e) => setSimState((p) => ({ ...p, opticsWavelengthNm: Number(e.target.value) }))} className="lab-slider w-full" />
            </label>
            {activeExp.id === 'g6_polarization' || activeExp.id === 'g6_wave_polarization' || activeExp.id === 'g6_polarizer_intensity' || activeExp.id === 'g6_brewster' ? (
              <label className="block space-y-1">
                <div className="flex justify-between text-xs"><span>{activeExp.id === 'g6_brewster' ? 'زاوية السقوط (θ)' : 'زاوية المحلّل (θ)'}</span><span className="font-mono-num text-amber-400">{simState.opticsAngleDeg}°</span></div>
                <input type="range" min={0} max={90} value={simState.opticsAngleDeg} onChange={(e) => setSimState((p) => ({ ...p, opticsAngleDeg: Number(e.target.value) }))} className="lab-slider w-full" />
              </label>
            ) : (
              <label className="block space-y-1">
                <div className="flex justify-between text-xs"><span>عرض الشق أو البعد (a / d)</span><span className="font-mono-num text-sky-400">{simState.opticsSlitMm} mm</span></div>
                <input type="range" min={0.2} max={1.5} step={0.1} value={simState.opticsSlitMm} onChange={(e) => setSimState((p) => ({ ...p, opticsSlitMm: Number(e.target.value) }))} className="lab-slider w-full" />
              </label>
            )}
          </div>
        )}

        {/* Grade 6 Modern Physics Controls (Photoelectric & Heisenberg) */}
        {activeExp.simMode === 'g6_modern_physics_lab' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <div className="flex justify-between text-xs"><span>طول موجة الضوء الساقط (λ)</span><span className="font-mono-num text-sky-400">{simState.opticsWavelengthNm} nm</span></div>
              <input type="range" min={250} max={650} value={simState.opticsWavelengthNm} onChange={(e) => setSimState((p) => ({ ...p, opticsWavelengthNm: Number(e.target.value) }))} className="lab-slider w-full" />
            </label>
            {activeExp.id === 'g6_heisenberg' ? (
              <label className="block space-y-1">
                <div className="flex justify-between text-xs"><span>عرض شق الموضع (Δx)</span><span className="font-mono-num text-amber-400">{simState.opticsSlitMm.toFixed(1)} mm</span></div>
                <input type="range" min={0.2} max={1.5} step={0.1} value={simState.opticsSlitMm} onChange={(e) => setSimState((p) => ({ ...p, opticsSlitMm: Number(e.target.value) }))} className="lab-slider w-full" />
              </label>
            ) : (
              <label className="block space-y-1">
                <div className="flex justify-between text-xs"><span>جهد الإيقاف (Stopping Voltage)</span><span className="font-mono-num text-sky-400">{simState.stoppingVoltage.toFixed(1)} V</span></div>
                <input type="range" min={0} max={3.0} step={0.1} value={simState.stoppingVoltage} onChange={(e) => setSimState((p) => ({ ...p, stoppingVoltage: Number(e.target.value) }))} className="lab-slider w-full" />
              </label>
            )}
          </div>
        )}

        {/* Grade 6 Electronics Controls */}
        {activeExp.simMode === 'g6_electronics_lab' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex gap-2">
              <button onClick={() => setSimState((p) => ({ ...p, diodeBias: 'forward' }))} className={`flex-1 rounded-xl py-2 text-xs font-bold ${simState.diodeBias === 'forward' ? 'bg-emerald-500 text-slate-950' : 'bg-[#10243f] text-slate-200'}`}>انحياز أمامي (توصيل)</button>
              <button onClick={() => setSimState((p) => ({ ...p, diodeBias: 'reverse' }))} className={`flex-1 rounded-xl py-2 text-xs font-bold ${simState.diodeBias === 'reverse' ? 'bg-red-500 text-white' : 'bg-[#10243f] text-slate-200'}`}>انحياز عكسي (عزل)</button>
            </div>
            <label className="block space-y-1">
              <div className="flex justify-between text-xs"><span>تيار القاعدة (I_B)</span><span className="font-mono-num text-sky-400">{simState.transistorIbUa} µA</span></div>
              <input type="range" min={10} max={120} value={simState.transistorIbUa} onChange={(e) => setSimState((p) => ({ ...p, transistorIbUa: Number(e.target.value) }))} className="lab-slider w-full" />
            </label>
          </div>
        )}

        {/* Grade 6 Atomic Spectra & Laser Controls */}
        {activeExp.simMode === 'g6_spectra_laser_lab' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block space-y-1">
              <div className="flex justify-between text-xs"><span>نسبة الضخ الكهربائي / التهييج</span><span className="font-mono-num text-rose-400">{simState.laserPumpPct}%</span></div>
              <input type="range" min={10} max={100} value={simState.laserPumpPct} onChange={(e) => setSimState((p) => ({ ...p, laserPumpPct: Number(e.target.value) }))} className="lab-slider w-full" />
            </label>
            <div className="flex items-center rounded-xl border border-sky-500/20 bg-[#091525] px-3 py-2 text-xs text-slate-300">
              {activeExp.id === 'g6_laser_principle'
                ? 'ارفع الضخ ≥ 55% لتحقيق التوزيع المعكوس وإطلاق شعاع الليزر المتشاكه.'
                : 'تظهر الخطوط الطيفية المميزة لذرة الهيدروجين (سلسلة بالمر المرئية).'}
            </div>
          </div>
        )}

        {/* Grade 6 Nuclear Decay & Shielding Controls */}
        {activeExp.simMode === 'g6_nuclear_lab' && (
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['none', 'بدون حاجز (1280 CPM)'],
                ['paper', 'حاجز ورقي (يوقف ألفا α)'],
                ['aluminum', 'صفيحة ألومنيوم (يوقف α و β)'],
                ['lead', 'درع رصاص سميك (يضعف γ)'],
              ] as const
            ).map(([shield, lbl]) => (
              <button
                key={shield}
                onClick={() => setSimState((p) => ({ ...p, radiationShield: shield }))}
                className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold transition whitespace-nowrap ${
                  simState.radiationShield === shield ? 'bg-amber-500 text-slate-950' : 'bg-[#10243f] text-slate-200 hover:bg-[#163156]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        )}
      </section>
      )}
    </div>
  );
};
