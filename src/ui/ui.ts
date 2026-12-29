import type { Screen } from '../core/types';
import type { InputManager } from '../core/input';
import type { SaveData } from '../save/store';
import type { Tuning } from '../vehicle/carModel';

export class UI {
  screen: Screen = 'loading';
  private els: Record<string, HTMLElement> = {};

  constructor() {
    for (const id of ['loading', 'menu', 'hud', 'pause', 'credits', 'settings', 'load-status', 'load-bar', 'load-error', 'bindings', 'deadzone-value']) {
      const el = document.getElementById(id);
      if (el) this.els[id] = el;
    }
  }

  setScreen(screen: Screen): void {
    this.screen = screen;
    const show = (id: string, visible: boolean) => {
      const el = this.els[id];
      if (el) el.hidden = !visible;
    };
    show('loading', screen === 'loading');
    show('menu', screen === 'menu' || screen === 'settings' || screen === 'credits');
    show('hud', screen === 'free-roam' || screen === 'paused');
    show('pause', screen === 'paused');
    show('credits', screen === 'credits');
    show('settings', screen === 'settings');
  }

  setLoading(progress: number, message: string): void {
    const status = this.els['load-status'];
    if (status) status.textContent = message;
    const bar = this.els['load-bar'];
    if (bar) bar.style.width = `${Math.round(progress * 100)}%`;
  }

  setError(message: string): void {
    const el = this.els['load-error'];
    if (el) el.textContent = message;
  }

  renderTuning(tuning: Tuning): void {
    const set = (id: string, prop: 'value' | 'checked', v: string | boolean) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (prop === 'value') (el as HTMLInputElement).value = v as string;
      else (el as HTMLInputElement).checked = v as boolean;
    };
    set('drivetrain', 'value', tuning.drivetrain);
    set('abs', 'checked', tuning.abs);
    set('traction', 'checked', tuning.traction);
    set('stability', 'checked', tuning.stability);
    set('steering-assist', 'checked', tuning.steeringAssist);
    set('grip-scale', 'value', String(tuning.gripScale));
    set('suspension', 'value', String(tuning.suspensionStiffness));
    set('steering-sensitivity', 'value', String(tuning.steeringSensitivity));
    const out = (id: string, text: string) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    out('grip-scale-value', tuning.gripScale.toFixed(2));
    out('suspension-value', String(tuning.suspensionStiffness));
    out('steering-sensitivity-value', tuning.steeringSensitivity.toFixed(1));
  }

  renderBindings(input: InputManager, save: SaveData): void {
    const el = this.els['bindings'];
    if (!el) return;
    el.innerHTML = '';
    for (const b of input.bindings) {
      const row = document.createElement('div');
      row.textContent = `${b.action}: ${b.keyboard}${b.padButton !== null ? ` / pad ${b.padButton}` : ''}${b.padAxis !== null ? ` / axis ${b.padAxis}` : ''}`;
      el.appendChild(row);
    }
    const dz = this.els['deadzone-value'];
    if (dz) dz.textContent = input.deadzone.toFixed(2);
    void save;
  }
}
