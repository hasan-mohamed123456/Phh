import * as THREE from 'three';

/**
 * Generates crisp procedural PBR CanvasTextures for PHYSICS LAB 3.
 * Zero external image/network dependencies — works 100% offline.
 */

export function createLabMatTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Rich navy-blue lab cutting mat base matching the reference photo
  const grad = ctx.createRadialGradient(size / 2, size / 2, 60, size / 2, size / 2, size * 0.72);
  grad.addColorStop(0, '#143b6b');
  grad.addColorStop(0.65, '#0e2d54');
  grad.addColorStop(1, '#091f3b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle fine millimeter grid
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.14)';
  ctx.lineWidth = 1;
  const stepSmall = size / 32;
  for (let i = 0; i <= 32; i++) {
    const p = i * stepSmall;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Major crisp centimeter grid
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.34)';
  ctx.lineWidth = 2;
  const stepMajor = size / 8;
  for (let i = 0; i <= 8; i++) {
    const p = i * stepMajor;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Precision outer border
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.6)';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, size - 36, size - 36);

  // Corner ticks
  ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('PHYSICS LAB 3', 36, size - 34);
  ctx.fillText('CM GRID', size - 135, size - 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDigitalScreenCanvas(width = 512, height = 220) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, texture };
}

export function drawDigitalScreen(
  ctx: CanvasRenderingContext2D,
  texture: THREE.CanvasTexture,
  title: string,
  value: string,
  subtitle = '',
  accent = '#38bdf8'
) {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = '#071422';
  ctx.fillRect(0, 0, width, height);

  // Inner glass border
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, width - 16, height - 16);

  // Title top
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 26px "Cairo", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, width / 2, 46);

  // Big bright value
  ctx.fillStyle = accent;
  ctx.font = 'bold 74px "IBM Plex Mono", monospace';
  ctx.fillText(value, width / 2, height / 2 + 28);

  if (subtitle) {
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 22px "IBM Plex Mono", sans-serif';
    ctx.fillText(subtitle, width / 2, height - 26);
  }

  texture.needsUpdate = true;
}

export function createCapacitorLabelTexture(capLabel: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0e7490';
  ctx.fillRect(0, 0, 512, 256);

  // Negative stripe band
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(380, 0, 48, 256);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 42px monospace';
  ctx.textAlign = 'center';
  for (let y = 55; y < 240; y += 64) {
    ctx.fillText('−', 404, y);
  }

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 58px "IBM Plex Mono", monospace';
  ctx.fillText(capLabel, 190, 128);
  ctx.fillStyle = '#bae6fd';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('25V  ELECTROLYTIC', 190, 178);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLabelPlateTexture(text: string, bg = '#0f2544', fg = '#f8fafc'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 320, 96);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 312, 88);
  ctx.fillStyle = fg;
  ctx.font = 'bold 38px "Cairo", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 160, 50);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.65)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}
