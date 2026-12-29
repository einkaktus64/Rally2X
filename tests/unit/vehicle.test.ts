import { describe, expect, test } from 'bun:test';
import { createCarModelState, updateCarModel, torqueAt, nextGear, frontShare, simulateBraking, brakeDecel, DEFAULT_TUNING } from '../../src/vehicle/carModel';
import { createRapierCar as createRapier } from '../../src/vehicle/rapierCar';
import type { InputState } from '../../src/core/input';

const idle: InputState = { throttle: false, brake: false, steer: 0, pausePressed: false, confirmPressed: false, backPressed: false, cameraPressed: false, handbrakePressed: false };
const drive: InputState = { ...idle, throttle: true };

describe('car model', () => {
  test('rests without jitter', () => {
    const res = updateCarModel(createCarModelState(), idle, 'tarmac', DEFAULT_TUNING, 0);
    expect(res.state.speed).toBe(0); expect(res.forces.engineForce.every((f) => f === 0)).toBe(true);
  });
  test('same inputs give same result', () => {
    let a = createCarModelState(); let b = createCarModelState();
    for (let i = 0; i < 120; i++) { a = updateCarModel(a, drive, 'tarmac', DEFAULT_TUNING, 0).state; b = updateCarModel(b, drive, 'tarmac', DEFAULT_TUNING, 0).state; }
    expect(a).toEqual(b);
  });
  test('torque peaks mid-range', () => { expect(torqueAt(2500)).toBeGreaterThan(torqueAt(800)); expect(torqueAt(7200)).toBeLessThan(torqueAt(4000)); });
  test('upshift near redline, downshift when slow', () => { expect(nextGear(1, 7100, true)).toBe(2); expect(nextGear(3, 800, false)).toBe(2); });
  test('drivetrain splits sum to full drive', () => {
    expect(frontShare('fwd', 0)).toBe(1); expect(frontShare('rwd', 0)).toBe(0);
    const awd = frontShare('awd', 0); expect(awd).toBeGreaterThan(0); expect(awd).toBeLessThan(1);
  });
  test('braking distances differ by surface', () => {
    const tarmac = simulateBraking('tarmac', 20, DEFAULT_TUNING);
    const ice = simulateBraking('ice', 20, DEFAULT_TUNING);
    const mud = simulateBraking('mud', 20, DEFAULT_TUNING);
    expect(ice).toBeGreaterThan(mud); expect(mud).toBeGreaterThan(tarmac);
  });
  test('handbrake locks rear brakes (less decel)', () => {
    expect(brakeDecel('tarmac', DEFAULT_TUNING, true)).toBeLessThan(brakeDecel('tarmac', DEFAULT_TUNING, false));
  });
  test('throttle produces engine force', () => {
    const res = updateCarModel(createCarModelState(), drive, 'tarmac', DEFAULT_TUNING, 0);
    expect(res.forces.engineForce[0]).toBeGreaterThan(0);
  });
});

describe('rapier car', () => {
  test('rests without jitter (300 steps)', async () => {
    const car = await createRapier();
    for (let i = 0; i < 300; i++) car.step(idle);
    const snap = car.snapshot();
    expect(snap.wheelsInContact.every(Boolean)).toBe(true);
    expect(snap.speed).toBeLessThan(1);
  });
  test('accelerates from standstill', async () => {
    const car = await createRapier();
    for (let i = 0; i < 300; i++) car.step(idle);
    for (let i = 0; i < 240; i++) car.step(drive);
    expect(car.snapshot().speed).toBeGreaterThan(1);
  });
});
