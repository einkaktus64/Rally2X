import * as THREE from 'three';
import { WebGPURenderer } from 'three/webgpu';
import { heightAt } from '../core/types';
import { lerp } from '../core/loop';
import { STAGE_POINTS, CHECKPOINT_DISTANCES, pointAtDistance } from '../race/stage';

export type RendererKind = 'webgpu' | 'webgl2';

export async function createRenderer(canvas: HTMLCanvasElement): Promise<{ renderer: THREE.WebGLRenderer | WebGPURenderer; kind: RendererKind }> {
  if (typeof window !== 'undefined' && window.location.search.includes('force-webgl2')) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    r.setSize(window.innerWidth, window.innerHeight);
    return { renderer: r, kind: 'webgl2' };
  }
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

export interface SceneData { scene: THREE.Scene; carMesh: THREE.Group; wheels: THREE.Group[]; camera: THREE.PerspectiveCamera }

export function buildScene(): SceneData {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87a8c8);
  scene.fog = new THREE.Fog(0x87a8c8, 60, 300);
  const sun = new THREE.DirectionalLight(0xffe0b0, 2.2);
  sun.position.set(30, 40, 20); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xbdd0e8, 0x5a6a4a, 0.9));

  // Terrain mesh displaced by heightAt (visual; physics uses cuboids).
  const seg = 50;
  const geo = new THREE.PlaneGeometry(200, 200, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
  }
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x5a6a4a, roughness: 1 }));
  ground.receiveShadow = true; scene.add(ground);

  // Surface strips along the track (x bands, |z| <= 6).
  const strip = (x0: number, x1: number, color: number, label: string) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 12), new THREE.MeshStandardMaterial({ color, roughness: 1 }));
    m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0.05, 0); m.receiveShadow = true;
    scene.add(m);
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xe8a33a }));
    sign.position.set(x0, 0.5, 6.5); scene.add(sign); void label;
  };
  strip(-60, -40, 0x9a8a6a, 'gravel skidpad');
  strip(-40, -20, 0xc8d8e8, 'ice');
  strip(-20, 10, 0x8a8a7a, 'tarmac');
  strip(10, 20, 0x6a5a3a, 'mud bumps');
  strip(20, 30, 0xd8e8f0, 'snow');
  strip(30, 80, 0x8a8a7a, 'tarmac jump + hairpin');

  // Cones: skidpad, hairpin turn, jump markers.
  const coneGeo = new THREE.ConeGeometry(0.35, 0.9, 12);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xe8a33a, roughness: 0.6 });
  const coneAt = (x: number, z: number) => {
    const c = new THREE.Mesh(coneGeo, coneMat);
    c.position.set(x, 0.45, z); c.castShadow = true; scene.add(c);
  };
  for (let i = 0; i < 6; i++) coneAt(-58 + i * 3, i % 2 === 0 ? -5 : 5);
  for (let i = 0; i < 6; i++) coneAt(62 + i * 2, -4 + i * 1.6); // hairpin gate
  coneAt(30, -6); coneAt(30, 6); coneAt(42, -6); coneAt(42, 6);

  // Trees off the track.
  const trunkGeo = new THREE.CylinderGeometry(0.25, 0.35, 3, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5a3a24, roughness: 1 });
  const leafGeo = new THREE.SphereGeometry(2.2, 12, 8);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3a6a35, roughness: 1 });
  for (let i = 0; i < 12; i++) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(trunkGeo, trunkMat); trunk.position.y = 1.5;
    const leaf = new THREE.Mesh(leafGeo, leafMat); leaf.position.y = 4.2; leaf.castShadow = true;
    tree.add(trunk, leaf);
    tree.position.set(-60 + (i % 4) * 20, 0, i % 2 === 0 ? -18 : 18);
    scene.add(tree);
  }

  // Test car: separate body, glass, lights, steerable front wheels.
  const carMesh = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xc03030, roughness: 0.35, metalness: 0.2 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.1, 2.0), bodyMat);
  body.position.y = 0.75; body.castShadow = true; carMesh.add(body);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.8, 1.8), new THREE.MeshStandardMaterial({ color: 0x101828, roughness: 0.1, metalness: 0.9 }));
  glass.position.set(-0.2, 1.55, 0); carMesh.add(glass);
  const wheels: THREE.Group[] = [];
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
  for (const [wx, wz] of [[2.0, 1.0], [2.0, -1.0], [-2.0, 1.0], [-2.0, -1.0]]) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, 0.45, wz);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 16), wheelMat);
    wheel.rotation.x = Math.PI / 2;
    pivot.add(wheel);
    carMesh.add(pivot); wheels.push(pivot);
  }
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffd080, emissiveIntensity: 1.5 });
  for (const side of [1, -1]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.4), lampMat);
    lamp.position.set(2.25, 0.9, side * 0.7); carMesh.add(lamp);
  }
  buildStageRoad(scene);
  scene.add(carMesh);
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 500);
  return { scene, carMesh, wheels, camera };
}

export function buildStageRoad(scene: THREE.Scene): void {
  const W = 5;
  const positions: number[] = [];
  const indices: number[] = [];
  for (const p of STAGE_POINTS) {
    // perpendicular of incoming segment (or next for first point)
    const next = STAGE_POINTS[STAGE_POINTS.indexOf(p) + 1] ?? p;
    const prev = STAGE_POINTS[STAGE_POINTS.indexOf(p) - 1] ?? p;
    const dx = (next.x - prev.x) || (p.x - prev.x); const dz = (next.z - prev.z) || (p.z - prev.z);
    const len = Math.hypot(dx, dz) || 1;
    const px = (-dz / len) * W; const pz = (dx / len) * W;
    positions.push(p.x + px, p.h + 0.02, p.z + pz, p.x - px, p.h + 0.02, p.z - pz);
  }
  for (let i = 0; i < STAGE_POINTS.length - 1; i++) {
    const a = i * 2; const b = a + 1; const c = a + 2; const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(positions), 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const road = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x9a8a6a, roughness: 1 }));
  road.receiveShadow = true;
  scene.add(road);
  const postMat = new THREE.MeshStandardMaterial({ color: 0xe8a33a, roughness: 0.6 });
  for (const d of CHECKPOINT_DISTANCES) {
    const p = pointAtDistance(d);
    for (const side of [1, -1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.2, 0.3), postMat);
      post.position.set(p.x + side * 6, 1.1, p.z);
      scene.add(post);
    }
  }
}

export function createGhostMesh(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.5 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.1, 2.0), mat);
  body.position.y = 0.75;
  g.add(body);
  return g;
}

export function placeCar(carMesh: THREE.Group, wheels: THREE.Group[], prev: { pos: { x: number; y: number; z: number }; quat: { x: number; y: number; z: number; w: number } }, current: { pos: { x: number; y: number; z: number }; quat: { x: number; y: number; z: number; w: number } }, alpha: number, steerAngle: number): void {
  const x = lerp(prev.pos.x, current.pos.x, alpha);
  const y = lerp(prev.pos.y, current.pos.y, alpha);
  const z = lerp(prev.pos.z, current.pos.z, alpha);
  carMesh.position.set(x, y - 0.5, z);
  carMesh.quaternion.set(
    lerp(prev.quat.x, current.quat.x, alpha),
    lerp(prev.quat.y, current.quat.y, alpha),
    lerp(prev.quat.z, current.quat.z, alpha),
    lerp(prev.quat.w, current.quat.w, alpha),
  ).normalize();
  wheels[0].rotation.y = steerAngle; wheels[1].rotation.y = steerAngle;
}
