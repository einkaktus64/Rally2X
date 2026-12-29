import type { Surface } from '../core/types';

export const STAGE_POINTS: Array<{ x: number; z: number; h: number }> = [
  { x: -2000, z: 0, h: 0 }, { x: -1750, z: -30, h: 0 }, { x: -1500, z: 30, h: 0 },
  { x: -1250, z: -30, h: 0.6 }, { x: -1000, z: 30, h: 0 }, { x: -750, z: -30, h: 0 },
  { x: -500, z: 35, h: 0 }, { x: -600, z: -35, h: 0 }, { x: -250, z: 0, h: 0 },
  { x: 250, z: 30, h: 0.6 }, { x: 500, z: -30, h: 0 }, { x: 750, z: 30, h: 0 },
  { x: 1000, z: -30, h: 1.2 }, { x: 1250, z: 30, h: 0 }, { x: 1500, z: -30, h: 0 },
  { x: 1750, z: 30, h: 0 }, { x: 2000, z: 0, h: 0 },
];

export interface StageSegment { x0: number; z0: number; x1: number; z1: number; h0: number; h1: number; start: number; length: number; }
export const STAGE_SEGMENTS: StageSegment[] = (() => {
  let cum = 0;
  return STAGE_POINTS.slice(1).map((p, i) => {
    const q = STAGE_POINTS[i];
    const len = Math.hypot(p.x - q.x, p.z - q.z);
    const seg: StageSegment = { x0: q.x, z0: q.z, x1: p.x, z1: p.z, h0: q.h, h1: p.h, start: cum, length: len };
    cum += len;
    return seg;
  });
})();
export const STAGE_LENGTH = STAGE_SEGMENTS[STAGE_SEGMENTS.length - 1].start + STAGE_SEGMENTS[STAGE_SEGMENTS.length - 1].length;
export const CHECKPOINT_RADIUS = 20;
export const CHECKPOINT_DISTANCES: number[] = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1].map((f) => (f === 1 ? STAGE_LENGTH : Math.round(f * STAGE_LENGTH)));

export function pointAtDistance(d: number): { x: number; z: number; h: number } {
  if (d >= STAGE_LENGTH) { const last = STAGE_POINTS[STAGE_POINTS.length - 1]; return { x: last.x, z: last.z, h: last.h }; }
  const c = Math.max(0, Math.min(STAGE_LENGTH, d));
  for (const s of STAGE_SEGMENTS) {
    if (c <= s.start + s.length) {
      const t = s.length ? (c - s.start) / s.length : 0;
      return { x: s.x0 + (s.x1 - s.x0) * t, z: s.z0 + (s.z1 - s.z0) * t, h: s.h0 + (s.h1 - s.h0) * t };
    }
  }
  const last = STAGE_POINTS[STAGE_POINTS.length - 1];
  return { x: last.x, z: last.z, h: last.h };
}
export function headingAtDistance(d: number): number {
  const c = Math.max(0, Math.min(STAGE_LENGTH - 1, d));
  for (const s of STAGE_SEGMENTS) if (c <= s.start + s.length) return Math.atan2(s.z1 - s.z0, s.x1 - s.x0);
  const s = STAGE_SEGMENTS[STAGE_SEGMENTS.length - 1];
  return Math.atan2(s.z1 - s.z0, s.x1 - s.x0);
}
export function nearestArc(x: number, z: number): { distance: number; arc: number } {
  let bestDist = Infinity; let bestArc = 0;
  for (const s of STAGE_SEGMENTS) {
    const dx = s.x1 - s.x0; const dz = s.z1 - s.z0;
    const t = Math.max(0, Math.min(1, ((x - s.x0) * dx + (z - s.z0) * dz) / (dx * dx + dz * dz)));
    const dist = Math.hypot(x - (s.x0 + dx * t), z - (s.z0 + dz * t));
    if (dist < bestDist) { bestDist = dist; bestArc = s.start + t * s.length; }
  }
  return { distance: bestDist, arc: bestArc };
}
export function stageSurfaceAt(x: number, z: number): Surface {
  return nearestArc(x, z).distance <= 6 ? 'gravel' : 'grass';
}
export interface PaceNote { distance: number; severity: number; kind: 'corner' | 'hairpin' | 'crest' | 'jump' | 'dont-cut'; text: string; x: number; z: number; }
export function generatePaceNotes(): PaceNote[] {
  const notes: PaceNote[] = [];
  for (let i = 1; i < STAGE_POINTS.length - 1; i++) {
    const a = STAGE_POINTS[i - 1]; const b = STAGE_POINTS[i]; const c = STAGE_POINTS[i + 1];
    const ang = Math.abs(Math.atan2(c.z - b.z, c.x - b.x) - Math.atan2(b.z - a.z, b.x - a.x));
    const turn = ((ang + Math.PI) % (2 * Math.PI)) - Math.PI;
    if (Math.abs(turn) < 0.17) continue;
    const sev = Math.abs(turn) < 0.5 ? 1 : Math.abs(turn) < 0.9 ? 2 : Math.abs(turn) < 1.2 ? 3 : Math.abs(turn) < 1.6 ? 4 : Math.abs(turn) < 2.1 ? 5 : 6;
    const dist = STAGE_SEGMENTS[i - 1].start + STAGE_SEGMENTS[i - 1].length;
    let kind: PaceNote['kind'] = sev >= 5 ? 'hairpin' : 'corner';
    let text = `${sev >= 5 ? 'Hairpin' : 'Corner'} ${sev}`;
    if (c.h - b.h >= 0.5) { kind = 'crest'; text = `Crest ${sev}`; }
    if (b.h - c.h >= 0.8) { kind = 'jump'; text = `Jump ${sev} — don't cut`; }
    if (sev >= 5) { kind = 'dont-cut'; text = `Hairpin ${sev} — don't cut`; }
    notes.push({ distance: dist, severity: sev, kind, text, x: b.x, z: b.z });
  }
  return notes;
}
export function nextNoteForArc(d: number): PaceNote | null {
  return generatePaceNotes().find((n) => n.distance > d + 10) ?? null;
}

