import { describe, expect, test } from 'bun:test';
import { createCar, stepCar } from '../../src/vehicle/testCar';
import { accumulate, PHYSICS_DT } from '../../src/core/loop';

const throttleInput = { throttle: true, brake: false, steer: 0, pausePressed: false, confirmPressed: false, backPressed: false, cameraPressed: false, handbrakePressed: false };

describe('test car', () => {
  test('rests without jitter', () => {
    const car = createCar();
    expect(stepCar(car, { ...throttleInput, throttle: false }).speed).toBe(0);
  });
  test('same inputs give same result', () => {
    let a = createCar();
    let b = createCar();
    for (let i = 0; i < 120; i++) { a = stepCar(a, throttleInput); b = stepCar(b, throttleInput); }
    expect(a).toEqual(b);
  });
  test('accelerates from standstill', () => {
    expect(stepCar(createCar(), throttleInput).speed).toBeGreaterThan(0);
  });
});

describe('accumulator', () => {
  test('1/60 frame steps at 120 Hz twice', () => {
    const r = accumulate(0, 1 / 60);
    expect(r.steps).toBe(2);
    expect(r.alpha).toBeCloseTo(0);
  });
  test('step size is 1/120', () => {
    expect(PHYSICS_DT).toBeCloseTo(1 / 120);
  });
});
