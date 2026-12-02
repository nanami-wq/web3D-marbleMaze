import * as THREE from 'three';
import { BOARD, COLORS, WORLD } from '../config.js';
import { toon } from '../core/materials.js';
import { createFloorTexture, createWoodTexture } from '../core/textures.js';

/**
 * 把一行行字符拼成一张 3D 迷宫棋盘。
 *
 * 场景分两层：
 *   root  —— 桌面、底座立柱、桌边小方块（不跟着倾斜）
 *   tilt  —— 棋盘本身（跟着玩家输入绕 X/Z 倾斜）
 *
 * 钢珠挂在 tilt 里，所以物理全在"棋盘局部坐标"里算。
 *
 * @param {THREE.Scene} scene
 * @param {{name:string, rows:string[]}} level
 */
export function createBoard(scene, level) {
  const rows = level.rows;
  const rowCount = rows.length;
  const cols = rows[0].length;
  const cell = BOARD.cell;
  const width = cols * cell;
  const depth = rowCount * cell;
  const originX = -((cols - 1) / 2) * cell;
  const originZ = -((rowCount - 1) / 2) * cell;

  const root = new THREE.Group();
  const tilt = new THREE.Group();
  root.add(tilt);
  scene.add(root);

  const geometries = new Set();
  const materials = new Set();
  const textures = [];
  const keepGeometry = (g) => { geometries.add(g); return g; };
  const keepMaterial = (m) => { materials.add(m); return m; };

  const cellToLocal = (cx, cz, y = 0) => new THREE.Vector3(
    originX + cx * cell,
    y,
    originZ + cz * cell,
  );

  /* ---------- 桌面 ---------- */
  const woodTexture = createWoodTexture(COLORS.table, COLORS.tableDark);
  woodTexture.repeat.set(26, 26);
  textures.push(woodTexture);
  const table = new THREE.Mesh(
    keepGeometry(new THREE.PlaneGeometry(WORLD.tableSize, WORLD.tableSize)),
    keepMaterial(toon(0xffffff, { map: woodTexture })),
  );
  table.rotation.x = -Math.PI / 2;
  table.position.y = -4.0;
  table.receiveShadow = true;
  root.add(table);

  /* ---------- 棋盘下的圆毯：把暖色木头和米色盘面隔开 ---------- */
  const matRadius = Math.min(width, depth) * 0.95;
  const mat = new THREE.Mesh(
    keepGeometry(new THREE.CircleGeometry(matRadius, 48)),
    keepMaterial(toon(COLORS.mat)),
  );
  mat.rotation.x = -Math.PI / 2;
  mat.position.y = -3.94;
  mat.receiveShadow = true;
  root.add(mat);

  const matRim = new THREE.Mesh(
    keepGeometry(new THREE.TorusGeometry(matRadius, 0.12, 8, 64)),
    keepMaterial(toon(COLORS.matRim)),
  );
  matRim.rotation.x = Math.PI / 2;
  matRim.position.y = -3.92;
  root.add(matRim);

  /* ---------- 立柱：棋盘像放在一个转轴上 ---------- */
  const pedestal = new THREE.Mesh(
    keepGeometry(new THREE.CylinderGeometry(2.4, 3.0, 2.8, 18)),
    keepMaterial(toon(COLORS.boardSide)),
  );
  pedestal.position.y = -2.6;
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  root.add(pedestal);

  const collar = new THREE.Mesh(
    keepGeometry(new THREE.TorusGeometry(2.42, 0.12, 8, 24)),
    keepMaterial(toon(COLORS.goal)),
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = -1.2;
  root.add(collar);

  /* ---------- 棋盘底座 ---------- */
  const base = new THREE.Mesh(
    keepGeometry(new THREE.BoxGeometry(width + 1.3, 1.2, depth + 1.3)),
    keepMaterial(toon(COLORS.boardSide)),
  );
  base.position.y = -0.6;
  base.castShadow = true;
  base.receiveShadow = true;
  tilt.add(base);

  /* ---------- 盘面 ---------- */
  const floorTexture = createFloorTexture({
    cols,
    rows: rowCount,
    floor: COLORS.floor,
    line: COLORS.floorLine,
  });
  textures.push(floorTexture);
  const floor = new THREE.Mesh(
    keepGeometry(new THREE.PlaneGeometry(width, depth)),
    keepMaterial(toon(0xffffff, { map: floorTexture })),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.02;
  floor.receiveShadow = true;
  tilt.add(floor);

  /* ---------- 解析字符 ---------- */
  const walls = [];
  const holes = [];
  const stars = [];
  let startCell = { x: 1, z: 1 };
  let goalCell = { x: cols - 2, z: rowCount - 2 };

  const wallGeometry = keepGeometry(new THREE.BoxGeometry(cell, BOARD.wallHeight, cell));
  const capGeometry = keepGeometry(new THREE.BoxGeometry(cell * 0.94, 0.1, cell * 0.94));
  const wallMaterial = keepMaterial(toon(COLORS.wall));
  const capMaterial = keepMaterial(toon(COLORS.wallTop));
  const holeMaterial = keepMaterial(new THREE.MeshBasicMaterial({ color: COLORS.hole }));
  const rimMaterial = keepMaterial(toon(COLORS.holeRim));
  const starMaterial = keepMaterial(toon(COLORS.star, { emissive: 0x6a4a00, emissiveIntensity: 1 }));
  const starHaloMaterial = keepMaterial(new THREE.MeshBasicMaterial({
    color: 0xffe08a,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  const ringMaterial = keepMaterial(new THREE.MeshBasicMaterial({
    color: 0xfff3b0, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false,
  }));

  const holeGeometry = keepGeometry(new THREE.CircleGeometry(0.62, 24));
  const holeRimGeometry = keepGeometry(new THREE.TorusGeometry(0.62, 0.07, 8, 24));
  const starGeometry = keepGeometry(new THREE.OctahedronGeometry(0.38, 0));
  const starHaloGeometry = keepGeometry(new THREE.SphereGeometry(0.5, 12, 10));
  const starRingGeometry = keepGeometry(new THREE.RingGeometry(0.36, 0.6, 20));

  for (let z = 0; z < rowCount; z++) {
    for (let x = 0; x < cols; x++) {
      const ch = rows[z][x];
      const p = cellToLocal(x, z);

      if (ch === '#') {
        const wall = new THREE.Mesh(wallGeometry, wallMaterial);
        wall.position.set(p.x, BOARD.wallHeight / 2, p.z);
        wall.castShadow = true;
        wall.receiveShadow = true;
        tilt.add(wall);

        const cap = new THREE.Mesh(capGeometry, capMaterial);
        cap.position.set(p.x, BOARD.wallHeight + 0.05, p.z);
        cap.castShadow = true;
        tilt.add(cap);

        walls.push({ x: p.x, z: p.z, half: cell / 2 });
      } else if (ch === 'O') {
        const hole = new THREE.Mesh(holeGeometry, holeMaterial);
        hole.rotation.x = -Math.PI / 2;
        hole.position.set(p.x, 0.03, p.z);
        tilt.add(hole);

        const rim = new THREE.Mesh(holeRimGeometry, rimMaterial);
        rim.rotation.x = Math.PI / 2;
        rim.position.set(p.x, 0.035, p.z);
        rim.castShadow = true;
        tilt.add(rim);

        holes.push({ x: p.x, z: p.z, radius: 0.62 });
      } else if (ch === '*') {
        const star = new THREE.Mesh(starGeometry, starMaterial);
        star.position.set(p.x, 0.78, p.z);
        star.castShadow = true;
        const halo = new THREE.Mesh(starHaloGeometry, starHaloMaterial);
        star.add(halo);
        tilt.add(star);

        const ring = new THREE.Mesh(starRingGeometry, ringMaterial);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(p.x, 0.035, p.z);
        tilt.add(ring);

        stars.push({
          x: p.x,
          z: p.z,
          mesh: star,
          ring,
          baseY: 0.75,
          phase: Math.random() * Math.PI * 2,
          collected: false,
        });
      } else if (ch === 'S') {
        startCell = { x, z };
      } else if (ch === 'G') {
        goalCell = { x, z };
      }
    }
  }

  /* ---------- 起点 ---------- */
  const start = cellToLocal(startCell.x, startCell.z);
  const startRing = new THREE.Mesh(
    keepGeometry(new THREE.RingGeometry(0.42, 0.5, 24)),
    keepMaterial(new THREE.MeshBasicMaterial({
      color: 0x2fc79a, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false,
    })),
  );
  startRing.rotation.x = -Math.PI / 2;
  startRing.position.set(start.x, 0.035, start.z);
  tilt.add(startRing);

  /* ---------- 终点 ---------- */
  const goal = cellToLocal(goalCell.x, goalCell.z);
  const goalRing = new THREE.Mesh(
    keepGeometry(new THREE.TorusGeometry(0.55, 0.07, 8, 28)),
    keepMaterial(toon(COLORS.goal)),
  );
  goalRing.rotation.x = Math.PI / 2;
  goalRing.position.set(goal.x, 0.06, goal.z);
  tilt.add(goalRing);

  const goalPad = new THREE.Mesh(
    keepGeometry(new THREE.CircleGeometry(0.55, 24)),
    keepMaterial(new THREE.MeshBasicMaterial({
      color: COLORS.goal, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false,
    })),
  );
  goalPad.rotation.x = -Math.PI / 2;
  goalPad.position.set(goal.x, 0.03, goal.z);
  tilt.add(goalPad);

  const pole = new THREE.Mesh(
    keepGeometry(new THREE.CylinderGeometry(0.035, 0.035, 1.3, 6)),
    keepMaterial(toon(0x6b4326)),
  );
  pole.position.set(goal.x, 0.65, goal.z);
  pole.castShadow = true;
  tilt.add(pole);

  const flag = new THREE.Mesh(
    keepGeometry(new THREE.BoxGeometry(0.5, 0.3, 0.04)),
    keepMaterial(toon(0xe0563c)),
  );
  flag.position.set(goal.x + 0.27, 1.1, goal.z);
  tilt.add(flag);

  /* ---------- 桌边小方块 ---------- */
  const toyColors = [0xe0563c, 0x2fc79a, 0xffc857, 0x4f8fcf];
  for (let i = 0; i < 6; i++) {
    const size = 0.8 + Math.random() * 0.8;
    const block = new THREE.Mesh(
      keepGeometry(new THREE.BoxGeometry(size, size, size)),
      keepMaterial(toon(toyColors[i % toyColors.length])),
    );
    const angle = Math.random() * Math.PI * 2;
    const radius = matRadius + 2 + Math.random() * 5;
    block.position.set(Math.cos(angle) * radius, -4 + size / 2, Math.sin(angle) * radius);
    block.rotation.y = Math.random() * Math.PI;
    block.castShadow = true;
    root.add(block);
  }

  const dispose = () => {
    scene.remove(root);
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    for (const texture of textures) texture.dispose();
  };

  return {
    root,
    tilt,
    cols,
    rows: rowCount,
    cell,
    width,
    depth,
    walls,
    holes,
    stars,
    start,
    goal: { x: goal.x, z: goal.z, radius: 0.55 },
    cellToLocal,
    update(dt, time) {
      for (const star of stars) {
        if (star.collected) continue;
        star.mesh.rotation.y += dt * 1.6;
        star.mesh.position.y = star.baseY + Math.sin(time * 2.2 + star.phase) * 0.08;
        star.ring.scale.setScalar(1 + Math.sin(time * 3 + star.phase) * 0.08);
      }
      goalRing.scale.setScalar(1 + Math.sin(time * 2.4) * 0.05);
      flag.rotation.z = Math.sin(time * 3.2) * 0.12;
    },
    dispose,
  };
}
