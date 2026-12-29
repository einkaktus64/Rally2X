export type Surface = 'tarmac' | 'gravel' | 'mud' | 'snow' | 'ice' | 'grass' | 'water';
export type Screen = 'loading' | 'menu' | 'free-roam' | 'paused' | 'settings' | 'credits';
export type GraphicsPreset = 'low' | 'medium' | 'high';

export interface Vec2 { x: number; y: number; }

export const SURFACE_GRIP: Record<Surface, number> = {
  tarmac: 1.0, gravel: 0.85, mud: 0.55, snow: 0.5, ice: 0.3, grass: 0.65, water: 0.4,
};

export function surfaceAt(x: number, z: number): Surface {
  // Phase 0 test strip: a gravel band in the middle, tarmac elsewhere, grass far out.
  if (Math.abs(x) < 6 && z > -80 && z < 80) return 'gravel';
  if (Math.abs(x) > 30) return 'grass';
  return 'tarmac';
}
