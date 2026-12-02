import * as THREE from 'three';
import { BALL } from '../config.js';
import { toon, outlineMaterial } from '../core/materials.js';
import { createMarbleTexture } from '../core/textures.js';

/**
 * 钢珠。
 *
 * 它是棋盘（tilt 组）的子节点，所以位置/速度都用棋盘局部坐标：
 * 棋盘倾斜多少，重力就沿盘面投影多少，物理和画面天然对齐。
 */
export class Ball {
  /** @param {THREE.Group} parent 棋盘的 tilt 组 */
  constructor(parent) {
    this.texture = createMarbleTexture(0xdfe6f2, 0x4a5a7a);
    this.geometry = new THREE.SphereGeometry(BALL.radius, 24, 18);
    this.material = toon(0xffffff, { map: this.texture });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    const outline = new THREE.Mesh(this.geometry, outlineMaterial);
    outline.scale.setScalar(1.05);
    this.mesh.add(outline);
    parent.add(this.mesh);

    this.shadowGeometry = new THREE.CircleGeometry(BALL.radius * 1.3, 20);
    this.shadowMaterial = new THREE.MeshBasicMaterial({
      color: 0x000000, transparent: true, opacity: 0.16, depthWrite: false,
    });
    this.shadow = new THREE.Mesh(this.shadowGeometry, this.shadowMaterial);
    this.shadow.rotation.x = -Math.PI / 2;
    parent.add(this.shadow);

    this.x = 0;
    this.z = 0;
    this.prevX = 0;
    this.prevZ = 0;
    this.vx = 0;
    this.vz = 0;
    this.state = 'idle';
    this.fallTime = 0;
    this.goalTime = 0;
    this.rollAxis = new THREE.Vector3();
    this.quaternion = new THREE.Quaternion();
  }

  /** @param {{x:number,z:number}} pos 棋盘局部坐标 */
  reset(pos) {
    this.x = pos.x;
    this.z = pos.z;
    this.prevX = pos.x;
    this.prevZ = pos.z;
    this.vx = 0;
    this.vz = 0;
    this.state = 'rolling';
    this.fallTime = 0;
    this.goalTime = 0;

    this.mesh.visible = true;
    this.mesh.scale.setScalar(1);
    this.mesh.position.set(this.x, BALL.radius + 0.02, this.z);
    this.mesh.quaternion.identity();

    this.shadow.visible = true;
    this.shadow.position.set(this.x, 0.03, this.z);
  }

  /**
   * @param {number} dt
   * @param {{x:number,z:number}} tilt 当前棋盘倾角（弧度）
   * @param {ReturnType<import('../world/board.js').createBoard>} board
   */
  update(dt, tilt, board) {
    if (this.state === 'rolling') {
      // 记录上一帧位置：高速时球可能一帧从洞的一侧跳到另一侧，
      // 只查当前点会"漏洞"，所以碰撞检测要用这一小段轨迹。
      this.prevX = this.x;
      this.prevZ = this.z;

      const g = 9.8 * BALL.gravityScale;
      this.vx += -g * Math.sin(tilt.z) * dt;
      this.vz += g * Math.sin(tilt.x) * dt;

      const drag = Math.exp(-BALL.drag * dt);
      this.vx *= drag;
      this.vz *= drag;

      let speed = Math.hypot(this.vx, this.vz);
      if (speed > BALL.maxSpeed) {
        const k = BALL.maxSpeed / speed;
        this.vx *= k;
        this.vz *= k;
        speed = BALL.maxSpeed;
      }
      if (speed < 0.02 && Math.abs(tilt.x) + Math.abs(tilt.z) < 0.01) {
        this.vx = 0;
        this.vz = 0;
        speed = 0;
      }

      this.x += this.vx * dt;
      this.z += this.vz * dt;

      this.#collideWalls(board);
      this.#clampToBoard(board);

      if (speed > 0.01) {
        this.rollAxis.set(this.vz, 0, -this.vx).normalize();
        this.quaternion.setFromAxisAngle(this.rollAxis, (speed * dt) / BALL.radius);
        this.mesh.quaternion.premultiply(this.quaternion);
      }

      this.mesh.position.set(this.x, BALL.radius + 0.02, this.z);
      this.shadow.position.set(this.x, 0.03, this.z);
    } else if (this.state === 'falling') {
      this.fallTime += dt;
      const t = Math.min(1, this.fallTime / 0.8);
      this.mesh.position.y = (BALL.radius + 0.02) - t * t * 2.2;
      this.mesh.scale.setScalar(1 - t * 0.6);
      this.shadow.visible = false;
      if (t >= 1) this.state = 'fallen';
    } else if (this.state === 'goal') {
      this.goalTime += dt;
      const hop = Math.sin(Math.min(Math.PI, this.goalTime * 6));
      this.mesh.position.y = (BALL.radius + 0.02) + hop * 0.45;
      this.mesh.rotation.y += dt * 6;
    }
  }

  /**
   * 掉进洞里：吸附到洞心，然后往下沉。
   * @param {{x:number,z:number}} hole
   */
  fall(hole) {
    if (this.state !== 'rolling') return;
    this.state = 'falling';
    this.fallTime = 0;
    this.vx = 0;
    this.vz = 0;
    this.x = hole.x;
    this.z = hole.z;
    this.prevX = hole.x;
    this.prevZ = hole.z;
    this.mesh.position.set(hole.x, BALL.radius + 0.02, hole.z);
  }

  /** 到终点了：跳一下 */
  reachGoal() {
    if (this.state !== 'rolling') return;
    this.state = 'goal';
    this.goalTime = 0;
    this.vx = 0;
    this.vz = 0;
  }

  #collideWalls(board) {
    const r = BALL.radius;
    for (const w of board.walls) {
      const dx = this.x - w.x;
      const dz = this.z - w.z;
      const px = w.half + r - Math.abs(dx);
      const pz = w.half + r - Math.abs(dz);
      if (px <= 0 || pz <= 0) continue;

      if (px < pz) {
        this.x += (dx >= 0 ? 1 : -1) * px;
        this.vx = -this.vx * BALL.bounce;
      } else {
        this.z += (dz >= 0 ? 1 : -1) * pz;
        this.vz = -this.vz * BALL.bounce;
      }
    }
  }

  #clampToBoard(board) {
    const bx = board.width / 2 - BALL.radius - 0.06;
    const bz = board.depth / 2 - BALL.radius - 0.06;
    if (this.x < -bx) { this.x = -bx; this.vx = Math.abs(this.vx) * BALL.bounce; }
    if (this.x > bx) { this.x = bx; this.vx = -Math.abs(this.vx) * BALL.bounce; }
    if (this.z < -bz) { this.z = -bz; this.vz = Math.abs(this.vz) * BALL.bounce; }
    if (this.z > bz) { this.z = bz; this.vz = -Math.abs(this.vz) * BALL.bounce; }
  }

  /** 换关卡时释放 */
  dispose() {
    this.mesh.removeFromParent();
    this.shadow.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
    this.texture.dispose();
    this.shadowGeometry.dispose();
    this.shadowMaterial.dispose();
  }
}
