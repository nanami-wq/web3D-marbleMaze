/**
 * 音效：滚动声 + 吃星/掉落/通关提示，全部 Web Audio 合成。
 * 滚动声是一个常驻的带通噪声，音量和音高跟着球速走。
 */
class GameAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.rollGain = null;
    this.rollFilter = null;
    this.enabled = true;
    this.onToggle = null;
  }

  init() {
    if (this.ctx) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    this.ctx = new AudioContextClass();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.enabled ? 0.55 : 0;
    this.master.connect(this.ctx.destination);

    // 滚动噪声
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    this.rollFilter = this.ctx.createBiquadFilter();
    this.rollFilter.type = 'bandpass';
    this.rollFilter.frequency.value = 500;
    this.rollFilter.Q.value = 0.7;

    this.rollGain = this.ctx.createGain();
    this.rollGain.gain.value = 0;

    noise.connect(this.rollFilter);
    this.rollFilter.connect(this.rollGain);
    this.rollGain.connect(this.master);
    noise.start();
  }

  resume() {
    if (this.ctx?.state === 'suspended') this.ctx.resume();
  }

  /** @param {number} speed 钢珠速度 */
  setRoll(speed) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const gain = Math.min(0.16, Math.max(0, speed) * 0.022);
    this.rollGain.gain.setTargetAtTime(gain, now, 0.06);
    this.rollFilter.frequency.setTargetAtTime(320 + Math.max(0, speed) * 75, now, 0.1);
  }

  blip(frequency, duration, type = 'square', volume = 0.12, endFrequency = null) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const oscillator = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (endFrequency) {
      oscillator.frequency.exponentialRampToValueAtTime(endFrequency, now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  star() {
    this.blip(1180, 0.08, 'square', 0.12, 1560);
    setTimeout(() => this.blip(1560, 0.12, 'square', 0.09, 1980), 70);
  }

  start() {
    this.blip(440, 0.1, 'triangle', 0.12, 660);
    setTimeout(() => this.blip(660, 0.16, 'triangle', 0.12, 990), 110);
  }

  fall() {
    this.blip(320, 0.45, 'sawtooth', 0.14, 60);
  }

  win() {
    [0, 110, 220, 330].forEach((delay, i) => {
      setTimeout(() => this.blip(523 + i * 130, 0.22, 'square', 0.11), delay);
    });
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.master) this.master.gain.value = this.enabled ? 0.55 : 0;
    this.onToggle?.(this.enabled);
    return this.enabled;
  }
}

export const audio = new GameAudio();
