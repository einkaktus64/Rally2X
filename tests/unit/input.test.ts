import { describe, expect, test } from 'bun:test';
import { applyDeadzone, DEFAULT_BINDINGS, findConflict } from '../../src/core/input';

describe('deadzone', () => {
  test('inside deadzone is zero', () => {
    expect(applyDeadzone({ x: 0.1, y: 0 }, 0.2)).toEqual({ x: 0, y: 0 });
  });
  test('edge rescales from zero, not from dead', () => {
    const r = applyDeadzone({ x: 0.2, y: 0 }, 0.2);
    expect(r.x).toBeCloseTo(0);
  });
  test('full deflection stays 1', () => {
    expect(applyDeadzone({ x: 1, y: 0 }, 0.2).x).toBeCloseTo(1);
  });
  test('diagonal is radial, not per-axis', () => {
    const r = applyDeadzone({ x: 0.5, y: 0.5 }, 0.2);
    expect(Math.hypot(r.x, r.y)).toBeGreaterThan(0.6);
    expect(Math.hypot(r.x, r.y)).toBeLessThan(1);
  });
  test('invalid settings return zero', () => {
    expect(applyDeadzone({ x: 1, y: 0 }, 1)).toEqual({ x: 0, y: 0 });
  });
});

describe('bindings', () => {
  test('defaults have no keyboard conflict', () => {
    for (const b of DEFAULT_BINDINGS) {
      expect(findConflict(DEFAULT_BINDINGS, b.action, b.keyboard)).toBeNull();
    }
  });
});
