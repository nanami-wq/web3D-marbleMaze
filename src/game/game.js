import * as THREE from 'three';
import { BALL, CAMERA, TILT } from '../config.js';
import { readJson, writeJson } from '../core/storage.js';
import { createBoard } from '../world/board.js';
import { Ball } from './ball.js';
import { LEVELS } from './levels.js';

const PROGRESS_KEY = 'progress';
const MODE_KEY = 'controlMode';

/**
 * 游戏状态机：
 *   menu → playing → (clear / falling → failed / paused) → next → … → finished
 *
 * 物理、倾斜、相机、计时、进度都在这里；棋盘和钢珠只管自己。
 */
export class Game {
  constructor({ scene, camera, hud, overlay, input, audio }) {
    this.scene = scene;
    this.camera = camera;
    this.hud = hud;
    this.overlay = overlay;
    this.input = input;
    this.audio = audio;

    this.progress = readJson(PROGRESS_KEY, { unlocked: 1, stars: {}, times: {} });
    this.levelIndex = Math.min(this.progress.unlocked - 1, LEVELS.length - 1);

    this.state = 'menu';
    this.tilt = { x: 0, z: 0 };
    this.timer = 0;
    this.starsCollected = 0;
    this.orbit = 0;
    this.time = 0;

    /** 'hard' = 倾斜保持（默认）；'assist' = 松开回正 */
    this.mode = readJson(MODE_KEY, 'hard');
    this.input.setMode(this.mode);

    this.board = null;
    this.ball = null;

    this.#bind();
    this.#loadLevel(this.levelIndex);
    this.overlay.setMode(this.mode);
    this.overlay.showMenu(this.#menuProgress());
    this.hud.hide();
  }

  /* ================= 对外 ================= */

  start() {
    this.audio.init();
    this.audio.resume();
    this.audio.start();

    if (this.state === 'finished' || this.progress.unlocked > LEVELS.length) this.levelIndex = 0;
    this.#loadLevel(this.levelIndex);
    this.state = 'playing';
    this.overlay.hide();
    this.hud.show();
    this.hud.setSound(this.audio.enabled);
  }

  /** 切换操作模式：硬核（保持倾斜）↔ 辅助（自动回正） */
  toggleMode() {
    this.mode = this.mode === 'hard' ? 'assist' : 'hard';
    this.input.setMode(this.mode);
    writeJson(MODE_KEY, this.mode);
    this.overlay.setMode(this.mode);
    this.hud.setTilt(0, 0, TILT.max, this.mode);
    this.tilt = { x: 0, z: 0 };
    if (this.board) this.board.tilt.rotation.set(0, 0, 0);
  }

  nextLevel() {
    if (this.levelIndex + 1 >= LEVELS.length) {
      this.state = 'finished';
      this.hud.hide();
      this.overlay.showFinished({
        totalStars: this.#totalStars(),
        totalStarCount: this.#totalStarCount(),
        totalTime: this.#totalTime(),
        levelCount: LEVELS.length,
      });
      return;
    }
    this.#loadLevel(this.levelIndex + 1);
    this.state = 'playing';
    this.overlay.hide();
    this.hud.show();
  }

  retry() {
    this.#loadLevel(this.levelIndex);
    this.state = 'playing';
    this.overlay.hide();
    this.hud.show();
  }

  toMenu() {
    this.state = 'menu';
    this.#loadLevel(this.levelIndex);
    this.overlay.showMenu(this.#menuProgress());
    this.hud.hide();
  }

  clearProgress() {
    this.progress = { unlocked: 1, stars: {}, times: {} };
    writeJson(PROGRESS_KEY, this.progress);
    this.levelIndex = 0;
    this.#loadLevel(0);
    this.state = 'menu';
    this.overlay.showMenu(this.#menuProgress());
    this.hud.hide();
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.overlay.showPause();
    this.hud.setPaused(true);
    this.audio.setRoll(0);
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.overlay.hide();
    this.hud.setPaused(false);
  }

  togglePause() {
    if (this.state === 'playing') this.pause();
    else if (this.state === 'paused') this.resume();
  }

  /** 空格 / 回车 */
  primary() {
    if (this.state === 'menu') this.start();
    else if (this.state === 'playing') this.pause();
    else if (this.state === 'paused') this.resume();
    else if (this.state === 'clear') this.nextLevel();
    else if (this.state === 'failed') this.retry();
    else if (this.state === 'finished') this.start();
  }

  /* ================= 每帧 ================= */

  update(dt, time) {
    this.time = time;

    if (this.state === 'menu') {
      this.#orbitCamera(dt);
      this.board.update(dt, time);
      return;
    }

    if (this.state === 'paused') return;

    // 倾斜：比赛时听输入，掉落/过关时回正
    const target = this.state === 'playing' ? this.input.readTilt(dt) : { x: 0, z: 0 };
    const k = 1 - Math.exp(-TILT.lerp * dt);
    this.tilt.x += (target.x * TILT.max - this.tilt.x) * k;
    this.tilt.z += (target.z * TILT.max - this.tilt.z) * k;
    this.board.tilt.rotation.x = this.tilt.x;
    this.board.tilt.rotation.z = this.tilt.z;
    this.hud.setTilt(this.tilt.x, this.tilt.z, TILT.max, this.mode);

    this.ball.update(dt, this.tilt, this.board);
    this.board.update(dt, time);

    const speed = Math.hypot(this.ball.vx, this.ball.vz);
    this.audio.setRoll(this.state === 'playing' ? speed : 0);

    if (this.state === 'playing') {
      this.timer += dt;
      this.hud.setTime(this.timer);
      this.#checkStars();
      this.#checkHazards();
    } else if (this.state === 'falling' && this.ball.state === 'fallen') {
      this.state = 'failed';
      this.overlay.showFailed({ levelName: LEVELS[this.levelIndex].name });
      this.hud.setPaused(false);
    }

    this.#followCamera(dt);
    this.hud.setStars(this.starsCollected, this.#starTotal(this.levelIndex));
  }

  /* ================= 内部 ================= */

  #bind() {
    this.input.onPrimary = () => this.primary();
    this.input.onPause = () => this.togglePause();
    this.input.onMute = () => {
      const enabled = this.audio.toggle();
      this.hud.setSound(enabled);
    };
    this.input.onRestart = () => {
      if (['playing', 'paused', 'clear', 'failed'].includes(this.state)) this.retry();
    };
    this.hud.onPause = () => this.togglePause();

    this.overlay.onStart = () => this.start();
    this.overlay.onNext = () => this.nextLevel();
    this.overlay.onRetry = () => this.retry();
    this.overlay.onReturn = () => this.toMenu();
    this.overlay.onResume = () => this.resume();
    this.overlay.onClearProgress = () => this.clearProgress();
    this.overlay.onToggleMode = () => this.toggleMode();
  }

  #loadLevel(index) {
    if (this.ball) this.ball.dispose();
    if (this.board) this.board.dispose();

    this.levelIndex = index;
    this.board = createBoard(this.scene, LEVELS[index]);
    this.ball = new Ball(this.board.tilt);
    this.ball.reset(this.board.start);

    this.tilt = { x: 0, z: 0 };
    this.board.tilt.rotation.set(0, 0, 0);
    this.input.resetTilt();
    this.timer = 0;
    this.starsCollected = 0;
    for (const star of this.board.stars) {
      star.collected = false;
      star.mesh.visible = true;
      star.ring.visible = true;
    }

    this.audio.setRoll(0);
    this.hud.setLevel(index, LEVELS.length);
    this.hud.setStars(0, this.#starTotal(index));
    this.hud.setTime(0);
    this.hud.setTilt(0, 0, TILT.max, this.mode);
  }

  #checkStars() {
    const ball = this.ball;
    const { prevX, prevZ, x, z } = ball;
    for (const star of this.board.stars) {
      if (star.collected) continue;
      if (segmentDistanceSq(prevX, prevZ, x, z, star.x, star.z) < 0.55 * 0.55) {
        star.collected = true;
        star.mesh.visible = false;
        star.ring.visible = false;
        this.starsCollected += 1;
        this.audio.star();
        this.hud.setStars(this.starsCollected, this.#starTotal(this.levelIndex));
      }
    }
  }

  #checkHazards() {
    const ball = this.ball;
    const { prevX, prevZ, x, z } = ball;

    for (const hole of this.board.holes) {
      // 用"上一帧 → 这一帧"的线段判洞，滚得再快也不会从洞上跳过去
      if (segmentDistanceSq(prevX, prevZ, x, z, hole.x, hole.z) < BALL.holeSink * BALL.holeSink) {
        this.ball.fall(hole);
        this.state = 'falling';
        this.audio.fall();
        this.audio.setRoll(0);
        return;
      }
    }

    const goal = this.board.goal;
    if (segmentDistanceSq(prevX, prevZ, x, z, goal.x, goal.z) < goal.radius * goal.radius) {
      this.#clearLevel();
    }
  }

  #clearLevel() {
    this.state = 'clear';
    this.audio.win();
    this.audio.setRoll(0);
    this.ball.reachGoal();

    const stars = Math.max(this.progress.stars[this.levelIndex] ?? 0, this.starsCollected);
    this.progress.stars[this.levelIndex] = stars;
    const best = this.progress.times[this.levelIndex];
    if (best === undefined || this.timer < best) this.progress.times[this.levelIndex] = this.timer;
    this.progress.unlocked = Math.max(this.progress.unlocked, this.levelIndex + 2);
    writeJson(PROGRESS_KEY, this.progress);

    this.hud.setPaused(false);
    this.overlay.showClear({
      levelName: LEVELS[this.levelIndex].name,
      time: this.timer,
      stars: this.starsCollected,
      starTotal: this.#starTotal(this.levelIndex),
      isLast: this.levelIndex === LEVELS.length - 1,
    });
  }

  #orbitCamera(dt) {
    this.orbit += dt * CAMERA.menuSpeed;
    const r = CAMERA.menuRadius;
    this.camera.position.set(
      Math.sin(this.orbit) * r,
      CAMERA.menuHeight,
      Math.cos(this.orbit) * r,
    );
    this.camera.lookAt(0, CAMERA.lookHeight, 0);
  }

