import type { Surface } from '../core/types';
import { SURFACE_GRIP } from '../core/types';
import { PHYSICS_DT } from '../core/loop';
import type { InputState } from '../core/input';

export type Drivetrain = 'awd' | 'fwd' | 'rwd';
export interface Tuning {
  drivetrain: Drivetrain; abs: boolean; traction: boolean; stability: boolean; steeringAssist: boolean;
  gripScale: number; suspensionStiffness: number; steeringSensitivity: number; brakeBias: number;
}
export const DEFAULT_TUNING: Tuning = {
  drivetrain: 'awd', abs: true, traction: true, stability: true, steeringAssist: true,
  gripScale: 1, suspensionStiffness: 30, steeringSensitivity: 1, brakeBias: 0.6,
};
export const CAR_MASS = 1200; export const WHEEL_RADIUS = 0.35; export const FINAL_DRIVE = 3.6;
export const GEAR_RATIOS = [3.6, 2.4, 1.7, 1.25, 1.0, 0.85]; export const REDLINE = 7200; export const MAX_CCD_SUBSTEPS = 4;

const TORQUE_POINTS: Array<[number, number]> = [[0, 0], [800, 60], [1500, 180], [2500, 300], [4000, 320], [5500, 290], [6500, 230], [7200, 160]];
export function torqueAt(rpm: number): number {
  if (rpm <= 0) return 0;
  for (let i = 1; i < TORQUE_POINTS.length; i++) {
    const [r0, t0] = TORQUE_POINTS[i - 1]; const [r1, t1] = TORQUE_POINTS[i];
    if (rpm <= r1) return t0 + (t1 - t0) * ((rpm - r0) / Math.max(1, r1 - r0));
  }
  return 0;
}
export function frontShare(d: Drivetrain, a: number): number {
  if (d === 'fwd') return 1; if (d === 'rwd') return 0;
  return Math.max(0.35, Math.min(0.65, 0.5 + 0.1 * Math.max(-1, Math.min(1, a))));
}
export interface CarModelState { gear: number; rpm: number; speed: number; slipAngle: number; slide: boolean; clutchEngaged: boolean; }
export function createCarModelState(): CarModelState { return { gear: 1, rpm: 900, speed: 0, slipAngle: 0, slide: false, clutchEngaged: false }; }
export function nextGear(g: number, rpm: number, throttle: boolean): number {
  if (throttle && rpm > REDLINE - 200 && g < GEAR_RATIOS.length) return g + 1;
  if (!throttle && rpm < 900 && g > 1) return g - 1;
  return g;
}
export function clutchFactor(rpm: number, throttle: boolean): number { return throttle ? Math.max(0.3, Math.min(1, rpm / 1000)) : 0; }
export function brakeDecel(s: Surface, t: Tuning, hb: boolean): number {
  let d = 8 * SURFACE_GRIP[s] * t.gripScale; if (hb) d *= 0.35; return d;
}
export function simulateBraking(s: Surface, speed: number, t: Tuning, hb = false): number {
  const d = brakeDecel(s, t, hb); let dist = 0; let v = speed;
  while (v > 0) { const step = Math.min(d * PHYSICS_DT, v); dist += (v - step / 2) * PHYSICS_DT; v -= step; }
  return dist;
}
export function effectiveSteer(inp: number, prev: number, slip: number, t: Tuning): number {
  let steer = inp * t.steeringSensitivity;
  if (t.steeringAssist) steer = prev + (steer - prev) * 0.35;
  if (t.stability && Math.abs(slip) > 0.12) steer -= Math.sign(slip) * Math.min(0.25, Math.abs(slip) * 0.8);
  return Math.max(-1, Math.min(1, steer));
}
export interface WheelForces { engineForce: number[]; brake: number[]; frictionSlip: number[]; sideFrictionStiffness: number[]; steeringAngle: number; slipAngle: number; slide: boolean; rpm: number; gear: number; }
export function updateCarModel(state: CarModelState, input: InputState, surface: Surface, tuning: Tuning, prevSpeed: number): { state: CarModelState; forces: WheelForces } {
  const grip = SURFACE_GRIP[surface] * tuning.gripScale;
  const gear = nextGear(state.gear, state.rpm, input.throttle);
  const clutch = clutchFactor(state.rpm, input.throttle);
  const front = frontShare(tuning.drivetrain, Math.max(-1, Math.min(1, (state.speed - prevSpeed) / Math.max(1, prevSpeed + 1))));
  let slip = state.slipAngle;
  const steerT = input.steer * tuning.steeringSensitivity;
  if (Math.abs(steerT) > 0.3 && input.throttle && state.speed > 8 && grip < 0.7) slip += Math.sign(steerT) * Math.max(0, 1.2 - grip) * 0.35 * Math.min(1, state.speed / 12) * PHYSICS_DT * 6;
  if (Math.sign(steerT) !== Math.sign(slip) && Math.abs(steerT) > 0.25 && Math.abs(slip) > 0.05) slip -= Math.sign(slip) * Math.abs(slip) * 4 * PHYSICS_DT;
  slip = Math.max(-0.6, Math.min(0.6, slip));
  const slide = Math.abs(slip) > 0.12;
  const rpm = Math.max(0, Math.min(REDLINE, state.rpm + (input.throttle ? 900 : -1200) * PHYSICS_DT * (input.throttle ? 3 : 2)));
  const totalForce = torqueAt(rpm) * GEAR_RATIOS[gear - 1] * FINAL_DRIVE * clutch / WHEEL_RADIUS;
  // Rapier's wheelEngineForce is impulse-scale; scale by 4.5 and cap by grip.
  const capPerWheel = 9000 * grip * (tuning.traction ? 1 : 1.5);
  const effPerWheel = Math.min(totalForce * 4.5 / 4, capPerWheel);
  const engineForce = [effPerWheel * front * 2, effPerWheel * front * 2, effPerWheel * (1 - front) * 2, effPerWheel * (1 - front) * 2];
  const brakeVal = input.brake ? (tuning.abs && Math.abs(slip) > 0.2 ? 900 : 1600) : 0;
  const brake = [brakeVal * tuning.brakeBias / 2, brakeVal * tuning.brakeBias / 2, brakeVal * (1 - tuning.brakeBias) / 2, brakeVal * (1 - tuning.brakeBias) / 2];
  const frictionSlip = [grip, grip, grip, grip].map((g) => 2.0 * g);
  const sideFrictionStiffness = [grip, grip, grip, grip].map((g) => 4 * g);
  const steeringAngle = effectiveSteer(input.steer, 0, slip, tuning) * 0.35;
  return { state: { gear, rpm, speed: state.speed, slipAngle: slip, slide, clutchEngaged: clutch > 0 }, forces: { engineForce, brake, frictionSlip, sideFrictionStiffness, steeringAngle, slipAngle: slip, slide, rpm, gear } };
}
