export const PHYSICS_DT = 1 / 120;

/**
 * Fixed-step accumulator: step physics at 120 Hz, render interpolated.
 * Returns the number of physics steps to run and the render interpolation alpha.
 */
export function accumulate(accumulator: number, frameDt: number): { steps: number; alpha: number; accumulator: number } {
  let acc = accumulator + Math.min(frameDt, 0.1); // drop time after a stall
  let steps = 0;
  while (acc >= PHYSICS_DT) {
    acc -= PHYSICS_DT;
    steps++;
  }
  return { steps, alpha: acc / PHYSICS_DT, accumulator: acc };
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
