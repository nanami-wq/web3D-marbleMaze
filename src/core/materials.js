import * as THREE from 'three';
import { COLORS } from '../config.js';
import { createToonGradient } from './textures.js';

const gradientMap = createToonGradient(4);

/** 卡通材质 */
export function toon(color, extra = {}) {
  return new THREE.MeshToonMaterial({ color, gradientMap, ...extra });
}

/** 黑色描边材质 */
export const outlineMaterial = new THREE.MeshBasicMaterial({
  color: COLORS.outline,
  side: THREE.BackSide,
});

/** 给网格加一份描边副本（同一父节点） */
export function addOutline(mesh, scale = 1.06) {
  const outline = new THREE.Mesh(mesh.geometry, outlineMaterial);
  outline.position.copy(mesh.position);
  outline.rotation.copy(mesh.rotation);
  outline.scale.setScalar(scale);
  return outline;
}
