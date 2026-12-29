import type { Screen } from '../core/types';
import type { InputManager } from '../core/input';
import type { SaveData } from '../save/store';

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
