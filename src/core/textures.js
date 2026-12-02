import * as THREE from 'three';

/** 卡通渲染的色阶贴图 */
export function createToonGradient(steps = 4) {
  const data = new Uint8Array(steps);
  for (let i = 0; i < steps; i++) {
    data[i] = Math.round(255 * Math.pow((i + 1) / steps, 0.85));
  }
  const texture = new THREE.DataTexture(data, steps, 1, THREE.RedFormat);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

const css = (hex, alpha = 1) => `rgba(${(hex >> 16) & 255},${(hex >> 8) & 255},${hex & 255},${alpha})`;

/**
 * 盘面贴图：米色软木 + 很淡的格线，给滚动一个参照。
 * @param {{cols:number, rows:number, floor:number, line:number}} options
 */
export function createFloorTexture({ cols, rows, floor, line }) {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = css(floor);
  ctx.fillRect(0, 0, size, size);

  // 细小的软木颗粒
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = css(line, 0.06 + Math.random() * 0.08);
    const r = 1 + Math.random() * 2.4;
    ctx.beginPath();
    ctx.arc(Math.random() * size, Math.random() * size, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 格子线
  const cw = size / cols;
  const ch = size / rows;
  ctx.strokeStyle = css(line, 0.32);
  ctx.lineWidth = 2;
  for (let x = 0; x <= cols; x++) {
    ctx.beginPath();
    ctx.moveTo(x * cw, 0);
    ctx.lineTo(x * cw, size);
    ctx.stroke();
  }
  for (let y = 0; y <= rows; y++) {
    ctx.beginPath();
    ctx.moveTo(0, y * ch);
    ctx.lineTo(size, y * ch);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** 桌面木纹：横向木板 + 木纹细线 */
export function createWoodTexture(base, dark) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = css(base);
  ctx.fillRect(0, 0, size, size);

  const plank = size / 6;
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = css(i % 2 ? dark : base, 0.18);
    ctx.fillRect(0, i * plank, size, plank);
    ctx.strokeStyle = css(dark, 0.5);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, i * plank);
    ctx.lineTo(size, i * plank);
    ctx.stroke();
  }

  // 木纹
  for (let i = 0; i < 160; i++) {
    ctx.strokeStyle = css(dark, 0.12 + Math.random() * 0.1);
    ctx.lineWidth = 1;
    const y = Math.random() * size;
    const x = Math.random() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + 40, y - 4, x + 90, y + 5, x + 150, y);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 6);
  texture.anisotropy = 8;
  return texture;
}

/** 钢珠贴图：浅色底 + 深色斑纹，滚动时看得见转 */
export function createMarbleTexture(base, dark) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = css(base);
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = css(dark, 0.25 + Math.random() * 0.35);
    ctx.beginPath();
    ctx.ellipse(
      Math.random() * size,
      Math.random() * size,
      6 + Math.random() * 26,
      4 + Math.random() * 14,
      Math.random() * Math.PI,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  for (let i = 0; i < 8; i++) {
    ctx.strokeStyle = css(dark, 0.3);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.random() * size, 0);
    ctx.bezierCurveTo(
      Math.random() * size, size * 0.3,
      Math.random() * size, size * 0.7,
      Math.random() * size, size,
    );
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}