export interface GhostSample { t: number; x: number; z: number; arc: number; }
export function ghostDelta(samples: GhostSample[], arc: number, elapsed: number): number {
  if (samples.length < 2) return 0;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1]; const b = samples[i];
    if (arc >= a.arc && arc <= b.arc) {
      const t = a.arc === b.arc ? a.t : a.t + (b.t - a.t) * ((arc - a.arc) / (b.arc - a.arc));
      return elapsed - t;
    }
  }
  return arc <= samples[0].arc ? elapsed - samples[0].t : elapsed - samples[samples.length - 1].t;
}

export type RacePhase = 'countdown' | 'running' | 'finished';
export class RaceState {
  phase: RacePhase = 'countdown';
  countdown = 3;
  elapsed = 0;
  nextIndex = 1; // next checkpoint to hit (1..7); 0 = start
  splits: number[] = [];
  cutCount = 0;
  missedCount = 0;
  resetCount = 0;
  finalTime = 0;
  private offRoadTime = 0;
  private offRoadExcursion = false;

  restart(): void {
    this.phase = 'countdown'; this.countdown = 3; this.elapsed = 0; this.nextIndex = 1;
    this.splits = []; this.cutCount = 0; this.missedCount = 0; this.offRoadTime = 0; this.offRoadExcursion = false; this.finalTime = 0;
  }
  addReset(): void { this.resetCount++; this.restart(); }

  /** One physics step. Returns true when the stage finishes. */
  update(x: number, z: number, dt: number): boolean {
    if (this.phase === 'countdown') {
      this.countdown -= dt;
      if (this.countdown <= 0) { this.countdown = 0; this.phase = 'running'; }
      return false;
    }
    if (this.phase !== 'running') return false;
    this.elapsed += dt;
    const near = nearestArc(x, z);
    if (near.distance > 20) {
      this.offRoadTime += dt;
      if (this.offRoadTime > 1 && !this.offRoadExcursion) { this.cutCount++; this.offRoadExcursion = true; }
    } else { this.offRoadTime = 0; this.offRoadExcursion = false; }
    const cpDist = CHECKPOINT_DISTANCES[this.nextIndex];
    const cp = pointAtDistance(cpDist);
    if (Math.hypot(x - cp.x, z - cp.z) <= CHECKPOINT_RADIUS) {
      this.splits.push(this.elapsed);
      this.nextIndex++;
      if (this.nextIndex >= CHECKPOINT_DISTANCES.length) {
        this.phase = 'finished';
        this.finalTime = this.elapsed + this.cutCount * 10 + this.missedCount * 5 + this.resetCount * 10;
        return true;
      }
    } else if (near.arc > cpDist + 60) {
      this.missedCount++; this.nextIndex++;
      if (this.nextIndex >= CHECKPOINT_DISTANCES.length) {
        this.phase = 'finished';
        this.finalTime = this.elapsed + this.cutCount * 10 + this.missedCount * 5 + this.resetCount * 10;
        return true;
      }
    }
    return false;
  }
}
