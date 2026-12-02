/**
 * 输入：
 *   - 键盘方向键 / WASD：按住倾斜棋盘，松开回正
 *   - 鼠标 / 触屏拖动：拖动方向 = 希望钢珠滚的方向
 *
 * readTilt() 返回 -1~1 的归一化倾角，Game 再乘 TILT.max。
 */
const clamp = (v) => Math.min(1, Math.max(-1, v));

export class Input {
  /** @param {HTMLCanvasElement} canvas */
  constructor(canvas) {
    this.keys = new Set();
    this.pointer = { active: false, startX: 0, startY: 0, x: 0, z: 0 };

    /** 'assist' = 松开回正；'hard' = 倾斜保持，需要自己回正 */
    this.mode = 'hard';
    /** 硬核模式的倾斜状态（-1~1），不会被自动清零 */
    this.hardTilt = { x: 0, z: 0 };

    this.onPrimary = () => {};
    this.onPause = () => {};
    this.onMute = () => {};
    this.onRestart = () => {};

    this.#bindKeyboard();
    this.#bindPointer(canvas);
  }

  /** @param {'assist'|'hard'} mode */
  setMode(mode) {
    this.mode = mode === 'assist' ? 'assist' : 'hard';
    this.resetTilt();
  }

  resetTilt() {
    this.hardTilt.x = 0;
    this.hardTilt.z = 0;
    this.pointer.active = false;
    this.pointer.x = 0;
    this.pointer.z = 0;
  }

  /**
   * 当前希望的倾角（归一化）。
   * @param {number} dt 硬核模式靠它把按键转成"慢慢推板"
   */
  readTilt(dt = 1 / 60) {
    if (this.mode === 'hard') return this.#readHard(dt);
    return this.#readAssist();
  }

  #readAssist() {
    let x = 0;
    let z = 0;
    const k = this.keys;
    if (k.has('ArrowUp') || k.has('KeyW')) x -= 1;
    if (k.has('ArrowDown') || k.has('KeyS')) x += 1;
    if (k.has('ArrowLeft') || k.has('KeyA')) z += 1;
    if (k.has('ArrowRight') || k.has('KeyD')) z -= 1;

    if (this.pointer.active) {
      x += this.pointer.x;
      z += this.pointer.z;
    }
    return { x: clamp(x), z: clamp(z) };
  }

  /**
   * 硬核：方向键不是"直接满舵"，而是每帧推一点，松手后板子保持倾斜。
   * 推过头要按反方向修正，或者按 C 回正。
   */
  #readHard(dt) {
    const k = this.keys;
    let dx = 0;
    let dz = 0;
    if (k.has('ArrowUp') || k.has('KeyW')) dx -= 1;
    if (k.has('ArrowDown') || k.has('KeyS')) dx += 1;
    if (k.has('ArrowLeft') || k.has('KeyA')) dz += 1;
    if (k.has('ArrowRight') || k.has('KeyD')) dz -= 1;

    if (dx || dz) {
      const rate = 2.4; // 滿舵大约 0.42 秒
      this.hardTilt.x = clamp(this.hardTilt.x + dx * rate * dt);
      this.hardTilt.z = clamp(this.hardTilt.z + dz * rate * dt);
    }

    return { x: this.hardTilt.x, z: this.hardTilt.z };
  }

  #bindKeyboard() {
    window.addEventListener('keydown', (event) => {
      const onButton = event.target instanceof Element && event.target.closest('button');
      // 焦点在按钮上时，空格/回车交给按钮；方向键仍然可以倾斜棋盘
      if (onButton && (event.code === 'Space' || event.code === 'Enter')) return;

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }

      this.keys.add(event.code);
      if (event.repeat) return;

      if (event.code === 'KeyC') {
        this.resetTilt();
        return;
      }

      if (event.code === 'Space' || event.code === 'Enter') this.onPrimary();
      else if (event.code === 'Escape' || event.code === 'KeyP') this.onPause();
      else if (event.code === 'KeyM') this.onMute();
      else if (event.code === 'KeyR') this.onRestart();
    });

    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });

    window.addEventListener('blur', () => this.keys.clear());
  }

  #bindPointer(canvas) {
    const max = 150; // 拖 150px 到满舵

    canvas.addEventListener('pointerdown', (event) => {
      this.pointer.active = true;
      this.pointer.startX = event.clientX;
      this.pointer.startY = event.clientY;
      this.pointer.x = 0;
      this.pointer.z = 0;
      canvas.setPointerCapture?.(event.pointerId);
    });

    canvas.addEventListener('pointermove', (event) => {
      if (!this.pointer.active) return;
      const dx = (event.clientX - this.pointer.startX) / max;
      const dy = (event.clientY - this.pointer.startY) / max;

      if (this.mode === 'hard') {
        // 硬核：拖到哪就歪到哪，松手保持
        this.hardTilt.x = clamp(dy);
        this.hardTilt.z = clamp(-dx);
      } else {
        // 往右拖 → 球往右滚 → 棋盘右侧压低（rotation.z 为负）
        this.pointer.z = clamp(-dx);
        this.pointer.x = clamp(dy);
      }
    });

    const release = () => {
      this.pointer.active = false;
      this.pointer.x = 0;
      this.pointer.z = 0;
      // 硬核模式下松手不回正，保留 hardTilt
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('pointerleave', release);
  }
}
