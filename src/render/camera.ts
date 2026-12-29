import * as THREE from 'three';

export type CameraMode = 'chase' | 'hood' | 'cockpit';

export const CAMERA_MODES: CameraMode[] = ['chase', 'hood', 'cockpit'];
export function nextCameraMode(mode: CameraMode): CameraMode {
  return CAMERA_MODES[(CAMERA_MODES.indexOf(mode) + 1) % CAMERA_MODES.length];
}

export interface CarTransform { pos: { x: number; y: number; z: number }; quat: { x: number; y: number; z: number; w: number }; }

export function updateCamera(camera: THREE.PerspectiveCamera, car: CarTransform, mode: CameraMode, steerAngle: number): void {
  const q = new THREE.Quaternion(car.quat.x, car.quat.y, car.quat.z, car.quat.w);
  const forward = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
  if (mode === 'chase') {
    camera.position.copy(new THREE.Vector3(car.pos.x, car.pos.y, car.pos.z)).addScaledVector(forward, -9).addScaledVector(up, 4.5);
    camera.lookAt(new THREE.Vector3(car.pos.x, car.pos.y + 1, car.pos.z).addScaledVector(forward, 10));
  } else if (mode === 'hood') {
    camera.position.copy(new THREE.Vector3(car.pos.x, car.pos.y, car.pos.z)).addScaledVector(forward, 2.0).addScaledVector(up, 1.4);
    camera.lookAt(new THREE.Vector3(car.pos.x, car.pos.y + 1.2, car.pos.z).addScaledVector(forward, 20));
  } else {
    camera.position.copy(new THREE.Vector3(car.pos.x, car.pos.y, car.pos.z)).addScaledVector(forward, 0.2).addScaledVector(up, 1.1);
    camera.lookAt(new THREE.Vector3(car.pos.x, car.pos.y + 1.1, car.pos.z).addScaledVector(forward, 20));
    camera.rotateY(steerAngle * 0.3); // subtle steering-wheel feel
  }
  camera.updateProjectionMatrix();
}
