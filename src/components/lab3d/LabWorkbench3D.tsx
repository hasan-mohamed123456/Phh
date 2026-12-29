import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SimulationMode } from '../../data/experiments';
import {
  createCapacitorLabelTexture,
  createContactShadowTexture,
  createDigitalScreenCanvas,
  createLabMatTexture,
  createLabelPlateTexture,
  drawDigitalScreen,
} from './labTextures';

export interface LabSimState {
  // RC Capacitor (visual reference)
  rcVoltage: number; // V source
  rcResistanceKOhm: number; // kΩ
  rcCapacitanceUf: number; // µF
  rcSwitch: 'charge' | 'off' | 'discharge';
  rcVc: number; // live capacitor voltage
  rcCurrentMa: number; // live current in mA
  rcTime: number;

  // Electrostatics & Electroscope & Coulomb
  chargeMethod: 'friction' | 'contact' | 'induction';
  chargeProgress: number; // 0 to 1
  grounded: boolean;
  rodPolarity: 'positive' | 'negative';
  electroscopeBaseCharge: 'neutral' | 'positive' | 'negative';
  q1Uc: number;
  q2Uc: number;
  distanceCm: number;
  showFieldLines: boolean;

  // Magnetism
  magnetStrength: number; // 0.3 to 1.5
  showIronFilings: boolean;
  barrierType: 'none' | 'hand' | 'cardboard' | 'water';

  // Ohm's Law & Circuits
  circuitMode: 'single' | 'series' | 'parallel' | 'short';
  circuitVoltage: number;
  r1Ohm: number;
  r2Ohm: number;
  switchClosed: boolean;
  wrongAmmeterParallel: boolean;

  // Battery / Lemon cell
  cellType: 'lemon' | 'voltaic';
  acidConcentration: number; // 0.3 to 1.0

  // Power & Safety
  mainsAppliances: { heater: boolean; iron: boolean; washer: boolean; lamp: boolean; fan: boolean };
  fuseLimitA: number;
  fuseBlown: boolean;

  // Electromagnetism / Oersted / Induction / Transformer
  emCurrentA: number;
  emTurns: number;
  emReversed: boolean;
  genType: 'ac' | 'dc';
  genSpeedRpm: number;
  trSourceType: 'ac' | 'dc';
  trN1: number;
  trN2: number;
  trV1: number;
  trEfficiency: number;

  // Energy & Atmosphere
  energySource: 'solar' | 'wind' | 'hydro';
  sunIntensity: number; // 0..100
  windSpeedMs: number; // 0..15
  waterHeadM: number; // 10..100
  altitudeKm: number; // 0..600
  waveType: 'ground' | 'sky' | 'microwave';
  isRunning: boolean;
}

interface LabWorkbench3DProps {
  simMode: SimulationMode;
  simState: LabSimState;
  cameraResetSignal: number;
  zoomSignal: { delta: number; seq: number };
  dragEnabled: boolean;
  isSmartBoard?: boolean;
}

function createCurvedWire(
  points: THREE.Vector3[],
  color: number,
  radius = 0.045
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, 40, radius, 12, false);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.42,
    metalness: 0.08,
    emissive: color,
    emissiveIntensity: 0.14,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

function addBananaJack(parent: THREE.Object3D, x: number, y: number, z: number, color: number) {
  const grp = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.085, 0.095, 0.08, 16),
    new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.15 })
  );
  base.rotation.x = Math.PI / 2;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.06, 0.015, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 })
  );
  ring.position.z = 0.04;
  grp.add(base, ring);
  grp.position.set(x, y, z);
  parent.add(grp);
}

function buildBoxUnit(
  w: number,
  h: number,
  d: number,
  bodyColor: number,
  accentColor = 0x1e293b
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.48, metalness: 0.35 })
  );
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Subtle top bezel
  const trim = new THREE.Mesh(
    new THREE.BoxGeometry(w * 0.96, 0.04, d * 0.96),
    new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.32, metalness: 0.65 })
  );
  trim.position.y = h + 0.015;
  g.add(trim);

  // Rubber feet so unit sits grounded
  const footGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.06, 12);
  const footMat = new THREE.MeshStandardMaterial({ color: 0x0b0f19, roughness: 0.9 });
  [
    [-w / 2 + 0.2, -d / 2 + 0.2],
    [w / 2 - 0.2, -d / 2 + 0.2],
    [-w / 2 + 0.2, d / 2 - 0.2],
    [w / 2 - 0.2, d / 2 - 0.2],
  ].forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(footGeo, footMat);
    foot.position.set(fx, 0.02, fz);
    g.add(foot);
  });

  return g;
}

