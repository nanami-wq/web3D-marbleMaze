import * as THREE from 'three';
import { CAMERA, WORLD } from '../config.js';

/** 舞台：渲染器 / 场景 / 相机 / 光照 / 天空 / 主循环 */
export function createApp(container) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(WORLD.fog.color, WORLD.fog.near, WORLD.fog.far);

  const camera = new THREE.PerspectiveCamera(
    CAMERA.fov,
    window.innerWidth / window.innerHeight,
    0.5,
    500,
  );
  camera.position.set(0, CAMERA.height, CAMERA.back);
  camera.lookAt(0, CAMERA.lookHeight, 0);

  const hemisphere = new THREE.HemisphereLight(0xfff2dd, 0x8a5a34, 1.0);
  scene.add(hemisphere);

  const sunDirection = new THREE.Vector3(...WORLD.sunDirection).normalize();
  const sunLight = new THREE.DirectionalLight(0xfff4d6, 1.9);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  Object.assign(sunLight.shadow.camera, {
    left: -WORLD.shadowRadius,
    right: WORLD.shadowRadius,
    top: WORLD.shadowRadius,
    bottom: -WORLD.shadowRadius,
    near: 1,
    far: 120,
  });
  sunLight.shadow.bias = -0.0008;
  sunLight.shadow.camera.updateProjectionMatrix();
  sunLight.position.copy(sunDirection).multiplyScalar(55);
  scene.add(sunLight, sunLight.target);

  buildSky(scene, sunDirection);

  function handleResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', handleResize);

  const clock = new THREE.Clock();

  function start(update) {
    let elapsed = 0;
    renderer.setAnimationLoop(() => {
      const dt = Math.min(clock.getDelta(), 0.033);
      elapsed += dt;
      update(dt, elapsed);
      renderer.render(scene, camera);
    });
  }

  return { renderer, scene, camera, sunLight, start };
}

function buildSky(scene, sunDirection) {
  const skyMaterial = new THREE.ShaderMaterial({
    uniforms: {
      topColor: { value: new THREE.Color(WORLD.sky.top) },
      bottomColor: { value: new THREE.Color(WORLD.sky.bottom) },
    },
    vertexShader: /* glsl */`
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition).y;
        float k = pow(clamp(h * 0.5 + 0.5, 0.0, 1.0), 1.4);
        gl_FragColor = vec4(mix(bottomColor, topColor, k), 1.0);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });

  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), skyMaterial);
  scene.add(sky);

  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(14, 20, 14),
    new THREE.MeshBasicMaterial({ color: 0xfff5b8, fog: false }),
  );
  sun.position.copy(sunDirection).multiplyScalar(300);
  scene.add(sun);
}
