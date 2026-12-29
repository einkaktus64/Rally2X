import type { Vec2 } from './types';

export type Action = 'throttle' | 'brake' | 'steerLeft' | 'steerRight' | 'pause' | 'confirm' | 'back' | 'camera' | 'handbrake';

export interface Binding {
  action: Action;
  keyboard: string; // physical key code name, e.g. 'KeyW'
  padButton: number | null;
  padAxis: number | null; // axis index for steering only
}

export const DEFAULT_BINDINGS: Binding[] = [
  { action: 'throttle', keyboard: 'ArrowUp', padButton: 7, padAxis: null },
  { action: 'brake', keyboard: 'ArrowDown', padButton: 6, padAxis: null },
  { action: 'steerLeft', keyboard: 'ArrowLeft', padButton: null, padAxis: 0 },
  { action: 'steerRight', keyboard: 'ArrowRight', padButton: null, padAxis: 0 },
  { action: 'pause', keyboard: 'Escape', padButton: 9, padAxis: null },
  { action: 'confirm', keyboard: 'Enter', padButton: 0, padAxis: null },
  { action: 'back', keyboard: 'KeyB', padButton: 1, padAxis: null },
  { action: 'camera', keyboard: 'KeyC', padButton: 2, padAxis: null },
  { action: 'handbrake', keyboard: 'Space', padButton: 4, padAxis: null },
];

export function findConflict(bindings: Binding[], action: Action, keyboard: string): Binding | null {
  for (const b of bindings) {
    if (b.action !== action && b.keyboard === keyboard) return b;
  }
  return null;
}

/** Radial deadzone + response curve. Returns zero inside the deadzone. */
export function applyDeadzone(stick: Vec2, dead: number, curve = 1.0): Vec2 {
  if (!(dead >= 0 && dead < 1 && curve > 0)) return { x: 0, y: 0 };
  const mag = Math.hypot(stick.x, stick.y);
  if (mag <= dead) return { x: 0, y: 0 };
  const scaled = Math.min((mag - dead) / (1 - dead), 1);
  const factor = Math.pow(scaled, curve);
  return { x: (stick.x / mag) * factor, y: (stick.y / mag) * factor };
}

export interface PadState { buttons: boolean[]; axes: number[]; }

export interface InputState {
  throttle: boolean; brake: boolean; steer: number; // -1..1
  pausePressed: boolean; confirmPressed: boolean; backPressed: boolean; cameraPressed: boolean; handbrakePressed: boolean;
}

export class InputManager {
  bindings: Binding[] = DEFAULT_BINDINGS.map((b) => ({ ...b }));
  deadzone = 0.2;
  private keysDown = new Set<string>();
  private padEdge = new Set<number>();

  constructor() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keysDown.add(e.code);
      if (e.code === 'Escape') this.padEdge.add(-1); // marker, handled below
    });
    window.addEventListener('keyup', (e) => this.keysDown.delete(e.code));
  }

  /** Poll keyboard + (stub-able) gamepad list. Pure parts are unit-tested. */
  poll(pads: Array<{ buttons: boolean[]; axes: number[] }> | undefined, prev: InputState | null): InputState {
    const st: InputState = {
      throttle: false, brake: false, steer: 0,
      pausePressed: false, confirmPressed: false, backPressed: false, cameraPressed: false, handbrakePressed: false,
    };
    for (const b of this.bindings) {
      const down = this.keysDown.has(b.keyboard);
      if (b.action === 'throttle') st.throttle = down;
      if (b.action === 'brake') st.brake = down;
    }
    // Steering from keyboard keys
    const left = this.bindings.find((b) => b.action === 'steerLeft');
    const right = this.bindings.find((b) => b.action === 'steerRight');
    if (left && this.keysDown.has(left.keyboard)) st.steer -= 1;
    if (right && this.keysDown.has(right.keyboard)) st.steer += 1;

    const pad = pads && pads.length > 0 ? pads[0] : undefined;
    if (pad) {
      const btn = (i: number | null) => i !== null && pad.buttons[i];
      for (const b of this.bindings) {
        if (b.padButton !== null && btn(b.padButton)) {
          if (b.action === 'throttle') st.throttle = true;
          if (b.action === 'brake') st.brake = true;
          if (b.action === 'pause') st.pausePressed = true;
          if (b.action === 'confirm') st.confirmPressed = true;
          if (b.action === 'back') st.backPressed = true;
          if (b.action === 'camera') st.cameraPressed = true;
          if (b.action === 'handbrake') st.handbrakePressed = true;
        }
      }
      const axisIdx = this.bindings.find((b) => b.action === 'steerLeft')?.padAxis ?? 0;
      const raw = pad.axes[axisIdx] ?? 0;
      const dz = applyDeadzone({ x: raw, y: 0 }, this.deadzone);
      if (dz.x !== 0) st.steer = dz.x;
    }

    // Edge detection for discrete keyboard actions
    const edge = (action: Action): boolean => {
      const b = this.bindings.find((x) => x.action === action);
      return b ? this.keysDown.has(b.keyboard) && !(prev && this.wasDown(prev, action)) : false;
    };
    st.pausePressed ||= edge('pause');
    st.confirmPressed ||= edge('confirm');
    st.backPressed ||= edge('back');
    st.cameraPressed ||= edge('camera');
    st.handbrakePressed ||= edge('handbrake');
    return st;
  }

  private wasDown(prev: InputState, action: Action): boolean {
    switch (action) {
      case 'pause': return prev.pausePressed;
      case 'confirm': return prev.confirmPressed;
      case 'back': return prev.backPressed;
      case 'camera': return prev.cameraPressed;
      case 'handbrake': return prev.handbrakePressed;
      default: return false;
    }
  }

  getPads(): Array<{ buttons: boolean[]; axes: number[] }> {
    if (typeof navigator.getGamepads !== 'function') return [];
    const list: Array<{ buttons: boolean[]; axes: number[] }> = [];
    for (const gp of navigator.getGamepads()) {
      if (!gp || !gp.buttons) continue;
      list.push({
        buttons: gp.buttons.map((b) => b.pressed),
        axes: gp.axes.map((a) => a),
      });
    }
    return list;
  }

  resetBindings(): void {
    this.bindings = DEFAULT_BINDINGS.map((b) => ({ ...b }));
  }

  /** Rebind one action to a keyboard code; returns conflict or null. */
  rebind(action: Action, keyboard: string): Binding | null {
    const conflict = findConflict(this.bindings, action, keyboard);
    if (conflict) return conflict;
    const b = this.bindings.find((x) => x.action === action);
    if (b) b.keyboard = keyboard;
    return null;
  }
}
