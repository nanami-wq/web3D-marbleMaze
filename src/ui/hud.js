/** HUD：关卡 / 时间 / 星星 / 音效。只在数值变化时更新 DOM。 */
export class Hud {
  constructor() {
    this.root = document.getElementById('hud');
    this.el = {
      level: document.getElementById('hud-level'),
      time: document.getElementById('hud-time'),
      stars: document.getElementById('hud-stars'),
      sound: document.getElementById('hud-sound'),
      pause: document.getElementById('btn-pause'),
      tiltDot: document.getElementById('tilt-dot'),
      tiltMode: document.getElementById('tilt-mode'),
    };
    this.last = { level: '', time: -1, stars: '', mode: '' };
    this.onPause = null;
    this.el.pause.addEventListener('click', () => this.onPause?.());
  }

  show() {
    this.root.classList.remove('hidden');
    this.setPaused(false);
  }

  hide() {
    this.root.classList.add('hidden');
  }

  setLevel(index, total) {
    const text = `${index + 1} / ${total}`;
    if (text === this.last.level) return;
    this.last.level = text;
    this.el.level.textContent = text;
  }

  setTime(seconds) {
    const rounded = Math.round(seconds * 10) / 10;
    if (rounded === this.last.time) return;
    this.last.time = rounded;
    this.el.time.textContent = rounded.toFixed(1);
  }

  setStars(count, total) {
    const text = `★ ${count} / ${total}`;
    if (text === this.last.stars) return;
    this.last.stars = text;
    this.el.stars.textContent = text;
  }

  setSound(enabled) {
    this.el.sound.textContent = enabled ? '开' : '关';
  }

  /**
   * 水平仪：显示当前倾斜；硬核模式没有它很难判断板子歪了多少。
   * @param {number} x 绕 X 倾角
   * @param {number} z 绕 Z 倾角
   * @param {number} max 最大倾角
   * @param {'hard'|'assist'} mode
   */
  setTilt(x, z, max, mode) {
    const px = -(z / max) * 30;
    const py = (x / max) * 30;
    this.el.tiltDot.style.transform = `translate(-50%, -50%) translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`;

    if (mode !== this.last.mode) {
      this.last.mode = mode;
      this.el.tiltMode.textContent = mode === 'hard' ? '硬核 · C 回正' : '辅助 · 松开回正';
    }
  }

  setPaused(paused) {
    this.el.pause.textContent = paused ? '▶ 继续' : 'Ⅱ 暂停';
  }
}
