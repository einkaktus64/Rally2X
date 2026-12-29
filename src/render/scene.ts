import * as THREE from 'three';
import { WebGPURenderer } from 'three/webgpu';
import type { CarState } from '../vehicle/testCar';
import { lerp } from '../core/loop';

export type RendererKind = 'webgpu' | 'webgl2';

export async function createRenderer(canvas: HTMLCanvasElement): Promise<{ renderer: THREE.WebGLRenderer | WebGPURenderer; kind: RendererKind }> {
  try {
    const r = new WebGPURenderer({ canvas, antialias: true });
    await r.init();
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    r.setSize(window.innerWidth, window.innerHeight);
    return { renderer: r, kind: 'webgpu' };
  } catch {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    r.setSize(window.innerWidth, window.innerHeight);
    return { renderer: r, kind: 'webgl2' };
  }
}

export function buildScene(): { scene: THREE.Scene; carMesh: THREE.Group; camera: THREE.PerspectiveCamera } {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87a8c8);
  scene.fog = new THREE.Fog(0x87a8c8, 60, 300);

  const sun = new THREE.DirectionalLight(0xffe0b0, 2.2);
  sun.position.set(30, 40, 20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xbdd0e8, 0x5a6a4a, 0.9));

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400),
    new THREE.MeshStandardMaterial({ color: 0x5a6a4a, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 160),
    new THREE.MeshStandardMaterial({ color: 0x8a8a7a, roughness: 1 }),
  );
  road.rotation.x = -Math.PI / 2;
  road.position.y = 0.02;
  road.receiveShadow = true;
  scene.add(road);

  // Cones along the road (test track markers)
  const coneGeo = new THREE.ConeGeometry(0.35, 0.9, 12);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xe8a33a, roughness: 0.6 });
  for (let i = 0; i < 8; i++) {
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.set(i % 2 === 0 ? -6 : 6, 0.45, -70 + i * 20);
    cone.castShadow = true;
    scene.add(cone);
  }

  // Simple trees (instanced-style group; LOD/instancing lands in Phase 3)
  const trunkGeo = new THREE.CylinderGeometry(0.25, 0.35, 3, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a3a24, roughness: 1 });
  const leafGeo = new THREE.SphereGeometry(2.2, 12, 8);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3a6a35, roughness: 1 });
  for (let i = 0; i < 12; i++) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 1.5;
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.position.y = 4.2;
    leaf.castShadow = true;
    tree.add(trunk, leaf);
    tree.position.set(-40 + (i % 4) * 12, 0, -60 + Math.floor(i / 4) * 40);
    scene.add(tree);
  }

  // Test car: separate body, wheels, glass, lights
  const carMesh = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xc03030, roughness: 0.35, metalness: 0.2 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.1, 2.0), bodyMat);
  body.position.y = 0.75;
  body.castShadow = true;
  carMesh.add(body);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x101828, roughness: 0.1, metalness: 0.9 });
  const glass = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.8, 1.8), glassMat);
  glass.position.set(-0.2, 1.55, 0);
  carMesh.add(glass);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
  for (const [wx, wz] of [[2.0, 1.0], [2.0, -1.0], [-2.0, 1.0], [-2.0, -1.0]]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 16), wheelMat);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(wx, 0.45, wz);
    carMesh.add(wheel);
  }
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffd080, emissiveIntensity: 1.5 });
  for (const side of [1, -1]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.4), lampMat);
    lamp.position.set(2.25, 0.9, side * 0.7);
    carMesh.add(lamp);
  }
  scene.add(carMesh);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 500);
  return { scene, carMesh, camera };
}

export function placeCar(carMesh: THREE.Group, prev: CarState, current: CarState, alpha: number): void {
  const x = lerp(prev.x, current.x, alpha);
  const z = lerp(prev.z, current.z, alpha);
  const heading = lerp(prev.heading, current.heading, alpha);
  carMesh.position.set(x, 0, z);
  carMesh.rotation.y = heading;
}
