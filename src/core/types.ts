export type Surface = 'tarmac' | 'gravel' | 'mud' | 'snow' | 'ice' | 'grass' | 'water';
export type Screen = 'loading' | 'menu' | 'free-roam' | 'paused' | 'settings' | 'credits' | 'stage' | 'results';
export type GraphicsPreset = 'low' | 'medium' | 'high';

export interface Vec2 { x: number; y: number; }

export const SURFACE_GRIP: Record<Surface, number> = {
  tarmac: 1.0, gravel: 0.85, mud: 0.55, snow: 0.5, ice: 0.3, grass: 0.65, water: 0.4,
};

export function surfaceAt(x: number, z: number): Surface {
  // Test track along X: skidpad gravel, ice, tarmac, mud (bumps), snow, tarmac jump.
  if (Math.hypot(x - 0, z - 2) < 3 || Math.hypot(x - 35, z) < 4 || Math.hypot(x + 25, z + 2) < 3) return 'water';
  if (Math.abs(z) <= 6 && x >= -80 && x <= 80) {
    if (x >= -60 && x < -40) return 'gravel';
    if (x >= -40 && x < -20) return 'ice';
    if (x >= 10 && x < 20) return 'mud';
    if (x >= 20 && x < 30) return 'snow';
    return 'tarmac';
  }
  return 'grass';
}

/** Test-track height (m): bumps x 0..20, jump ramp x 30..42, else flat. */
export function heightAt(x: number, z: number): number {
  if (Math.abs(z) > 6) return 0;
  if (x >= 0 && x < 20) return 0.3 * Math.sin((2 * Math.PI * x) / 6);
  if (x >= 30 && x < 42) {
    const up = Math.max(0, Math.min(1, (x - 30) / 4));
    const down = 1 - Math.max(0, Math.min(1, (x - 38) / 4));
    return 1.2 * up * down;
  }
  return 0;
}