function createFloatingLabelSprite(
  text: string,
  options?: { bg?: string; border?: string; fg?: string; scale?: number }
): THREE.Sprite {
  const bg = options?.bg ?? 'rgba(7, 17, 32, 0.88)';
  const border = options?.border ?? 'rgba(56, 189, 248, 0.72)';
  const fg = options?.fg ?? '#f8fafc';
  const scaleFactor = options?.scale ?? 1;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const fontSize = 36;
  ctx.font = `bold ${fontSize}px "Cairo", "Tajawal", system-ui, -apple-system, sans-serif`;
  const metrics = ctx.measureText(text);
  const padX = 28;
  const padY = 16;
  const w = Math.max(140, Math.ceil(metrics.width + padX * 2));
  const h = fontSize + padY * 2;
  canvas.width = w;
  canvas.height = h;

  // Draw rounded pill badge
  const r = h / 2;
  ctx.beginPath();
  ctx.moveTo(r, 3);
  ctx.lineTo(w - r, 3);
  ctx.quadraticCurveTo(w - 3, 3, w - 3, r);
  ctx.quadraticCurveTo(w - 3, h - 3, w - r, h - 3);
  ctx.lineTo(r, h - 3);
  ctx.quadraticCurveTo(3, h - 3, 3, r);
  ctx.quadraticCurveTo(3, 3, r, 3);
  ctx.closePath();
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = border;
  ctx.stroke();

  ctx.font = `bold ${fontSize}px "Cairo", "Tajawal", system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';
  ctx.fillText(text, w / 2, h / 2 + 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  const worldH = 0.42 * scaleFactor;
  const worldW = worldH * (w / h);
  sprite.scale.set(worldW, worldH, 1);
  sprite.renderOrder = 20;
  return sprite;
}

function addToolLabel(
  parent: THREE.Object3D,
  text: string,
  x: number,
  y: number,
  z: number,
  options?: { bg?: string; border?: string; fg?: string; scale?: number }
): THREE.Sprite {
  const s = createFloatingLabelSprite(text, options);
  s.position.set(x, y, z);
  parent.add(s);
  return s;
}

function createLemonPeelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#eab308');
  grad.addColorStop(0.18, '#facc15');
  grad.addColorStop(0.5, '#fde047');
  grad.addColorStop(0.82, '#facc15');
  grad.addColorStop(1, '#ca8a04');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle citrus dimples/pores
  for (let i = 0; i < 650; i++) {
    const px = Math.random() * 256;
    const py = Math.random() * 256;
    const rad = 0.8 + Math.random() * 1.8;
    ctx.fillStyle = Math.random() > 0.45 ? 'rgba(202, 138, 4, 0.24)' : 'rgba(254, 249, 195, 0.35)';
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPaperclipMesh(material: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const pts: THREE.Vector3[] = [];
  // Elongated double-loop bent paperclip wire
  const addArc = (cx: number, cy: number, r: number, a0: number, a1: number, segs = 10) => {
    for (let i = 0; i <= segs; i++) {
      const a = a0 + ((a1 - a0) * i) / segs;
      pts.push(new THREE.Vector3(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0));
    }
  };
  pts.push(new THREE.Vector3(-0.075, -0.05, 0));
  pts.push(new THREE.Vector3(-0.075, 0.16, 0));
  addArc(0, 0.16, 0.075, Math.PI, 0, 10);
  pts.push(new THREE.Vector3(0.075, -0.17, 0));
  addArc(0.01, -0.17, 0.065, 0, -Math.PI, 10);
  pts.push(new THREE.Vector3(-0.055, 0.09, 0));
  addArc(0, 0.09, 0.055, Math.PI, 0, 8);
  pts.push(new THREE.Vector3(0.055, -0.09, 0));

  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, 36, 0.014, 6, false);
  const mesh = new THREE.Mesh(geo, material);
  g.add(mesh);
  return g;
}

export const LabWorkbench3D: React.FC<LabWorkbench3DProps> = ({
  simMode,
  simState,
  cameraResetSignal,
  zoomSignal,
  dragEnabled,
  isSmartBoard = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const simStateRef = useRef<LabSimState>(simState);
  const simModeRef = useRef<SimulationMode>(simMode);
  const dragEnabledRef = useRef<boolean>(dragEnabled);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    simStateRef.current = simState;
  }, [simState]);

  useEffect(() => {
    simModeRef.current = simMode;
  }, [simMode]);

  useEffect(() => {
    dragEnabledRef.current = dragEnabled;
  }, [dragEnabled]);

  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const rebuildSceneRef = useRef<((mode: SimulationMode) => void) | null>(null);

  // Trigger camera reset smoothly
  useEffect(() => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(0, 5.2, 8.8);
      controlsRef.current.target.set(0, 0.45, 0);
      controlsRef.current.update();
    }
  }, [cameraResetSignal]);

  // Zoom button actions
  useEffect(() => {
    if (!zoomSignal.seq || !cameraRef.current || !controlsRef.current) return;
    const cam = cameraRef.current;
    const dir = new THREE.Vector3().subVectors(cam.position, controlsRef.current.target);
    const len = dir.length();
    const nextLen = THREE.MathUtils.clamp(len + zoomSignal.delta, 3.8, 16);
    dir.normalize().multiplyScalar(nextLen);
    cam.position.copy(controlsRef.current.target).add(dir);
    controlsRef.current.update();
  }, [zoomSignal]);

  // Rebuild apparatus when simulation mode changes
  useEffect(() => {
    if (rebuildSceneRef.current) {
      rebuildSceneRef.current(simMode);
    }
  }, [simMode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Detect software WebGL cleanly
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x071120);
    scene.fog = new THREE.FogExp2(0x071120, 0.032);

    // Studio environment reflection via PMREM RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      100
    );
    camera.position.set(0, 5.2, 8.8);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2.08;
    controls.minPolarAngle = 0.18;
    controls.minDistance = 3.8;
    controls.maxDistance = 16;
    controls.target.set(0, 0.45, 0);
    controls.update();
    controlsRef.current = controls;

    // 3-Point Warm/Cool Studio Lab Lighting
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0f172a, 0.72);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.85);
    keyLight.position.set(6.5, 11, 7.5);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 2048;
      keyLight.shadow.mapSize.height = 2048;
      keyLight.shadow.camera.left = -7;
      keyLight.shadow.camera.right = 7;
      keyLight.shadow.camera.top = 7;
      keyLight.shadow.camera.bottom = -7;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rimLight.position.set(-7, 6, -6);
    scene.add(rimLight);

    // Permanent Lab Workbench Table & Blue Gridded Cutting Mat (from reference photo!)
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const tableGroup = new THREE.Group();
    const tableSlab = new THREE.Mesh(
      new THREE.BoxGeometry(11.4, 0.42, 6.8),
      new THREE.MeshStandardMaterial({ color: 0x111e33, roughness: 0.62, metalness: 0.28 })
    );
    tableSlab.position.y = -0.22;
    tableSlab.receiveShadow = true;
    tableGroup.add(tableSlab);

    const matTex = createLabMatTexture();
    matTex.anisotropy = maxAniso;
    const matPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(10.6, 6.0),
      new THREE.MeshStandardMaterial({
        map: matTex,
        roughness: 0.56,
        metalness: 0.06,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    matPlane.rotation.x = -Math.PI / 2;
    matPlane.position.y = 0.002;
    matPlane.receiveShadow = true;
    tableGroup.add(matPlane);

    // Subtle metallic trim rail
    const railMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.28 });
    const frontRail = new THREE.Mesh(new THREE.BoxGeometry(11.48, 0.08, 0.08), railMat);
    frontRail.position.set(0, -0.02, 3.4);
    const backRail = frontRail.clone();
    backRail.position.z = -3.4;
    tableGroup.add(frontRail, backRail);

    // Ambient dark floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.MeshStandardMaterial({ color: 0x050b16, roughness: 0.92 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.6;
    scene.add(floor);

    // Table legs
    const legGeo = new THREE.CylinderGeometry(0.14, 0.12, 1.4, 16);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.35 });
    [
      [-5.1, -2.8],
      [5.1, -2.8],
      [-5.1, 2.8],
      [5.1, 2.8],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(lx, -1.0, lz);
      tableGroup.add(leg);
    });
    scene.add(tableGroup);

    const shadowTex = createContactShadowTexture();

    // Dynamic apparatus group rebuilt per experiment
    const appGroup = new THREE.Group();
    scene.add(appGroup);

    // References to live-animated objects inside the active apparatus
    let draggableObjects: THREE.Object3D[] = [];
    const screens: {
      ctx: CanvasRenderingContext2D;
      texture: THREE.CanvasTexture;
      kind: 'psu' | 'voltmeter' | 'ammeter' | 'galv' | 'resistor' | 'power' | 'tr_out';
    }[] = [];
    const dynamicRefs: {
      switchLever?: THREE.Object3D;
      chargeDots?: { mesh: THREE.Mesh; type: 'e' | 'p'; basePos: THREE.Vector3 }[];
      electronFlow?: {
        mesh: THREE.Mesh;
        curve: THREE.CatmullRomCurve3;
        offset: number;
        speed: number;
        cellTag?: 'lemon' | 'voltaic';
      }[];
      leafLeft?: THREE.Object3D;
      leafRight?: THREE.Object3D;
      rodObj?: THREE.Object3D;
      sphereObj?: THREE.Object3D;
      groundWire?: THREE.Object3D;
      q1Obj?: THREE.Object3D;
      q2Obj?: THREE.Object3D;
      forceArrow1?: THREE.ArrowHelper;
      forceArrow2?: THREE.ArrowHelper;
      fieldLinesGrp?: THREE.Group;
      compassNeedle?: THREE.Object3D;
      filingsGroup?: THREE.Group;
      filingsLabel?: THREE.Sprite;
      magGrp?: THREE.Group;
      handBarrierGrp?: THREE.Group;
      paperclipsGrp?: THREE.Group;
      handFieldLoops?: THREE.Group;
      barrierMesh?: THREE.Mesh;
      cardboardLabel?: THREE.Sprite;
      waterLabel?: THREE.Sprite;
      lemonGrp?: THREE.Group;
      voltaicGrp?: THREE.Group;
      bulbGlow1?: THREE.MeshStandardMaterial;
      bulbLight1?: THREE.PointLight;
      bulbGlow2?: THREE.MeshStandardMaterial;
      bulbLight2?: THREE.PointLight;
      shortWire?: THREE.Object3D;
      shortLabel?: THREE.Sprite;
      fuseWire?: THREE.Mesh;
      rotorCoil?: THREE.Object3D;
      fluxRing?: THREE.Mesh;
      turbineBlades?: THREE.Object3D;
      hydroWheel?: THREE.Object3D;
      solarMat?: THREE.MeshStandardMaterial;
      probeMesh?: THREE.Object3D;
      waveArc?: THREE.Line;
      oscCanvas?: { ctx: CanvasRenderingContext2D; texture: THREE.CanvasTexture };
      capLabelTex?: THREE.CanvasTexture;
    } = {};

    const addShadowDisc = (parent: THREE.Object3D, sx: number, sz: number) => {
      const disc = new THREE.Mesh(
        new THREE.PlaneGeometry(sx, sz),
        new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.55, depthWrite: false })
      );
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 0.01;
      parent.add(disc);
    };

    const disposeGroup = (group: THREE.Group) => {
      group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material?.dispose();
          }
        } else if ((obj as THREE.Sprite).isSprite) {
          const sp = obj as THREE.Sprite;
          sp.material?.map?.dispose();
          sp.material?.dispose();
        }
      });
      group.clear();
      screens.length = 0;
      draggableObjects = [];
      Object.keys(dynamicRefs).forEach((k) => {
        delete dynamicRefs[k as keyof typeof dynamicRefs];
      });
    };

    const buildFlowParticles = (
      curve: THREE.CatmullRomCurve3,
      count = 6,
      color = 0xfef08a,
      cellTag?: 'lemon' | 'voltaic'
    ) => {
      if (!dynamicRefs.electronFlow) dynamicRefs.electronFlow = [];
      const geo = new THREE.SphereGeometry(0.065, 10, 10);
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      });
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(geo, mat);
        appGroup.add(mesh);
        dynamicRefs.electronFlow.push({ mesh, curve, offset: i / count, speed: 0.35, cellTag });
      }
    };

    const buildApparatus = (mode: SimulationMode) => {
      disposeGroup(appGroup);
      const st = simStateRef.current;

      // ────────────────────────────────────────────────
      // 1. RC CAPACITOR (Inspired directly by attached Smartboard photo!)
      // ────────────────────────────────────────────────
      if (mode === 'circuit_rc_visual') {
        // DC Power Supply (back left)
        const psu = buildBoxUnit(2.3, 1.45, 1.35, 0x1f2d42, 0x0f172a);
        psu.position.set(-2.9, 0, -1.25);
        addShadowDisc(psu, 2.8, 1.8);
        const psuScr = createDigitalScreenCanvas();
        const psuScrMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(1.75, 0.72),
          new THREE.MeshBasicMaterial({ map: psuScr.texture })
        );
        psuScrMesh.position.set(0, 0.92, 0.69);
        psu.add(psuScrMesh);
        screens.push({ ctx: psuScr.ctx, texture: psuScr.texture, kind: 'psu' });
        addBananaJack(psu, -0.6, 0.3, 0.69, 0xef4444);
        addBananaJack(psu, 0.6, 0.3, 0.69, 0x111827);
        addToolLabel(psu, 'مجهّز جهد مستمر', 0, 1.88, 0);
        appGroup.add(psu);
        draggableObjects.push(psu);

        // Decade Resistor Box (back center)
        const resBox = buildBoxUnit(1.9, 0.95, 1.15, 0x94a3b8, 0x334155);
        resBox.position.set(-0.2, 0, -1.35);
        addShadowDisc(resBox, 2.3, 1.5);
        const resScr = createDigitalScreenCanvas(320, 120);
        const resScrMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(1.3, 0.45),
          new THREE.MeshBasicMaterial({ map: resScr.texture })
        );
        resScrMesh.position.set(0, 0.62, 0.59);
        resBox.add(resScrMesh);
        screens.push({ ctx: resScr.ctx, texture: resScr.texture, kind: 'resistor' });
        const knob = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.21, 0.16, 20),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
        );
        knob.position.set(0, 1.04, 0);
        resBox.add(knob);
        addBananaJack(resBox, -0.58, 0.25, 0.59, 0xef4444);
        addBananaJack(resBox, 0.58, 0.25, 0.59, 0x2563eb);
        addToolLabel(resBox, 'صندوق مقاومة', 0, 1.5, 0);
        appGroup.add(resBox);
        draggableObjects.push(resBox);

        // Digital Voltmeter (right)
        const vm = buildBoxUnit(2.35, 1.48, 1.35, 0x26354d, 0x0f172a);
        vm.position.set(2.9, 0, -0.95);
        vm.rotation.y = -0.18;
        addShadowDisc(vm, 2.8, 1.8);
        const vmScr = createDigitalScreenCanvas();
        const vmScrMesh = new THREE.Mesh(
          new THREE.PlaneGeometry(1.85, 0.78),
          new THREE.MeshBasicMaterial({ map: vmScr.texture })
        );
        vmScrMesh.position.set(0, 0.92, 0.69);
        vm.add(vmScrMesh);
        screens.push({ ctx: vmScr.ctx, texture: vmScr.texture, kind: 'voltmeter' });
        addBananaJack(vm, -0.62, 0.28, 0.69, 0xef4444);
        addBananaJack(vm, 0.62, 0.28, 0.69, 0x2563eb);
        addToolLabel(vm, 'فولتميتر رقمي', 0, 1.9, 0);
        appGroup.add(vm);
        draggableObjects.push(vm);

        // 3-Way Knife Switch (front left): شحن | فصل | تفريغ
        const swBase = buildBoxUnit(2.35, 0.34, 1.1, 0x3f4e63, 0x1e293b);
        swBase.position.set(-1.3, 0, 1.35);
        addShadowDisc(swBase, 2.6, 1.4);
        [-0.75, 0, 0.75].forEach((px, idx) => {
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.08, 0.28, 16),
            new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.9, roughness: 0.2 })
          );
          post.position.set(px, 0.45, 0);
          swBase.add(post);
          const lbl = new THREE.Mesh(
            new THREE.PlaneGeometry(0.65, 0.22),
            new THREE.MeshBasicMaterial({
              map: createLabelPlateTexture(idx === 0 ? 'شحن' : idx === 1 ? 'فصل' : 'تفريغ', '#0b1d35', '#7dd3fc'),
            })
          );
          lbl.position.set(px, 0.37, 0.4);
          lbl.rotation.x = -Math.PI / 2.2;
          swBase.add(lbl);
        });
        const leverPivot = new THREE.Group();
        leverPivot.position.set(0, 0.5, 0);
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.62, 0.08),
          new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.92, roughness: 0.18 })
        );
        blade.position.y = 0.28;
        const handle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.11, 0.28, 16),
          new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35 })
        );
        handle.rotation.z = Math.PI / 2;
        handle.position.y = 0.62;
        leverPivot.add(blade, handle);
        swBase.add(leverPivot);
        dynamicRefs.switchLever = leverPivot;
        addToolLabel(swBase, 'مفتاح ثلاثي', 0, 1.48, 0, { scale: 0.9 });
        appGroup.add(swBase);
        draggableObjects.push(swBase);

        // Large Teal Electrolytic Capacitor (front center-right)
        const capGrp = new THREE.Group();
        capGrp.position.set(1.05, 0, 1.05);
        addShadowDisc(capGrp, 1.75, 1.75);
        const capLabelTex = createCapacitorLabelTexture(`${st.rcCapacitanceUf} µF`);
        dynamicRefs.capLabelTex = capLabelTex;
        const capBody = new THREE.Mesh(
          new THREE.CylinderGeometry(0.68, 0.68, 1.62, 36),
          new THREE.MeshStandardMaterial({ map: capLabelTex, roughness: 0.36, metalness: 0.15 })
        );
        capBody.position.y = 0.85;
        capBody.castShadow = true;
        capGrp.add(capBody);
        const capTop = new THREE.Mesh(
          new THREE.CylinderGeometry(0.64, 0.66, 0.08, 36),
          new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.92, roughness: 0.18 })
        );
        capTop.position.y = 1.68;
        capGrp.add(capTop);
        // Scored aluminum vent X
        const vent1 = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 0.02, 0.04),
          new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7 })
        );
        vent1.position.y = 1.725;
        const vent2 = vent1.clone();
        vent2.rotation.y = Math.PI / 2;
        capGrp.add(vent1, vent2);
        addToolLabel(capGrp, 'متسعة كهربائية', 0, 2.15, 0);
        appGroup.add(capGrp);
        draggableObjects.push(capGrp);

        // Curved Orange & Blue Jumper Wires matching visual reference
        const w1 = [
          new THREE.Vector3(-3.5, 0.3, -0.56),
          new THREE.Vector3(-3.2, 0.75, 0.4),
          new THREE.Vector3(-2.05, 0.48, 1.35),
        ];
        const w2 = [
          new THREE.Vector3(-2.3, 0.3, -0.56),
          new THREE.Vector3(-1.4, 0.6, -0.1),
          new THREE.Vector3(-0.78, 0.25, -0.76),
        ];
        const w3 = [
          new THREE.Vector3(0.38, 0.25, -0.76),
          new THREE.Vector3(0.55, 0.82, 0.15),
          new THREE.Vector3(0.7, 0.35, 0.65),
        ];
        const w4 = [
          new THREE.Vector3(1.5, 0.3, 0.7),
          new THREE.Vector3(2.0, 0.65, 0.2),
          new THREE.Vector3(2.3, 0.28, -0.25),
        ];
        const w5 = [
          new THREE.Vector3(-0.55, 0.42, 1.35),
          new THREE.Vector3(0.1, 0.48, 1.85),
          new THREE.Vector3(1.05, 0.18, 1.65),
        ];
        const w6 = [
          new THREE.Vector3(1.65, 0.18, 1.25),
          new THREE.Vector3(2.85, 0.32, 1.05),
          new THREE.Vector3(3.5, 0.28, -0.35),
        ];
        [w1, w3, w4].forEach((pts) => {
          appGroup.add(createCurvedWire(pts, 0xef4444, 0.048));
          buildFlowParticles(new THREE.CatmullRomCurve3(pts), 4, 0xfde047);
        });
        [w2, w5, w6].forEach((pts) => appGroup.add(createCurvedWire(pts, 0x2563eb, 0.046)));
      }

      // ────────────────────────────────────────────────
      // 2. ELECTROSTATICS CHARGING (Friction / Contact / Induction)
      // ────────────────────────────────────────────────
      else if (mode === 'electrostatics_charging') {
        const stand = new THREE.Group();
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(0.65, 0.75, 0.18, 28),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.4 })
        );
        base.position.y = 0.09;
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.12, 0.14, 1.6, 20),
          new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.3, metalness: 0.05 })
        );
        post.position.y = 0.9;
        const sphere = new THREE.Mesh(
          new THREE.SphereGeometry(0.88, 36, 36),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.92, roughness: 0.16 })
        );
        sphere.position.y = 2.15;
        sphere.castShadow = true;
        stand.add(base, post, sphere);
        stand.position.set(0.9, 0, 0);
        addShadowDisc(stand, 2.2, 2.2);
        addToolLabel(stand, 'كرة معدنية معزولة', 0, 3.45, 0);
        appGroup.add(stand);
        dynamicRefs.sphereObj = stand;

        // Charge indicators on sphere
        dynamicRefs.chargeDots = [];
        for (let i = 0; i < 12; i++) {
          const isP = i < 6;
          const phi = Math.acos(1 - (2 * ((i % 6) + 0.5)) / 6);
          const theta = ((i % 6) / 6) * Math.PI * 2;
          const dot = new THREE.Mesh(
            new THREE.SphereGeometry(0.095, 12, 12),
            new THREE.MeshStandardMaterial({
              color: isP ? 0xef4444 : 0x38bdf8,
              emissive: isP ? 0xdc2626 : 0x0284c7,
              emissiveIntensity: 0.85,
            })
          );
          const bx = 0.9 + Math.sin(phi) * Math.cos(theta) * 0.93;
          const by = 2.15 + Math.cos(phi) * 0.93;
          const bz = Math.sin(phi) * Math.sin(theta) * 0.93;
          dot.position.set(bx, by, bz);
          appGroup.add(dot);
          dynamicRefs.chargeDots.push({ mesh: dot, type: isP ? 'p' : 'e', basePos: new THREE.Vector3(bx, by, bz) });
        }

        // Charging rod / balloon
        const rodGrp = new THREE.Group();
        const rodMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.18, 2.6, 24),
          new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35, metalness: 0.25 })
        );
        rodMesh.rotation.z = Math.PI / 2;
        rodMesh.castShadow = true;
        rodGrp.add(rodMesh);
        // Cloth piece at tail
        const cloth = new THREE.Mesh(
          new THREE.BoxGeometry(0.8, 0.55, 0.55),
          new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.92 })
        );
        cloth.position.x = -1.35;
        rodGrp.add(cloth);
        rodGrp.position.set(-2.3, 2.15, 0);
        addToolLabel(rodGrp, 'ساق مشحونة', 0, 0.72, 0, { border: 'rgba(250, 204, 21, 0.8)' });
        appGroup.add(rodGrp);
        dynamicRefs.rodObj = rodGrp;

        // Ground wire (shown when grounded)
        const gwPts = [
          new THREE.Vector3(1.75, 2.15, 0),
          new THREE.Vector3(3.1, 1.4, 0.2),
          new THREE.Vector3(3.6, 0.12, 0.2),
        ];
        const gw = createCurvedWire(gwPts, 0x10b981, 0.045);
        appGroup.add(gw);
        dynamicRefs.groundWire = gw;

        const gndPlate = new THREE.Mesh(
          new THREE.CylinderGeometry(0.55, 0.55, 0.1, 24),
          new THREE.MeshStandardMaterial({ color: 0x059669, metalness: 0.7, roughness: 0.3 })
        );
        gndPlate.position.set(3.6, 0.05, 0.2);
        appGroup.add(gndPlate);
        addToolLabel(appGroup, 'تأريض', 3.6, 0.62, 0.2, { border: 'rgba(16, 185, 129, 0.85)', scale: 0.88 });
      }

      // ────────────────────────────────────────────────
      // 3. ELECTROSCOPE (Gold-Leaf Jar)
      // ────────────────────────────────────────────────
      else if (mode === 'electroscope_lab') {
        const esGrp = new THREE.Group();
        addShadowDisc(esGrp, 2.6, 2.6);
        // Wood/metal base
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(1.15, 1.25, 0.26, 32),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.35 })
        );
        base.position.y = 0.13;
        esGrp.add(base);
        // Glass cylinder (transparent, depthWrite: false)
        const glass = new THREE.Mesh(
          new THREE.CylinderGeometry(1.02, 1.02, 2.15, 32, 1, false),
          new THREE.MeshPhysicalMaterial({
            color: 0xe0f2fe,
            transparent: true,
            opacity: 0.24,
            roughness: 0.08,
            metalness: 0.05,
            depthWrite: false,
          })
        );
        glass.position.y = 1.32;
        glass.renderOrder = 2;
        esGrp.add(glass);
        // Cork stopper
        const cork = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.38, 0.35, 24),
          new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.92 })
        );
        cork.position.y = 2.45;
        esGrp.add(cork);
        // Brass stem
        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.06, 2.15, 16),
          new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.94, roughness: 0.18 })
        );
        stem.position.y = 2.05;
        esGrp.add(stem);
        // Top brass disc
        const disc = new THREE.Mesh(
          new THREE.CylinderGeometry(0.85, 0.85, 0.12, 32),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.95, roughness: 0.16 })
        );
        disc.position.y = 3.12;
        disc.castShadow = true;
        esGrp.add(disc);
        // Gold leaves
        const leafMat = new THREE.MeshStandardMaterial({ color: 0xfde047, metalness: 0.95, roughness: 0.15, side: THREE.DoubleSide });
        const leafL = new THREE.Group();
        leafL.position.set(-0.04, 1.48, 0);
        const lmL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.95, 0.22), leafMat);
        lmL.position.y = -0.46;
        leafL.add(lmL);
        const leafR = new THREE.Group();
        leafR.position.set(0.04, 1.48, 0);
        const lmR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.95, 0.22), leafMat);
        lmR.position.y = -0.46;
        leafR.add(lmR);
        esGrp.add(leafL, leafR);
        dynamicRefs.leafLeft = leafL;
        dynamicRefs.leafRight = leafR;
        addToolLabel(esGrp, 'كشاف كهربائي', 0, 3.62, 0);
        addToolLabel(esGrp, 'ورقتا ذهب', 1.55, 1.15, 0.2, { border: 'rgba(250, 204, 21, 0.8)', scale: 0.85 });
        appGroup.add(esGrp);

        // Approach rod
        const rodGrp = new THREE.Group();
        const rod = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.14, 2.2, 20),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.3, metalness: 0.2 })
        );
        rod.rotation.z = Math.PI / 2;
        rodGrp.add(rod);
        addToolLabel(rodGrp, 'ساق مشحونة', 0, 0.52, 0, { scale: 0.88 });
        rodGrp.position.set(-2.5, 3.65, 0);
        appGroup.add(rodGrp);
        dynamicRefs.rodObj = rodGrp;

        // Ground wire
        const gw = createCurvedWire(
          [new THREE.Vector3(0.8, 3.12, 0), new THREE.Vector3(2.4, 2.2, 0), new THREE.Vector3(2.9, 0.08, 0)],
          0x10b981,
          0.042
        );
        appGroup.add(gw);
        dynamicRefs.groundWire = gw;
        addToolLabel(appGroup, 'سلك تأريض', 2.9, 0.65, 0, { border: 'rgba(16, 185, 129, 0.85)', scale: 0.85 });
      }

      // ────────────────────────────────────────────────
      // 4. COULOMB'S LAW & ELECTRIC FIELD
      // ────────────────────────────────────────────────
      else if (mode === 'coulomb_lab') {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(8.4, 0.12, 0.6),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.35 })
        );
        rail.position.y = 0.06;
        appGroup.add(rail);

        const makeCharge = (color: number) => {
          const g = new THREE.Group();
          const stP = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.08, 1.5, 16),
            new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4 })
          );
          stP.position.y = 0.85;
          const sp = new THREE.Mesh(
            new THREE.SphereGeometry(0.55, 32, 32),
            new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.25, roughness: 0.25, metalness: 0.25 })
          );
          sp.position.y = 1.75;
          sp.castShadow = true;
          g.add(stP, sp);
          return g;
        };

        const q1 = makeCharge(0xef4444);
        addToolLabel(q1, 'الشحنة q₁', 0, 2.7, 0, { border: 'rgba(239, 68, 68, 0.85)' });
        const q2 = makeCharge(0x0ea5e9);
        addToolLabel(q2, 'الشحنة q₂', 0, 2.7, 0, { border: 'rgba(14, 165, 233, 0.85)' });
        appGroup.add(q1, q2);
        dynamicRefs.q1Obj = q1;
        dynamicRefs.q2Obj = q2;

        const a1 = new THREE.ArrowHelper(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(-1.5, 1.75, 0), 1.2, 0xfacc15, 0.25, 0.18);
        const a2 = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(1.5, 1.75, 0), 1.2, 0xfacc15, 0.25, 0.18);
        appGroup.add(a1, a2);
        dynamicRefs.forceArrow1 = a1;
        dynamicRefs.forceArrow2 = a2;

        const flGrp = new THREE.Group();
        appGroup.add(flGrp);
        dynamicRefs.fieldLinesGrp = flGrp;
      }

      // ────────────────────────────────────────────────
      // 5. MAGNETISM FIELD & IRON FILINGS
      // ────────────────────────────────────────────────
      else if (mode === 'magnetism_field') {
        const magGrp = new THREE.Group();
        const north = new THREE.Mesh(
          new THREE.BoxGeometry(1.75, 0.55, 0.85),
          new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35, metalness: 0.25 })
        );
        north.position.set(-0.88, 0.35, 0);
        north.castShadow = true;
        const south = new THREE.Mesh(
          new THREE.BoxGeometry(1.75, 0.55, 0.85),
          new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35, metalness: 0.25 })
        );
        south.position.set(0.88, 0.35, 0);
        south.castShadow = true;
        const nLbl = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshBasicMaterial({ map: createLabelPlateTexture('N', '#ef4444', '#fff') }));
        nLbl.position.set(-1.35, 0.64, 0);
        nLbl.rotation.x = -Math.PI / 2;
        const sLbl = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshBasicMaterial({ map: createLabelPlateTexture('S', '#2563eb', '#fff') }));
        sLbl.position.set(1.35, 0.64, 0);
        sLbl.rotation.x = -Math.PI / 2;
        magGrp.add(north, south, nLbl, sLbl);
        addShadowDisc(magGrp, 4.4, 1.8);
        addToolLabel(magGrp, 'مغناطيس ساق', 0, 1.12, 0);
        appGroup.add(magGrp);
        dynamicRefs.magGrp = magGrp;

        // Dipole magnetic field loops
        const loops = new THREE.Group();
        for (let i = 1; i <= 4; i++) {
          const r = 0.8 + i * 0.52;
          const pts: THREE.Vector3[] = [];
          for (let a = 0; a <= 36; a++) {
            const ang = (a / 36) * Math.PI;
            pts.push(new THREE.Vector3(Math.cos(ang) * (1.2 + r * 0.8), 0.38, Math.sin(ang) * r));
          }
          const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
          const lineMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72 });
          const l1 = new THREE.Line(lineGeo, lineMat);
          const l2 = l1.clone();
          l2.scale.z = -1;
          loops.add(l1, l2);
        }
        appGroup.add(loops);
        dynamicRefs.fieldLinesGrp = loops;

        // Vertical magnetic field loops penetrating through the human hand (for ch2_field_through_body)
        const handLoops = new THREE.Group();
        for (let i = -2; i <= 2; i++) {
          const pts: THREE.Vector3[] = [];
          for (let s = 0; s <= 24; s++) {
            const t = s / 24;
            const y = 2.15 - t * 1.65;
            const bulge = Math.sin(t * Math.PI) * 0.38;
            pts.push(new THREE.Vector3(i * 0.62 + (i >= 0 ? bulge : -bulge), y, Math.sin(t * Math.PI) * 0.2));
          }
          const g = new THREE.BufferGeometry().setFromPoints(pts);
          const mat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.78 });
          handLoops.add(new THREE.Line(g, mat));
        }
        handLoops.visible = false;
        appGroup.add(handLoops);
        dynamicRefs.handFieldLoops = handLoops;

        // Realistic 3D Human Hand Barrier (palm + wrist + cuff + 4 curved fingers + thumb)
        const handGrp = new THREE.Group();
        const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6b593, roughness: 0.68, metalness: 0.02 });
        const nailMat = new THREE.MeshStandardMaterial({ color: 0xfde8dc, roughness: 0.38, metalness: 0.05 });
        const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.86, metalness: 0.05 });

        // Palm body (slightly arched, horizontal, palm facing down toward paperclips)
        const palm = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.36, 1.95), skinMat);
        palm.position.set(0.1, 1.62, 0);
        palm.castShadow = true;
        palm.receiveShadow = true;
        handGrp.add(palm);

        // Rounded palm edge cushions
        const palmFront = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.48, 16), skinMat);
        palmFront.rotation.z = Math.PI / 2;
        palmFront.position.set(0.1, 1.62, 0.96);
        const palmBack = palmFront.clone();
        palmBack.position.z = -0.96;
        handGrp.add(palmFront, palmBack);

        // Wrist & Sleeve cuff entering from right side
        const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.62, 1.45, 20), skinMat);
        wrist.rotation.z = Math.PI / 2;
        wrist.scale.set(0.58, 1, 1.15);
        wrist.position.set(1.9, 1.68, 0);
        wrist.castShadow = true;
        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 1.05, 20), sleeveMat);
        cuff.rotation.z = Math.PI / 2;
        cuff.scale.set(0.65, 1, 1.2);
        cuff.position.set(2.95, 1.72, 0);
        cuff.castShadow = true;
        handGrp.add(wrist, cuff);

        // Four slightly curved fingers extending left
        const fingerSpecs = [
          { z: -0.68, len: 1.05, r: 0.155 }, // pinky
          { z: -0.24, len: 1.32, r: 0.17 },  // ring
          { z: 0.22, len: 1.42, r: 0.175 },  // middle
          { z: 0.68, len: 1.26, r: 0.17 },   // index
        ];
        fingerSpecs.forEach((fs) => {
          const f1 = new THREE.Mesh(new THREE.CapsuleGeometry(fs.r, fs.len * 0.56, 6, 12), skinMat);
          f1.rotation.z = Math.PI / 2 + 0.08;
          f1.position.set(-1.12 - fs.len * 0.24, 1.6, fs.z);
          f1.castShadow = true;
          const f2 = new THREE.Mesh(new THREE.CapsuleGeometry(fs.r * 0.88, fs.len * 0.4, 6, 12), skinMat);
          f2.rotation.z = Math.PI / 2 + 0.24;
          f2.position.set(-1.12 - fs.len * 0.68, 1.48, fs.z);
          f2.castShadow = true;
          const nail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, fs.r * 1.1), nailMat);
          nail.position.set(-1.12 - fs.len * 0.82, 1.56, fs.z);
          handGrp.add(f1, f2, nail);
        });

        // Thumb angled outward on front side (+Z)
        const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.85, 6, 12), skinMat);
        thumb.rotation.set(0.32, 0.45, Math.PI / 2 + 0.14);
        thumb.position.set(-0.35, 1.54, 1.32);
        thumb.castShadow = true;
        handGrp.add(thumb);

        addToolLabel(handGrp, 'يد الإنسان (حاجز)', 1.95, 2.38, 0, {
          bg: 'rgba(120, 53, 15, 0.9)',
          border: 'rgba(251, 191, 36, 0.85)',
        });
        handGrp.visible = false;
        appGroup.add(handGrp);
        dynamicRefs.handBarrierGrp = handGrp;

        // Steel paperclips attracted underneath the palm (Figure 18, p40)
        const clipsGrp = new THREE.Group();
        const clipMat = new THREE.MeshStandardMaterial({
          color: 0xdbeafe,
          metalness: 0.94,
          roughness: 0.18,
        });
        const clipPositions: [number, number, number, number, number][] = [
          [-1.05, 1.24, -0.15, 0.1, 0.4],
          [-0.85, 0.92, 0.12, -0.2, -0.6],
          [-0.65, 1.22, 0.35, 0.25, 0.9],
          [-0.55, 0.68, -0.08, -0.1, 0.2],
          [-0.35, 1.24, -0.32, 0.15, 1.1],
          [-0.15, 0.95, 0.05, -0.15, -0.4],
          [0.05, 1.25, 0.28, 0.2, 0.7],
          [0.12, 0.62, -0.18, 0.08, 1.5],
          [0.28, 1.22, -0.25, -0.2, 0.3],
          [0.48, 0.92, 0.15, 0.18, -0.8],
          [0.65, 1.24, 0.02, -0.12, 0.5],
          [0.85, 1.18, -0.32, 0.22, 1.2],
          [0.75, 0.72, 0.22, -0.14, -0.5],
          [-0.25, 0.42, 0.04, 0.15, 0.8],
          [0.32, 0.4, -0.05, -0.12, -0.3],
          [1.02, 1.21, 0.2, 0.16, 0.6],
        ];
        clipPositions.forEach(([x, y, z, rz, ry]) => {
          const cp = createPaperclipMesh(clipMat);
          cp.position.set(x, y, z);
          cp.rotation.set(0.12, ry, rz);
          cp.scale.setScalar(1.18);
          cp.userData.baseY = y;
          clipsGrp.add(cp);
        });
        addToolLabel(clipsGrp, 'مثبتات ورق فولاذية', 0, 0.12, 1.05, {
          border: 'rgba(148, 163, 184, 0.85)',
          scale: 0.9,
        });
        clipsGrp.visible = false;
        appGroup.add(clipsGrp);
        dynamicRefs.paperclipsGrp = clipsGrp;

        // Iron filings particles
        const fGrp = new THREE.Group();
        const filingGeo = new THREE.BoxGeometry(0.18, 0.025, 0.03);
        const filingMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.35 });
        for (let x = -3.8; x <= 3.8; x += 0.58) {
          for (let z = -2.2; z <= 2.2; z += 0.58) {
            if (Math.abs(x) < 1.8 && Math.abs(z) < 0.6) continue;
            const m = new THREE.Mesh(filingGeo, filingMat);
            const dx1 = x + 1.4, dz1 = z;
            const r1 = Math.pow(dx1 * dx1 + dz1 * dz1 + 0.15, 1.5);
            const dx2 = x - 1.4, dz2 = z;
            const r2 = Math.pow(dx2 * dx2 + dz2 * dz2 + 0.15, 1.5);
            const bx = dx1 / r1 - dx2 / r2;
            const bz = dz1 / r1 - dz2 / r2;
            m.position.set(x, 0.05, z);
            m.rotation.y = -Math.atan2(bz, bx);
            fGrp.add(m);
          }
        }
        const filingsLbl = addToolLabel(fGrp, 'برادة حديد', -3.0, 0.52, -1.6, {
          border: 'rgba(148, 163, 184, 0.8)',
          scale: 0.85,
        });
        dynamicRefs.filingsLabel = filingsLbl;
        appGroup.add(fGrp);
        dynamicRefs.filingsGroup = fGrp;

        // Compass needle
        const cBase = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.48, 0.12, 24),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.3 })
        );
        cBase.position.set(0, 0.08, 1.9);
        const needle = new THREE.Group();
        needle.position.set(0, 0.2, 1.9);
        const nTip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.36, 8), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
        nTip.rotation.z = -Math.PI / 2;
        nTip.position.x = 0.18;
        const sTip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.36, 8), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
        sTip.rotation.z = Math.PI / 2;
        sTip.position.x = -0.18;
        needle.add(nTip, sTip);
        appGroup.add(cBase, needle);
        addToolLabel(appGroup, 'بوصلة', 0, 0.65, 1.9, { scale: 0.82 });
        dynamicRefs.compassNeedle = needle;

        // Optional barrier (cardboard or water tank)
        const barrier = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 1.6, 3.2),
          new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85, transparent: true, opacity: 0.8 })
        );
        barrier.position.set(0, 0.82, 0.9);
        barrier.visible = false;
        appGroup.add(barrier);
        dynamicRefs.barrierMesh = barrier;

        const cbLbl = addToolLabel(appGroup, 'حاجز: كارتون', 0, 2.02, 0.9, {
          bg: 'rgba(120, 53, 15, 0.9)',
          border: 'rgba(245, 158, 11, 0.85)',
        });
        cbLbl.visible = false;
        dynamicRefs.cardboardLabel = cbLbl;

        const wLbl = addToolLabel(appGroup, 'حاجز: ماء', 0, 2.02, 0.9, {
          bg: 'rgba(12, 74, 110, 0.9)',
          border: 'rgba(56, 189, 248, 0.85)',
        });
        wLbl.visible = false;
        dynamicRefs.waterLabel = wLbl;
      }

      // ────────────────────────────────────────────────
      // 6. OHM'S LAW & SERIES / PARALLEL / SHORT CIRCUIT
      // ────────────────────────────────────────────────
      else if (mode === 'circuit_ohms_law') {
        // Battery
        const psu = buildBoxUnit(2.1, 1.35, 1.25, 0x1e2d44, 0x0f172a);
        psu.position.set(-2.9, 0, 0.2);
        const psuScr = createDigitalScreenCanvas();
        const pm = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.68), new THREE.MeshBasicMaterial({ map: psuScr.texture }));
        pm.position.set(0, 0.86, 0.64);
        psu.add(pm);
        screens.push({ ctx: psuScr.ctx, texture: psuScr.texture, kind: 'psu' });
        addToolLabel(psu, 'بطارية / مجهّز جهد', 0, 1.82, 0);
        appGroup.add(psu);

        // Ammeter (top center)
        const amm = buildBoxUnit(1.9, 1.15, 1.1, 0x1e3a5f, 0x0f172a);
        amm.position.set(-0.2, 0, -1.35);
        const ammScr = createDigitalScreenCanvas();
        const am = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.62), new THREE.MeshBasicMaterial({ map: ammScr.texture }));
        am.position.set(0, 0.72, 0.56);
        amm.add(am);
        screens.push({ ctx: ammScr.ctx, texture: ammScr.texture, kind: 'ammeter' });
        addToolLabel(amm, 'أميتر (توالي)', 0, 1.62, 0, { border: 'rgba(251, 191, 36, 0.85)' });
        appGroup.add(amm);

        // Voltmeter (right)
        const vm = buildBoxUnit(1.95, 1.2, 1.1, 0x26354d, 0x0f172a);
        vm.position.set(2.85, 0, -0.45);
        const vmScr = createDigitalScreenCanvas();
        const vmm = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.65), new THREE.MeshBasicMaterial({ map: vmScr.texture }));
        vmm.position.set(0, 0.76, 0.56);
        vm.add(vmm);
        screens.push({ ctx: vmScr.ctx, texture: vmScr.texture, kind: 'voltmeter' });
        addToolLabel(vm, 'فولتميتر (توازي)', 0, 1.68, 0);
        appGroup.add(vm);

        // Two Glowing Bulbs / Resistors on sockets
        const makeBulb = (x: number, z: number) => {
          const g = new THREE.Group();
          const sock = new THREE.Mesh(
            new THREE.CylinderGeometry(0.42, 0.48, 0.36, 20),
            new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.3 })
          );
          sock.position.y = 0.18;
          const mat = new THREE.MeshStandardMaterial({
            color: 0xfef3c7,
            emissive: 0xfbbf24,
            emissiveIntensity: 0.1,
            roughness: 0.15,
            transparent: true,
            opacity: 0.92,
          });
          const glass = new THREE.Mesh(new THREE.SphereGeometry(0.48, 28, 28), mat);
          glass.position.y = 0.76;
          const light = new THREE.PointLight(0xfbbf24, 0, 5);
          light.position.y = 0.85;
          g.add(sock, glass, light);
          g.position.set(x, 0, z);
          appGroup.add(g);
          return { mat, light };
        };

        const b1 = makeBulb(-0.6, 1.15);
        const b2 = makeBulb(1.15, 1.15);
        addToolLabel(appGroup, 'مصباح 1 (R₁)', -0.6, 1.62, 1.15, { scale: 0.85 });
        addToolLabel(appGroup, 'مصباح 2 (R₂)', 1.15, 1.62, 1.15, { scale: 0.85 });
        dynamicRefs.bulbGlow1 = b1.mat;
        dynamicRefs.bulbLight1 = b1.light;
        dynamicRefs.bulbGlow2 = b2.mat;
        dynamicRefs.bulbLight2 = b2.light;

        // Main loop wires with animated electrons
        const loop1 = [
          new THREE.Vector3(-2.3, 0.35, -0.4),
          new THREE.Vector3(-1.5, 0.55, -1.2),
          new THREE.Vector3(-1.1, 0.35, -1.35),
        ];
        const loop2 = [
          new THREE.Vector3(0.75, 0.35, -1.35),
          new THREE.Vector3(1.5, 0.55, 0.2),
          new THREE.Vector3(1.15, 0.35, 1.15),
        ];
        const loop3 = [
          new THREE.Vector3(-0.6, 0.35, 1.15),
          new THREE.Vector3(-1.9, 0.45, 1.25),
          new THREE.Vector3(-2.6, 0.3, 0.8),
        ];
        [loop1, loop2].forEach((pts) => {
          appGroup.add(createCurvedWire(pts, 0xef4444, 0.046));
          buildFlowParticles(new THREE.CatmullRomCurve3(pts), 4, 0xfde047);
        });
        appGroup.add(createCurvedWire(loop3, 0x2563eb, 0.046));
        buildFlowParticles(new THREE.CatmullRomCurve3(loop3), 4, 0x93c5fd);
        appGroup.add(createCurvedWire([new THREE.Vector3(1.15, 0.35, 0.85), new THREE.Vector3(2.2, 0.35, -0.2)], 0x2563eb, 0.038));

        // Short-circuit bypass thick wire across bulb 1
        const sw = createCurvedWire(
          [new THREE.Vector3(-1.15, 0.35, 1.15), new THREE.Vector3(-0.6, 0.25, 1.95), new THREE.Vector3(-0.05, 0.35, 1.15)],
          0xef4444,
          0.068
        );
        sw.visible = false;
        appGroup.add(sw);
        dynamicRefs.shortWire = sw;
        const swLbl = addToolLabel(appGroup, 'سلك قصر', -0.6, 0.6, 2.15, {
          bg: 'rgba(127, 29, 29, 0.92)',
          border: 'rgba(239, 68, 68, 0.9)',
          scale: 0.82,
        });
        swLbl.visible = false;
        dynamicRefs.shortLabel = swLbl;
      }

      // ────────────────────────────────────────────────
      // 7. LEMON BATTERY & SIMPLE VOLTAIC CELL
      // ────────────────────────────────────────────────
      else if (mode === 'battery_lemon_cell') {
        // ─── A) Authentic 3D Lemon Battery (Figure 2, p81) ───
        const lemonGrp = new THREE.Group();
        lemonGrp.position.set(-1.35, 0, 0);
        addShadowDisc(lemonGrp, 2.8, 1.9);

        // Lathe profile for organic citrus lemon shape with pinched tips
        const lemonProfile: THREE.Vector2[] = [];
        for (let i = 0; i <= 24; i++) {
          const t = i / 24; // 0 = bottom tip, 1 = top tip
          const angle = t * Math.PI;
          const sinA = Math.sin(angle);
          const nipple = Math.pow(Math.max(0, 1 - Math.abs(t - 0.5) * 2), 6) * 0; // base smooth
          const pinch = t < 0.08 || t > 0.92 ? 0.14 * Math.sin(Math.min(t, 1 - t) / 0.08 * (Math.PI / 2)) : 0;
          const r = Math.max(0.015, Math.pow(sinA, 0.78) * 0.86 + pinch * 0.15 + nipple);
          const y = (t - 0.5) * 2.55;
          lemonProfile.push(new THREE.Vector2(r, y));
        }
        const lemonGeo = new THREE.LatheGeometry(lemonProfile, 36);
        const lemonTex = createLemonPeelTexture();
        const lemonMat = new THREE.MeshStandardMaterial({
          map: lemonTex,
          color: 0xfef08a,
          roughness: 0.56,
          metalness: 0.02,
          bumpMap: lemonTex,
          bumpScale: 0.035,
        });
        const lemonBody = new THREE.Mesh(lemonGeo, lemonMat);
        lemonBody.rotation.z = Math.PI / 2;
        lemonBody.position.y = 0.86;
        lemonBody.castShadow = true;
        lemonBody.receiveShadow = true;
        lemonGrp.add(lemonBody);

        // Small woody citrus stem & two glossy green leaves on the right tip
        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.06, 0.28, 10),
          new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.85 })
        );
        stem.position.set(1.28, 0.92, 0);
        stem.rotation.z = -Math.PI / 2.2;
        lemonGrp.add(stem);

        const leafShape = new THREE.Shape();
        leafShape.moveTo(0, 0);
        leafShape.quadraticCurveTo(0.28, 0.26, 0.65, 0.02);
        leafShape.quadraticCurveTo(0.28, -0.22, 0, 0);
        const leafGeo = new THREE.ShapeGeometry(leafShape, 12);
        const leafMat = new THREE.MeshStandardMaterial({
          color: 0x16a34a,
          roughness: 0.45,
          metalness: 0.05,
          side: THREE.DoubleSide,
        });
        const leaf1 = new THREE.Mesh(leafGeo, leafMat);
        leaf1.position.set(1.3, 0.96, 0.02);
        leaf1.rotation.set(-0.55, 0.35, 0.62);
        const leaf2 = new THREE.Mesh(leafGeo, leafMat);
        leaf2.position.set(1.3, 0.94, -0.02);
        leaf2.rotation.set(0.45, -0.45, 0.95);
        leaf2.scale.setScalar(0.75);
        lemonGrp.add(leaf1, leaf2);

        // Copper strip / plate (+) inserted into left half of lemon
        const lemonCu = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 1.15, 0.07),
          new THREE.MeshStandardMaterial({ color: 0xc2410c, metalness: 0.92, roughness: 0.22 })
        );
        lemonCu.position.set(-0.48, 1.55, 0.02);
        lemonCu.rotation.z = 0.14;
        lemonCu.castShadow = true;
        lemonGrp.add(lemonCu);

        // Galvanized zinc-iron nail (−) with flat circular head inserted into right half
        const nailMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.94, roughness: 0.2 });
        const nailShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.032, 1.18, 16), nailMat);
        nailShaft.position.set(0.5, 1.52, 0.02);
        nailShaft.rotation.z = -0.14;
        nailShaft.castShadow = true;
        const nailHead = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 18), nailMat);
        nailHead.position.set(0.58, 2.08, 0.02);
        nailHead.rotation.z = -0.14;
        lemonGrp.add(nailShaft, nailHead);

        // Curved red (+) and blue (−) jumper wires from lemon electrodes to galvanometer
        const lp1 = [
          new THREE.Vector3(-0.56, 2.06, 0.02),
          new THREE.Vector3(1.15, 2.55, -0.45),
          new THREE.Vector3(2.95, 0.6, 0.6),
        ];
        const lp2 = [
          new THREE.Vector3(0.58, 2.06, 0.02),
          new THREE.Vector3(1.85, 1.95, 0.72),
          new THREE.Vector3(4.15, 0.6, 0.6),
        ];
        lemonGrp.add(createCurvedWire(lp1, 0xef4444, 0.044));
        lemonGrp.add(createCurvedWire(lp2, 0x2563eb, 0.044));

        // Labels for lemon cell
        addToolLabel(lemonGrp, 'حبة ليمون حامض', 0, 0.15, 1.25, {
          bg: 'rgba(113, 63, 18, 0.92)',
          border: 'rgba(250, 204, 21, 0.9)',
        });
        addToolLabel(lemonGrp, 'نحاس Cu (+)', -0.78, 2.52, 0.05, {
          bg: 'rgba(124, 45, 18, 0.92)',
          border: 'rgba(249, 115, 22, 0.9)',
          scale: 0.85,
        });
        addToolLabel(lemonGrp, 'مسمار خارصين Zn (−)', 0.78, 2.52, 0.05, {
          border: 'rgba(148, 163, 184, 0.9)',
          scale: 0.85,
        });

        appGroup.add(lemonGrp);
        dynamicRefs.lemonGrp = lemonGrp;

        // Global curves for animated lemon electrons
        const lp2World = lp2.map((pt) => pt.clone().add(lemonGrp.position));
        buildFlowParticles(new THREE.CatmullRomCurve3(lp2World), 5, 0xfde047, 'lemon');

        // ─── B) Simple Voltaic Cell (Glass Beaker + H₂SO₄, Figure 3, p82) ───
        const voltaicGrp = new THREE.Group();
        addShadowDisc(voltaicGrp, 2.6, 2.6);
        voltaicGrp.position.set(-1.3, 0, 0);
        const beaker = new THREE.Mesh(
          new THREE.CylinderGeometry(1.1, 1.0, 2.0, 32),
          new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.32, roughness: 0.08, depthWrite: false })
        );
        beaker.position.set(0, 1.0, 0);
        const liquid = new THREE.Mesh(
          new THREE.CylinderGeometry(0.98, 0.94, 1.35, 32),
          new THREE.MeshStandardMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.52, roughness: 0.12 })
        );
        liquid.position.set(0, 0.72, 0);
        const cu = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 2.2, 0.08),
          new THREE.MeshStandardMaterial({ color: 0xc2410c, metalness: 0.9, roughness: 0.24 })
        );
        cu.position.set(-0.48, 1.35, 0);
        const zn = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 2.2, 0.08),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.28 })
        );
        zn.position.set(0.48, 1.35, 0);
        voltaicGrp.add(beaker, liquid, cu, zn);

        const vp1 = [new THREE.Vector3(-0.48, 2.35, 0), new THREE.Vector3(1.5, 2.55, -0.4), new THREE.Vector3(2.9, 0.6, 0.6)];
        const vp2 = [new THREE.Vector3(0.48, 2.35, 0), new THREE.Vector3(1.8, 1.9, 0.7), new THREE.Vector3(4.1, 0.6, 0.6)];
        voltaicGrp.add(createCurvedWire(vp1, 0xef4444, 0.044));
        voltaicGrp.add(createCurvedWire(vp2, 0x2563eb, 0.044));

        addToolLabel(voltaicGrp, 'حامض كبريتيك H₂SO₄', 0, 0.2, 1.35, {
          bg: 'rgba(12, 74, 110, 0.9)',
          border: 'rgba(56, 189, 248, 0.9)',
        });
        addToolLabel(voltaicGrp, 'صفيحة نحاس Cu (+)', -0.78, 2.85, 0, {
          bg: 'rgba(124, 45, 18, 0.92)',
          border: 'rgba(249, 115, 22, 0.9)',
          scale: 0.85,
        });
        addToolLabel(voltaicGrp, 'صفيحة خارصين Zn (−)', 0.78, 2.85, 0, {
          border: 'rgba(148, 163, 184, 0.9)',
          scale: 0.85,
        });

        voltaicGrp.visible = st.cellType === 'voltaic';
        lemonGrp.visible = st.cellType === 'lemon';
        appGroup.add(voltaicGrp);
        dynamicRefs.voltaicGrp = voltaicGrp;

        const vp2World = vp2.map((pt) => pt.clone().add(voltaicGrp.position));
        buildFlowParticles(new THREE.CatmullRomCurve3(vp2World), 5, 0xfde047, 'voltaic');

        // Shared Galvanometer
        const galv = buildBoxUnit(2.3, 1.5, 1.25, 0x1e2d44, 0x0f172a);
        galv.position.set(2.2, 0, 0);
        addShadowDisc(galv, 2.8, 1.7);
        const gScr = createDigitalScreenCanvas();
        const gm = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.75), new THREE.MeshBasicMaterial({ map: gScr.texture }));
        gm.position.set(0, 0.92, 0.64);
        galv.add(gm);
        screens.push({ ctx: gScr.ctx, texture: gScr.texture, kind: 'galv' });
        addToolLabel(galv, 'كلفانوميتر / ملي أميتر', 0, 1.98, 0, { border: 'rgba(52, 211, 153, 0.85)' });
        appGroup.add(galv);
      }

      // ────────────────────────────────────────────────
      // 8. POWER & SAFETY (220V Mains + Fuse)
      // ────────────────────────────────────────────────
      else if (mode === 'power_safety_lab') {
        const panel = buildBoxUnit(2.5, 1.7, 1.15, 0x1e2d44, 0x0f172a);
        panel.position.set(-2.6, 0, 0);
        const scr = createDigitalScreenCanvas();
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 0.85), new THREE.MeshBasicMaterial({ map: scr.texture }));
        m.position.set(0, 1.05, 0.59);
        panel.add(m);
        screens.push({ ctx: scr.ctx, texture: scr.texture, kind: 'power' });
        addToolLabel(panel, 'مصدر 220V AC', 0, 2.15, 0, { border: 'rgba(250, 204, 21, 0.85)' });
        appGroup.add(panel);

        // Glass Fuse holder in center
        const fBase = buildBoxUnit(2.2, 0.55, 0.9, 0x334155, 0x0f172a);
        fBase.position.set(0.3, 0, 0);
        const glassTube = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.22, 1.3, 24),
          new THREE.MeshPhysicalMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.35, depthWrite: false })
        );
        glassTube.rotation.z = Math.PI / 2;
        glassTube.position.y = 0.85;
        const fuseWire = new THREE.Mesh(
          new THREE.CylinderGeometry(0.032, 0.032, 1.28, 12),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.35, metalness: 0.9 })
        );
        fuseWire.rotation.z = Math.PI / 2;
        fuseWire.position.y = 0.85;
        fBase.add(glassTube, fuseWire);
        addToolLabel(fBase, 'فاصم أمان (توالي)', 0, 1.5, 0, { border: 'rgba(251, 191, 36, 0.85)' });
        dynamicRefs.fuseWire = fuseWire;
        appGroup.add(fBase);

        // Load block right
        const load = buildBoxUnit(2.1, 1.25, 1.3, 0x0f2544, 0x38bdf8);
        load.position.set(3.0, 0, 0);
        addToolLabel(load, 'أجهزة منزلية (توازي)', 0, 1.72, 0);
        appGroup.add(load);

        const lw = [new THREE.Vector3(-1.35, 0.55, 0), new THREE.Vector3(-0.75, 0.85, 0)];
        const rw = [new THREE.Vector3(1.35, 0.85, 0), new THREE.Vector3(1.95, 0.55, 0)];
        appGroup.add(createCurvedWire(lw, 0xef4444, 0.055));
        appGroup.add(createCurvedWire(rw, 0xef4444, 0.055));
        appGroup.add(createCurvedWire([new THREE.Vector3(-1.35, 0.25, 0.4), new THREE.Vector3(1.95, 0.25, 0.4)], 0x2563eb, 0.048));
        appGroup.add(createCurvedWire([new THREE.Vector3(-1.35, 0.15, -0.45), new THREE.Vector3(1.95, 0.15, -0.45)], 0x10b981, 0.045));
      }

      // ────────────────────────────────────────────────
      // 9. OERSTED & ELECTROMAGNET
      // ────────────────────────────────────────────────
      else if (mode === 'electromagnetism_oersted') {
        const core = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.42, 3.2, 24),
          new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.9, roughness: 0.3 })
        );
        core.rotation.z = Math.PI / 2;
        core.position.set(-0.5, 1.25, 0);
        appGroup.add(core);

        // Solenoid copper windings
        const coilMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.92, roughness: 0.22 });
        for (let i = -5; i <= 5; i++) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.055, 12, 28), coilMat);
          ring.rotation.y = Math.PI / 2;
          ring.position.set(-0.5 + i * 0.24, 1.25, 0);
          appGroup.add(ring);
        }

        // Compass needle pivoting live
        const cBase = new THREE.Mesh(
          new THREE.CylinderGeometry(0.55, 0.6, 0.14, 28),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5 })
        );
        cBase.position.set(-0.5, 0.08, 1.65);
        const needle = new THREE.Group();
        needle.position.set(-0.5, 0.22, 1.65);
        const nTip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.48, 8), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
        nTip.rotation.z = -Math.PI / 2;
        nTip.position.x = 0.24;
        const sTip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.48, 8), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
        sTip.rotation.z = Math.PI / 2;
        sTip.position.x = -0.24;
        needle.add(nTip, sTip);
        appGroup.add(cBase, needle);
        addToolLabel(appGroup, 'ملف لولبي + قلب حديد', -0.5, 2.22, 0, { border: 'rgba(245, 158, 11, 0.85)' });
        addToolLabel(appGroup, 'إبرة بوصلة', -0.5, 0.72, 1.65, { scale: 0.85 });
        dynamicRefs.compassNeedle = needle;

        const flGrp = new THREE.Group();
        for (let k = 1; k <= 3; k++) {
          const fr = new THREE.Mesh(
            new THREE.TorusGeometry(0.95 + k * 0.45, 0.02, 8, 48),
            new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
          );
          fr.rotation.x = Math.PI / 2;
          fr.position.set(-0.5, 1.25, 0);
          flGrp.add(fr);
        }
        appGroup.add(flGrp);
        dynamicRefs.fieldLinesGrp = flGrp;
      }

      // ────────────────────────────────────────────────
      // 10. ELECTROMAGNETIC INDUCTION & AC/DC GENERATOR
      // ────────────────────────────────────────────────
      else if (mode === 'electromagnetic_induction') {
        const nPole = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, 1.8), new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 }));
        nPole.position.set(-2.3, 1.1, 0);
        const sPole = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, 1.8), new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 }));
        sPole.position.set(1.3, 1.1, 0);
        appGroup.add(nPole, sPole);

        const rotor = new THREE.Group();
        rotor.position.set(-0.5, 1.1, 0);
        const frame = new THREE.Mesh(
          new THREE.TorusGeometry(0.92, 0.06, 12, 4),
          new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.92, roughness: 0.2 })
        );
        frame.rotation.z = Math.PI / 4;
        const shaft = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 2.8, 16),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9 })
        );
        shaft.rotation.x = Math.PI / 2;
        rotor.add(frame, shaft);
        appGroup.add(rotor);
        dynamicRefs.rotorCoil = rotor;

        // Oscilloscope live waveform
        const oscBox = buildBoxUnit(2.3, 1.6, 1.0, 0x0f172a, 0x334155);
        oscBox.position.set(3.4, 0, -0.5);
        const oscC = createDigitalScreenCanvas(400, 220);
        const oscM = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.05), new THREE.MeshBasicMaterial({ map: oscC.texture }));
        oscM.position.set(0, 0.95, 0.52);
        oscBox.add(oscM);
        addToolLabel(oscBox, 'راسم إشارة', 0, 2.02, 0, { border: 'rgba(52, 211, 153, 0.85)' });
        appGroup.add(oscBox);
        addToolLabel(appGroup, 'قطب شمالي N', -2.3, 2.2, 0, { border: 'rgba(239, 68, 68, 0.85)', scale: 0.85 });
        addToolLabel(appGroup, 'ملف دوّار', -0.5, 2.38, 0, { border: 'rgba(250, 204, 21, 0.85)', scale: 0.85 });
        addToolLabel(appGroup, 'قطب جنوبي S', 1.3, 2.2, 0, { border: 'rgba(37, 99, 235, 0.85)', scale: 0.85 });
        dynamicRefs.oscCanvas = oscC;
      }

      // ────────────────────────────────────────────────
      // 11. TRANSFORMER (Step-up / Step-down)
      // ────────────────────────────────────────────────
      else if (mode === 'transformer_lab') {
        const coreMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.88, roughness: 0.36 });
        const top = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.52, 0.95), coreMat);
        top.position.set(-0.5, 2.25, 0);
        const bot = top.clone();
        bot.position.y = 0.28;
        const leftL = new THREE.Mesh(new THREE.BoxGeometry(0.58, 2.0, 0.95), coreMat);
        leftL.position.set(-1.91, 1.26, 0);
        const rightL = leftL.clone();
        rightL.position.x = 0.91;
        appGroup.add(top, bot, leftL, rightL);

        const cMat1 = new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.9, roughness: 0.22 });
        const cMat2 = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.9, roughness: 0.22 });
        for (let i = 0; i < 6; i++) {
          const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.055, 10, 24), cMat1);
          r1.rotation.x = Math.PI / 2;
          r1.position.set(-1.91, 0.75 + i * 0.2, 0);
          const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.055, 10, 24), cMat2);
          r2.rotation.x = Math.PI / 2;
          r2.position.set(0.91, 0.75 + i * 0.2, 0);
          appGroup.add(r1, r2);
        }

        const flux = new THREE.Mesh(
          new THREE.BoxGeometry(2.9, 1.98, 0.12),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.25, wireframe: true })
        );
        flux.position.set(-0.5, 1.26, 0);
        appGroup.add(flux);
        dynamicRefs.fluxRing = flux;

        const outBox = buildBoxUnit(2.15, 1.35, 1.15, 0x1e2d44, 0x0f172a);
        outBox.position.set(3.2, 0, 0);
        const oScr = createDigitalScreenCanvas();
        const om = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.72), new THREE.MeshBasicMaterial({ map: oScr.texture }));
        om.position.set(0, 0.85, 0.59);
        outBox.add(om);
        screens.push({ ctx: oScr.ctx, texture: oScr.texture, kind: 'tr_out' });
        appGroup.add(outBox);

        const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfbbf24, emissiveIntensity: 0.2 });
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 20), bulbMat);
        bulb.position.set(3.2, 1.75, 0);
        appGroup.add(bulb);
        addToolLabel(appGroup, 'ملف ابتدائي (N₁)', -1.91, 2.95, 0, { border: 'rgba(249, 115, 22, 0.85)', scale: 0.85 });
        addToolLabel(appGroup, 'قلب حديد مغلق', -0.5, 2.95, 0, { border: 'rgba(148, 163, 184, 0.85)', scale: 0.85 });
        addToolLabel(appGroup, 'ملف ثانوي (N₂)', 0.91, 2.95, 0, { scale: 0.85 });
        addToolLabel(appGroup, 'مصباح حمل / V₂', 3.2, 2.52, 0, { border: 'rgba(250, 204, 21, 0.85)', scale: 0.88 });
        dynamicRefs.bulbGlow1 = bulbMat;
      }

      // ────────────────────────────────────────────────
      // 12. ENERGY SOURCES (Solar / Wind / Hydro)
      // ────────────────────────────────────────────────
      else if (mode === 'energy_sources_lab') {
        // Solar Panel
        const spMat = new THREE.MeshStandardMaterial({ color: 0x0c4a6e, emissive: 0x0284c7, emissiveIntensity: 0.35, metalness: 0.7, roughness: 0.18 });
        const panel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 1.8), spMat);
        panel.position.set(-2.6, 1.25, 0);
        panel.rotation.x = 0.45;
        const pPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.2, 16), new THREE.MeshStandardMaterial({ color: 0x475569 }));
        pPole.position.set(-2.6, 0.6, 0);
        appGroup.add(panel, pPole);
        dynamicRefs.solarMat = spMat;

        // Wind Turbine
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, 2.8, 16), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3 }));
        tower.position.set(0.4, 1.4, -0.3);
        const hub = new THREE.Group();
        hub.position.set(0.4, 2.8, -0.05);
        for (let b = 0; b < 3; b++) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 0.04), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
          blade.position.y = 0.72;
          const pivot = new THREE.Group();
          pivot.rotation.z = (b * Math.PI * 2) / 3;
          pivot.add(blade);
          hub.add(pivot);
        }
        appGroup.add(tower, hub);
        dynamicRefs.turbineBlades = hub;

        // Hydro Wheel
        const wheel = new THREE.Group();
        wheel.position.set(3.1, 1.05, 0);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.09, 12, 24), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.6 }));
        wheel.add(rim);
        for (let i = 0; i < 8; i++) {
          const pad = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.5), new THREE.MeshStandardMaterial({ color: 0x38bdf8 }));
          const a = (i / 8) * Math.PI * 2;
          pad.position.set(Math.cos(a) * 0.85, Math.sin(a) * 0.85, 0);
          pad.rotation.z = a;
          wheel.add(pad);
        }
        appGroup.add(wheel);
        addToolLabel(appGroup, 'لوح شمسي', -2.6, 2.25, 0);
        addToolLabel(appGroup, 'توربين رياح', 0.4, 4.45, -0.05);
        addToolLabel(appGroup, 'عجلة مائية', 3.1, 2.35, 0);
        dynamicRefs.hydroWheel = wheel;
      }

      // ────────────────────────────────────────────────
      // 13. ATMOSPHERE LAYERS & RADIO WAVES
      // ────────────────────────────────────────────────
      else if (mode === 'atmosphere_waves_lab') {
        const earth = new THREE.Mesh(
          new THREE.CylinderGeometry(3.8, 3.8, 0.35, 48),
          new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.8 })
        );
        earth.position.y = 0.18;
        appGroup.add(earth);

        // Translucent atmospheric layers
        const layerSpecs = [
          { r: 3.4, h: 0.55, y: 0.65, c: 0x38bdf8, op: 0.2 },
          { r: 3.1, h: 0.65, y: 1.35, c: 0x0ea5e9, op: 0.18 }, // Stratosphere / Ozone
          { r: 2.8, h: 0.6, y: 2.05, c: 0x6366f1, op: 0.14 },
          { r: 2.5, h: 0.65, y: 2.75, c: 0xa855f7, op: 0.12 },
        ];
        layerSpecs.forEach((l) => {
          const cyl = new THREE.Mesh(
            new THREE.CylinderGeometry(l.r, l.r, l.h, 36),
            new THREE.MeshBasicMaterial({ color: l.c, transparent: true, opacity: l.op, depthWrite: false })
          );
          cyl.position.y = l.y;
          appGroup.add(cyl);
        });

        // Probe satellite marker
        const probe = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 20, 20),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.8 })
        );
        probe.position.set(0, 1.0, 1.5);
        appGroup.add(probe);
        dynamicRefs.probeMesh = probe;

        const wPts = [new THREE.Vector3(-2.6, 0.45, 0), new THREE.Vector3(0, 2.8, 0), new THREE.Vector3(2.6, 0.45, 0)];
        const waveLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(wPts),
          new THREE.LineBasicMaterial({ color: 0xf97316 })
        );
        appGroup.add(waveLine);
        addToolLabel(appGroup, 'سطح الأرض', -2.9, 0.8, 0.8, { border: 'rgba(20, 184, 166, 0.85)', scale: 0.85 });
        addToolLabel(appGroup, 'الطبقات الجوية', 0, 3.55, 0);
        addToolLabel(appGroup, 'مسبار / قمر صناعي', 0, 1.45, 2.0, { border: 'rgba(250, 204, 21, 0.85)', scale: 0.85 });
        dynamicRefs.waveArc = waveLine;
      }
    };

    rebuildSceneRef.current = buildApparatus;
    buildApparatus(simModeRef.current);

    // Interactive Dragging of instruments on the table
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const dragOffset = new THREE.Vector3();
    const intersectPt = new THREE.Vector3();
    let draggingObj: THREE.Object3D | null = null;

    const getCanvasPointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (ev: PointerEvent) => {
      if (!dragEnabledRef.current || draggableObjects.length === 0) return;
      getCanvasPointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(draggableObjects, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && !draggableObjects.includes(obj)) obj = obj.parent;
        if (obj) {
          draggingObj = obj;
          controls.enabled = false;
          raycaster.ray.intersectPlane(dragPlane, intersectPt);
          dragOffset.copy(draggingObj.position).sub(intersectPt);
        }
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (!draggingObj) return;
      getCanvasPointer(ev);
      raycaster.setFromCamera(pointer, camera);
      if (raycaster.ray.intersectPlane(dragPlane, intersectPt)) {
        draggingObj.position.x = THREE.MathUtils.clamp(intersectPt.x + dragOffset.x, -4.4, 4.4);
        draggingObj.position.z = THREE.MathUtils.clamp(intersectPt.z + dragOffset.z, -2.3, 2.3);
      }
    };

    const onPointerUp = () => {
      if (draggingObj) {
        draggingObj = null;
        controls.enabled = true;
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // Resize observer
    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    // Animation loop paced properly for software WebGL
    let frameId = 0;
    let disposed = false;
    const _v = new THREE.Vector3();
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();
      const st = simStateRef.current;
      const mode = simModeRef.current;

      controls.update();

      // Update live digital instrument screens
      screens.forEach((s) => {
        if (s.kind === 'psu') {
          const val = mode === 'circuit_rc_visual' ? `${st.rcVoltage.toFixed(0)} V` : `${st.circuitVoltage.toFixed(1)} V`;
          drawDigitalScreen(s.ctx, s.texture, 'DC POWER', val, st.switchClosed || mode === 'circuit_rc_visual' ? 'ACTIVE' : 'STANDBY', '#f8fafc');
        } else if (s.kind === 'resistor') {
          drawDigitalScreen(s.ctx, s.texture, 'RESISTOR', `${st.rcResistanceKOhm} kΩ`, '', '#38bdf8');
        } else if (s.kind === 'voltmeter') {
          if (mode === 'circuit_rc_visual') {
            drawDigitalScreen(s.ctx, s.texture, 'DC VOLTMETER', `${st.rcVc.toFixed(2)} V`, `I = ${st.rcCurrentMa.toFixed(1)} mA`, '#38bdf8');
          } else {
            const vRead = st.switchClosed ? st.circuitVoltage : 0;
            drawDigitalScreen(s.ctx, s.texture, 'VOLTMETER', `${vRead.toFixed(2)} V`, 'PARALLEL', '#38bdf8');
          }
        } else if (s.kind === 'ammeter') {
          const req =
            st.circuitMode === 'series'
              ? st.r1Ohm + st.r2Ohm
              : st.circuitMode === 'parallel'
                ? 1 / (1 / Math.max(0.1, st.r1Ohm) + 1 / Math.max(0.1, st.r2Ohm))
                : st.circuitMode === 'short'
                  ? 0.2
                  : st.r1Ohm;
          const cur = st.switchClosed ? st.circuitVoltage / Math.max(0.1, req) : 0;
          drawDigitalScreen(
            s.ctx,
            s.texture,
            st.wrongAmmeterParallel ? 'خطأ توصيل!' : 'AMMETER',
            `${cur.toFixed(2)} A`,
            st.wrongAmmeterParallel ? 'SHORT RISK' : 'SERIES',
            st.wrongAmmeterParallel ? '#ef4444' : '#fbbf24'
          );
        } else if (s.kind === 'galv') {
          const emf = st.cellType === 'lemon' ? 0.9 * st.acidConcentration : 1.1 * st.acidConcentration;
          drawDigitalScreen(s.ctx, s.texture, 'GALVANOMETER', `${emf.toFixed(2)} V`, st.cellType === 'lemon' ? 'LEMON' : 'H₂SO₄', '#34d399');
        } else if (s.kind === 'power') {
          const p =
            (st.mainsAppliances.heater ? 1600 : 0) +
            (st.mainsAppliances.iron ? 1000 : 0) +
            (st.mainsAppliances.washer ? 500 : 0) +
            (st.mainsAppliances.lamp ? 100 : 0) +
            (st.mainsAppliances.fan ? 200 : 0);
          const cur = st.fuseBlown ? 0 : p / 220;
          drawDigitalScreen(
            s.ctx,
            s.texture,
            st.fuseBlown ? 'انصهر الفاصم!' : '220V MAINS',
            `${cur.toFixed(1)} A`,
            `${p} W`,
            st.fuseBlown ? '#ef4444' : '#facc15'
          );
        } else if (s.kind === 'tr_out') {
          const v2 = st.trSourceType === 'ac' ? (st.trV1 * st.trN2) / Math.max(1, st.trN1) : 0;
          drawDigitalScreen(
            s.ctx,
            s.texture,
            st.trSourceType === 'ac' ? 'SECONDARY (AC)' : 'DC لا يعمل',
            `${v2.toFixed(1)} V`,
            st.trSourceType === 'ac' ? `N2/N1 = ${(st.trN2 / Math.max(1, st.trN1)).toFixed(2)}` : 'NO FLUX CHANGE',
            st.trSourceType === 'ac' ? '#38bdf8' : '#ef4444'
          );
        }
      });

      // Mode-specific 3D animations
      if (dynamicRefs.switchLever) {
        const targetAngle = st.rcSwitch === 'charge' ? 0.58 : st.rcSwitch === 'discharge' ? -0.58 : 0;
        dynamicRefs.switchLever.rotation.z = THREE.MathUtils.damp(dynamicRefs.switchLever.rotation.z, targetAngle, 9, dt);
      }

      if (dynamicRefs.electronFlow) {
        let speedScale = 0;
        if (mode === 'circuit_rc_visual') {
          speedScale = st.rcSwitch === 'off' ? 0 : THREE.MathUtils.clamp(st.rcCurrentMa * 0.65, -2.5, 2.5);
        } else if (mode === 'circuit_ohms_law') {
          const req =
            st.circuitMode === 'series'
              ? st.r1Ohm + st.r2Ohm
              : st.circuitMode === 'parallel'
                ? 1 / (1 / Math.max(0.1, st.r1Ohm) + 1 / Math.max(0.1, st.r2Ohm))
                : st.circuitMode === 'short'
                  ? 0.2
                  : st.r1Ohm;
          const liveI = st.switchClosed ? st.circuitVoltage / Math.max(0.1, req) : 0;
          speedScale = liveI > 0.01 ? THREE.MathUtils.clamp(liveI * 0.55, 0.18, 3.2) : 0;
        } else if (mode === 'battery_lemon_cell') {
          speedScale = st.isRunning ? 0.85 * st.acidConcentration : 0;
        }

        dynamicRefs.electronFlow.forEach((ef) => {
          const matchesCell = mode !== 'battery_lemon_cell' || !ef.cellTag || ef.cellTag === st.cellType;
          ef.mesh.visible = matchesCell && Math.abs(speedScale) > 0.02;
          if (ef.mesh.visible) {
            ef.offset = (ef.offset + dt * ef.speed * speedScale + 10) % 1;
            ef.curve.getPointAt(ef.offset, _v);
            ef.mesh.position.copy(_v);
          }
        });
      }

      if (mode === 'electrostatics_charging' && dynamicRefs.rodObj && dynamicRefs.chargeDots) {
        const targetX = -2.3 + st.chargeProgress * 1.15;
        dynamicRefs.rodObj.position.x = THREE.MathUtils.damp(dynamicRefs.rodObj.position.x, targetX, 6, dt);
        if (dynamicRefs.groundWire) dynamicRefs.groundWire.visible = st.grounded;
        dynamicRefs.chargeDots.forEach((cd) => {
          const shift = st.chargeProgress * 0.45 * (cd.type === 'p' ? -1 : 1) * (st.rodPolarity === 'negative' ? 1 : -1);
          cd.mesh.position.x = cd.basePos.x + (st.chargeMethod === 'induction' ? shift : 0);
          cd.mesh.visible = !(st.grounded && cd.type === (st.rodPolarity === 'negative' ? 'e' : 'p') && st.chargeProgress > 0.5);
        });
      }

      if (mode === 'electroscope_lab' && dynamicRefs.leafLeft && dynamicRefs.leafRight) {
        const rodY = 4.2 - st.chargeProgress * 0.85;
        const rodX = -2.2 + st.chargeProgress * 2.05;
        if (dynamicRefs.rodObj) {
          dynamicRefs.rodObj.position.set(rodX, rodY, 0);
        }
        if (dynamicRefs.groundWire) dynamicRefs.groundWire.visible = st.grounded;
        let spread = 0.04;
        if (st.grounded) spread = 0.03;
        else if (st.electroscopeBaseCharge === 'neutral') spread = 0.04 + st.chargeProgress * 0.55;
        else if (st.electroscopeBaseCharge === st.rodPolarity) spread = 0.35 + st.chargeProgress * 0.48;
        else spread = Math.max(0.05, 0.42 - st.chargeProgress * 0.36);

        dynamicRefs.leafLeft.rotation.z = THREE.MathUtils.damp(dynamicRefs.leafLeft.rotation.z, -spread, 8, dt);
        dynamicRefs.leafRight.rotation.z = THREE.MathUtils.damp(dynamicRefs.leafRight.rotation.z, spread, 8, dt);
      }

      if (mode === 'coulomb_lab' && dynamicRefs.q1Obj && dynamicRefs.q2Obj) {
        const half = THREE.MathUtils.clamp((st.distanceCm / 30) * 3.0, 0.85, 3.3);
        dynamicRefs.q1Obj.position.x = -half;
        dynamicRefs.q2Obj.position.x = half;
        const repel = st.q1Uc * st.q2Uc >= 0;
        const mag = (9e9 * Math.abs(st.q1Uc * 1e-6) * Math.abs(st.q2Uc * 1e-6)) / Math.pow(st.distanceCm / 100, 2);
        const arrowLen = THREE.MathUtils.clamp(Math.log10(mag + 1) * 0.65, 0.35, 1.9);
        if (dynamicRefs.forceArrow1 && dynamicRefs.forceArrow2) {
          dynamicRefs.forceArrow1.position.set(-half, 1.75, 0);
          dynamicRefs.forceArrow1.setDirection(new THREE.Vector3(repel ? -1 : 1, 0, 0));
          dynamicRefs.forceArrow1.setLength(arrowLen);
          dynamicRefs.forceArrow2.position.set(half, 1.75, 0);
          dynamicRefs.forceArrow2.setDirection(new THREE.Vector3(repel ? 1 : -1, 0, 0));
          dynamicRefs.forceArrow2.setLength(arrowLen);
        }
        if (dynamicRefs.fieldLinesGrp) dynamicRefs.fieldLinesGrp.visible = st.showFieldLines;
      }

      if (mode === 'magnetism_field') {
        const isHand = st.barrierType === 'hand';
        if (dynamicRefs.handBarrierGrp) dynamicRefs.handBarrierGrp.visible = isHand;
        if (dynamicRefs.paperclipsGrp) {
          dynamicRefs.paperclipsGrp.visible = isHand;
          if (isHand) {
            const strengthFactor = THREE.MathUtils.clamp((st.magnetStrength - 0.3) / 1.2, 0.15, 1.0);
            dynamicRefs.paperclipsGrp.children.forEach((child, idx) => {
              if ((child as THREE.Sprite).isSprite) return;
              const baseY = (child.userData.baseY as number) ?? 1.0;
              const liftOffset = (1 - strengthFactor) * -0.18;
              child.position.y = baseY + liftOffset + Math.sin(elapsed * 2.1 + idx * 0.7) * 0.018;
              child.rotation.z += Math.sin(elapsed * 1.4 + idx) * 0.0005;
            });
          }
        }
        if (dynamicRefs.handFieldLoops) {
          dynamicRefs.handFieldLoops.visible = isHand;
          dynamicRefs.handFieldLoops.scale.setScalar(0.9 + (st.magnetStrength - 0.8) * 0.15);
        }
        if (dynamicRefs.magGrp) {
          const targetY = isHand ? 1.72 : 0;
          dynamicRefs.magGrp.position.y = THREE.MathUtils.damp(dynamicRefs.magGrp.position.y, targetY, 8, dt);
        }
        if (dynamicRefs.filingsGroup) {
          dynamicRefs.filingsGroup.visible = st.showIronFilings && !isHand;
        }
        if (dynamicRefs.filingsLabel) {
          dynamicRefs.filingsLabel.visible = st.showIronFilings && !isHand;
        }
        if (dynamicRefs.fieldLinesGrp) {
          dynamicRefs.fieldLinesGrp.visible = !isHand;
          dynamicRefs.fieldLinesGrp.scale.setScalar(0.82 + st.magnetStrength * 0.22);
        }
        if (dynamicRefs.compassNeedle) {
          dynamicRefs.compassNeedle.rotation.y = Math.sin(elapsed * 1.4) * 0.05;
        }
        if (dynamicRefs.barrierMesh) {
          const showPanel = st.barrierType === 'cardboard' || st.barrierType === 'water';
          dynamicRefs.barrierMesh.visible = showPanel;
          const mat = dynamicRefs.barrierMesh.material as THREE.MeshStandardMaterial;
          if (st.barrierType === 'water') {
            mat.color.setHex(0x0ea5e9);
            mat.opacity = 0.42;
          } else {
            mat.color.setHex(0xb45309);
            mat.opacity = 0.88;
          }
        }
        if (dynamicRefs.cardboardLabel) dynamicRefs.cardboardLabel.visible = st.barrierType === 'cardboard';
        if (dynamicRefs.waterLabel) dynamicRefs.waterLabel.visible = st.barrierType === 'water';
      }

      if (mode === 'battery_lemon_cell') {
        if (dynamicRefs.lemonGrp) dynamicRefs.lemonGrp.visible = st.cellType === 'lemon';
        if (dynamicRefs.voltaicGrp) dynamicRefs.voltaicGrp.visible = st.cellType === 'voltaic';
      }

      if (mode === 'circuit_ohms_law' && dynamicRefs.bulbGlow1 && dynamicRefs.bulbGlow2) {
        const req =
          st.circuitMode === 'series'
            ? st.r1Ohm + st.r2Ohm
            : st.circuitMode === 'parallel'
              ? 1 / (1 / Math.max(0.1, st.r1Ohm) + 1 / Math.max(0.1, st.r2Ohm))
              : st.circuitMode === 'short'
                ? 0.2
                : st.r1Ohm;
        const liveI = st.switchClosed ? st.circuitVoltage / Math.max(0.1, req) : 0;
        const powerFactor = st.switchClosed ? THREE.MathUtils.clamp(liveI / 1.5, 0.12, 2.2) : 0;
        const b1Int =
          !st.switchClosed ? 0 : st.circuitMode === 'short' ? 0 : st.circuitMode === 'series' ? powerFactor * 0.9 : powerFactor * 1.45;
        const b2Int =
          !st.switchClosed ? 0 : st.circuitMode === 'single' ? 0 : st.circuitMode === 'short' ? powerFactor * 2.3 : st.circuitMode === 'series' ? powerFactor * 0.9 : powerFactor * 1.45;
        dynamicRefs.bulbGlow1.emissiveIntensity = b1Int;
        dynamicRefs.bulbGlow2.emissiveIntensity = b2Int;
        if (dynamicRefs.bulbLight1) dynamicRefs.bulbLight1.intensity = b1Int * 1.5;
        if (dynamicRefs.bulbLight2) dynamicRefs.bulbLight2.intensity = b2Int * 1.5;
        if (dynamicRefs.shortWire) dynamicRefs.shortWire.visible = st.circuitMode === 'short';
        if (dynamicRefs.shortLabel) dynamicRefs.shortLabel.visible = st.circuitMode === 'short';
      }

      if (mode === 'power_safety_lab' && dynamicRefs.fuseWire) {
        dynamicRefs.fuseWire.visible = !st.fuseBlown;
      }

      if (mode === 'electromagnetism_oersted' && dynamicRefs.compassNeedle && dynamicRefs.fieldLinesGrp) {
        const target = st.emCurrentA > 0 ? (st.emReversed ? -1.45 : 1.45) : 0;
        dynamicRefs.compassNeedle.rotation.y = THREE.MathUtils.damp(dynamicRefs.compassNeedle.rotation.y, target, 7, dt);
        dynamicRefs.fieldLinesGrp.visible = st.emCurrentA > 0;
        dynamicRefs.fieldLinesGrp.scale.setScalar(0.7 + (st.emCurrentA * st.emTurns) / 600);
      }

      if (mode === 'electromagnetic_induction' && dynamicRefs.rotorCoil) {
        const spd = st.isRunning ? (st.genSpeedRpm / 60) * 1.8 : 0;
        dynamicRefs.rotorCoil.rotation.z += dt * spd;
        if (dynamicRefs.oscCanvas) {
          const { ctx, texture } = dynamicRefs.oscCanvas;
          ctx.fillStyle = '#071422';
          ctx.fillRect(0, 0, 400, 220);
          ctx.strokeStyle = 'rgba(56,189,248,0.22)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, 110);
          ctx.lineTo(400, 110);
          ctx.stroke();

          ctx.strokeStyle = st.genType === 'ac' ? '#38bdf8' : '#34d399';
          ctx.lineWidth = 4;
          ctx.beginPath();
          for (let x = 0; x <= 400; x += 6) {
            const ph = (x / 65) * Math.PI + elapsed * spd * 1.6;
            const s = Math.sin(ph);
            const yVal = st.genType === 'ac' ? s : Math.abs(s);
            const py = 110 - yVal * 68;
            if (x === 0) ctx.moveTo(x, py);
            else ctx.lineTo(x, py);
          }
          ctx.stroke();
          ctx.fillStyle = '#e2e8f0';
          ctx.font = 'bold 20px monospace';
          ctx.fillText(st.genType === 'ac' ? 'AC SINE WAVE' : 'DC PULSATING', 20, 30);
          texture.needsUpdate = true;
        }
      }

      if (mode === 'transformer_lab' && dynamicRefs.fluxRing && dynamicRefs.bulbGlow1) {
        const active = st.trSourceType === 'ac';
        dynamicRefs.fluxRing.visible = active;
        if (active) {
          (dynamicRefs.fluxRing.material as THREE.MeshBasicMaterial).opacity = 0.2 + Math.abs(Math.sin(elapsed * 6)) * 0.45;
          const v2 = (st.trV1 * st.trN2) / Math.max(1, st.trN1);
          dynamicRefs.bulbGlow1.emissiveIntensity = THREE.MathUtils.clamp(v2 / 220, 0.2, 1.9);
        } else {
          dynamicRefs.bulbGlow1.emissiveIntensity = 0;
        }
      }

      if (mode === 'energy_sources_lab') {
        if (dynamicRefs.solarMat) dynamicRefs.solarMat.emissiveIntensity = (st.sunIntensity / 100) * 0.9;
        if (dynamicRefs.turbineBlades) {
          const spin = st.windSpeedMs >= 5.4 ? st.windSpeedMs * 0.45 : st.windSpeedMs * 0.08;
          dynamicRefs.turbineBlades.rotation.z -= dt * spin;
        }
        if (dynamicRefs.hydroWheel) {
          dynamicRefs.hydroWheel.rotation.z -= dt * (st.waterHeadM / 35);
        }
      }

      if (mode === 'atmosphere_waves_lab' && dynamicRefs.probeMesh && dynamicRefs.waveArc) {
        const py = 0.45 + Math.min(2.7, (st.altitudeKm / 500) * 2.7);
        dynamicRefs.probeMesh.position.y = THREE.MathUtils.damp(dynamicRefs.probeMesh.position.y, py, 6, dt);
        const hApex = st.waveType === 'ground' ? 0.68 : st.waveType === 'sky' ? 2.65 : 3.8;
        const pts = [new THREE.Vector3(-2.6, 0.45, 0), new THREE.Vector3(0, hApex, 0), new THREE.Vector3(2.6, 0.45, 0)];
        dynamicRefs.waveArc.geometry.setFromPoints(pts);
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      disposeGroup(appGroup);
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  if (webglError) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#091629] p-6 text-center text-slate-300">
        <div>
          <p className="text-lg font-bold text-sky-400">تعذّر تشغيل الرسوميات ثلاثية الأبعاد</p>
          <p className="mt-2 text-sm text-slate-400">يمكنك التبديل إلى زر «المخطط» في أعلى المختبر لمتابعة التجربة التفاعلية.</p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      className={`h-full w-full touch-none ${isSmartBoard ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'}`}
      aria-label="طاولة المختبر ثلاثية الأبعاد"
    />
  );
};