  #followCamera(dt) {
    const target = new THREE.Vector3(
      this.ball.x * CAMERA.follow,
      CAMERA.lookHeight,
      this.ball.z * CAMERA.follow,
    );
    const desired = new THREE.Vector3(target.x, CAMERA.height, target.z + CAMERA.back);

    const k = 1 - Math.exp(-CAMERA.lerp * dt);
    this.camera.position.lerp(desired, k);
    this.camera.lookAt(target.x, target.y, target.z);
  }

  /* ================= 进度 ================= */

  #starTotal(index) {
    return LEVELS[index].rows.join('').split('*').length - 1;
  }

  #totalStars() {
    return Object.values(this.progress.stars).reduce((sum, n) => sum + n, 0);
  }

  #totalStarCount() {
    return LEVELS.reduce((sum, _, index) => sum + this.#starTotal(index), 0);
  }

  #totalTime() {
    return Object.values(this.progress.times).reduce((sum, t) => sum + t, 0);
  }

  #menuProgress() {
    return {
      unlocked: this.progress.unlocked,
      totalStars: this.#totalStars(),
      totalStarCount: this.#totalStarCount(),
      levelCount: LEVELS.length,
    };
  }
}

/**
 * 点 (cx,cz) 到线段 (ax,az)-(bx,bz) 的最近距离平方。
 * 用于高速滚动时检测"这一帧有没有从洞/星星/终点上经过"。
 */
function segmentDistanceSq(ax, az, bx, bz, cx, cz) {
  const abx = bx - ax;
  const abz = bz - az;
  const lengthSq = abx * abx + abz * abz;

  let t = 0;
  if (lengthSq > 0) {
    t = ((cx - ax) * abx + (cz - az) * abz) / lengthSq;
    t = Math.max(0, Math.min(1, t));
  }

  const dx = ax + abx * t - cx;
  const dz = az + abz * t - cz;
  return dx * dx + dz * dz;
}
