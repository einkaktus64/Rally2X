import { describe, expect, test } from 'bun:test';
import { STAGE_LENGTH, STAGE_POINTS, CHECKPOINT_DISTANCES, pointAtDistance, nearestArc, generatePaceNotes, stageSurfaceAt, RaceState, ghostDelta } from '../../src/race/stage';

describe('stage spline', () => {
  test('length is 3-4.5 km', () => {
    expect(STAGE_LENGTH).toBeGreaterThan(3000);
    expect(STAGE_LENGTH).toBeLessThan(4500);
    expect(STAGE_POINTS.length).toBe(17);
  });
  test('pointAtDistance endpoints', () => {
    expect(pointAtDistance(0)).toEqual({ x: -2000, z: 0, h: 0 });
    expect(pointAtDistance(STAGE_LENGTH)).toEqual({ x: 2000, z: 0, h: 0 });
    expect(pointAtDistance(STAGE_LENGTH / 2).x).toBeGreaterThan(-2000);
  });
  test('nearestArc on the road and off it', () => {
    const on = nearestArc(-1000, 30);
    expect(on.distance).toBeLessThan(1);
    expect(on.arc).toBeGreaterThan(0);
    const off = nearestArc(-1000, 200);
    expect(off.distance).toBeGreaterThan(100);
  });
  test('surface is gravel on road, grass off', () => {
    expect(stageSurfaceAt(-1000, 30)).toBe('gravel');
    expect(stageSurfaceAt(-1000, 100)).toBe('grass');
  });
  test('checkpoints cover the stage in order', () => {
    expect(CHECKPOINT_DISTANCES.length).toBe(8);
    expect(CHECKPOINT_DISTANCES[0]).toBe(0);
    expect(CHECKPOINT_DISTANCES[7]).toBe(STAGE_LENGTH);
    for (let i = 1; i < 8; i++) expect(CHECKPOINT_DISTANCES[i]).toBeGreaterThan(CHECKPOINT_DISTANCES[i - 1]);
  });
  test('pace notes have severities 1-6 and a dont-cut hairpin', () => {
    const notes = generatePaceNotes();
    expect(notes.length).toBeGreaterThan(0);
    for (const n of notes) { expect(n.severity).toBeGreaterThanOrEqual(1); expect(n.severity).toBeLessThanOrEqual(6); }
    expect(notes.some((n) => n.kind === 'dont-cut')).toBe(true);
  });
});

describe('race state', () => {
  test('countdown then running', () => {
    const r = new RaceState();
    expect(r.phase).toBe('countdown');
    r.update(-2000, 0, 3.1);
    expect(r.phase).toBe('running');
  });
  test('hits first checkpoint', () => {
    const r = new RaceState();
    r.update(-2000, 0, 3.1);
    const cp = pointAtDistance(CHECKPOINT_DISTANCES[1]);
    r.update(cp.x, cp.z, 0.1);
    expect(r.splits.length).toBe(1);
    expect(r.nextIndex).toBe(2);
  });
  test('off-road for over a second counts a cut', () => {
    const r = new RaceState();
    r.update(-2000, 0, 3.1);
    for (let i = 0; i < 20; i++) r.update(-1000, 200, 0.1);
    expect(r.cutCount).toBe(1);
  });
  test('restart preserves reset penalty', () => {
    const r = new RaceState();
    r.update(-2000, 0, 3.1);
    r.addReset();
    expect(r.resetCount).toBe(1);
    expect(r.phase).toBe('countdown');
  });
  test('ghost delta positive when behind', () => {
    const ghost = [{ t: 0, x: -2000, z: 0, arc: 0 }, { t: 10, x: -1000, z: 30, arc: 1000 }, { t: 20, x: 0, z: 0, arc: 2000 }];
    expect(ghostDelta(ghost, 1000, 12)).toBeCloseTo(2);
  });
});
