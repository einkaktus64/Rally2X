import * as THREE from 'three';
import { loadAssets } from './core/assets';
import { accumulate, PHYSICS_DT } from './core/loop';
import { InputManager } from './core/input';
import { createCar, stepCar } from './vehicle/testCar';
import { buildScene, createRenderer, placeCar } from './render/scene';
import { SaveStore, defaultSave, migrateSave } from './save/store';
import { UI } from './ui/ui';

const BASE = import.meta.env.BASE_URL || '/Rally2X/';
const TEST_HOOK = import.meta.env.VITE_ENABLE_TEST_HOOK === '1' || import.meta.env.DEV;

async function main(): Promise<void> {
  const ui = new UI();
  ui.setScreen('loading');
  ui.setLoading(0.1, 'Loading assets…');
  const store = new SaveStore();
  const input = new InputManager();

  try {
    const manifest = await loadAssets(BASE, (done, total) => ui.setLoading(done / Math.max(1, total), `Loaded ${done}/${total} asset entries`));
    void manifest;
    ui.setLoading(1, 'Assets loaded');
  } catch (err) {
    ui.setError(`Asset loading failed: ${(err as Error).message}`);
    ui.setLoading(0, 'Asset loading failed');
    return;
  }

  const saved = await store.load().catch(() => defaultSave());
  const migrated = (() => { try { return migrateSave(saved); } catch { return defaultSave(); } })();
  input.deadzone = migrated.deadzone;

  const canvas = document.createElement('canvas');
  document.getElementById('app')?.appendChild(canvas);
  const { renderer, kind } = await createRenderer(canvas);
  const { scene, carMesh, camera } = buildScene();

  let prevCar = createCar();
  let currentCar = createCar();
  let paused = false;
  let timer = 0;
  let fps = 0;
  let accumulator = 0;
  let prevInput: import('./core/input').InputState | null = null;
  let errors: string[] = [];

  const setScreen = (s: import('./core/types').Screen) => {
    ui.setScreen(s);
    if (s === 'free-roam') paused = false;
    if (s === 'paused') paused = true;
  };

  document.getElementById('btn-free-roam')?.addEventListener('click', () => setScreen('free-roam'));
  document.getElementById('btn-settings')?.addEventListener('click', () => { ui.setScreen('settings'); ui.renderBindings(input, migrated); });
  document.getElementById('btn-credits')?.addEventListener('click', () => ui.setScreen('credits'));
  document.getElementById('btn-credits-back')?.addEventListener('click', () => ui.setScreen('menu'));
  document.getElementById('btn-settings-back')?.addEventListener('click', () => ui.setScreen('menu'));
  document.getElementById('btn-pause')?.addEventListener('click', () => setScreen('paused'));
  document.getElementById('btn-resume')?.addEventListener('click', () => setScreen('free-roam'));
  document.getElementById('btn-restart')?.addEventListener('click', () => { prevCar = createCar(); currentCar = createCar(); timer = 0; setScreen('free-roam'); });
  document.getElementById('btn-quit')?.addEventListener('click', () => ui.setScreen('menu'));
  document.getElementById('btn-reset-bindings')?.addEventListener('click', () => { input.resetBindings(); ui.renderBindings(input, migrated); });
  document.getElementById('deadzone')?.addEventListener('input', (e) => {
    input.deadzone = Number((e.target as HTMLInputElement).value);
  });
  document.getElementById('preset')?.addEventListener('change', (e) => {
    const v = (e.target as HTMLSelectElement).value as import('./core/types').GraphicsPreset;
    if (v === 'low') renderer.setPixelRatio(1);
    if (v === 'medium') renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    if (v === 'high') renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  });

  const timerObj = new THREE.Timer();
  timerObj.connect(document);

  renderer.setAnimationLoop(() => {
    timerObj.update();
    const dt = Math.min(Math.max(timerObj.getDelta(), 0), 0.1);
    fps = dt > 0 ? Math.round(1 / dt) : 0;
    if (!paused) {
      const inputState = input.poll(input.getPads(), prevInput);
      prevInput = inputState;
      const res = accumulate(accumulator, dt);
      accumulator = res.accumulator;
      for (let i = 0; i < res.steps; i++) {
        prevCar = currentCar;
        currentCar = stepCar(currentCar, inputState);
        timer += PHYSICS_DT;
      }
      if (inputState.pausePressed && ui.screen === 'free-roam') setScreen('paused');
    }
    placeCar(carMesh, prevCar, currentCar, paused ? 1 : accumulate(accumulator, 0).alpha);
    camera.position.set(currentCar.x - Math.sin(currentCar.heading) * 9, 4.5, currentCar.z - Math.cos(currentCar.heading) * 9);
    camera.lookAt(currentCar.x, 1, currentCar.z);
    renderer.render(scene, camera);

    const hudSpeed = document.getElementById('hud-speed');
    if (hudSpeed) hudSpeed.textContent = `${Math.round(currentCar.speed * 3.6)} km/h`;
    const hudSurface = document.getElementById('hud-surface');
    if (hudSurface) hudSurface.textContent = currentCar.surface;
    const hudFps = document.getElementById('hud-fps');
    if (hudFps) hudFps.textContent = `${fps} fps`;
    const hudScreen = document.getElementById('hud-screen');
    if (hudScreen) hudScreen.textContent = ui.screen;
    const hudPos = document.getElementById('hud-position');
    if (hudPos) hudPos.textContent = `${currentCar.x.toFixed(1)}, ${currentCar.z.toFixed(1)}`;
    const hudTimer = document.getElementById('hud-timer');
    if (hudTimer) {
      const m = Math.floor(timer / 60);
      const s = timer % 60;
      hudTimer.textContent = `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
    }
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  setScreen('menu');

  if (TEST_HOOK) {
    (window as unknown as { __game: unknown }).__game = {
      screen: () => ui.screen,
      speed: () => currentCar.speed,
      gear: () => currentCar.gear,
      position: () => ({ x: currentCar.x, z: currentCar.z }),
      surface: () => currentCar.surface,
      checkpoint: () => 0,
      timer: () => timer,
      fps: () => fps,
      rendererKind: () => kind,
      errors: () => errors,
      pause: () => setScreen('paused'),
      resume: () => setScreen('free-roam'),
      restart: () => { prevCar = createCar(); currentCar = createCar(); timer = 0; setScreen('free-roam'); },
      input: () => prevInput,
    };
  }
}

main().catch((err: unknown) => {
  const el = document.getElementById('load-error');
  if (el) el.textContent = `Startup failed: ${(err as Error).message}`;
});
