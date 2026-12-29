import type { InputState } from '../core/input';
import { SURFACE_GRIP, surfaceAt } from '../core/types';
import { PHYSICS_DT } from '../core/loop';

export interface CarState {
  x: number; z: number; heading: number; speed: number; gear: number; surface: string;
}

export function createCar(): CarState {
  return { x: 0, z: 0, heading: 0, speed: 0, gear: 1, surface: 'tarmac' };
}

/** Deterministic 120 Hz kinematic step (Phase 0 placeholder; Rapier in Phase 1). */
export function stepCar(car: CarState, input: InputState): CarState {
  const grip = SURFACE_GRIP[surfaceAt(car.x, car.z) as keyof typeof SURFACE_GRIP];
  let speed = car.speed;
  if (input.throttle) speed += 18 * grip * PHYSICS_DT;
  if (input.brake) speed -= 22 * grip * PHYSICS_DT;
  speed = Math.max(0, Math.min(speed, 40 * grip));
  const steerRate = 1.6 * (speed / Math.max(1, speed + 8)); // less at standstill
  const heading = car.heading + input.steer * steerRate * PHYSICS_DT;
  const x = car.x + Math.sin(heading) * speed * PHYSICS_DT;
  const z = car.z + Math.cos(heading) * speed * PHYSICS_DT;
  return { x, z, heading, speed, gear: Math.min(6, 1 + Math.floor(speed / 7)), surface: surfaceAt(x, z) };
}
