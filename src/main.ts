import * as THREE from 'three';
import { loadAssets } from './core/assets';
import { accumulate, PHYSICS_DT } from './core/loop';
import { InputManager } from './core/input';
import { createRapierCar } from './vehicle/rapierCar';
import type { Tuning } from './vehicle/carModel';
import { DEFAULT_TUNING } from './vehicle/carModel';
import { buildScene, createRenderer, placeCar } from './render/scene';
import { updateCamera, nextCameraMode } from './render/camera';
import type { CameraMode } from './render/camera';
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
  const { scene, carMesh, wheels, camera } = buildScene();
  const car = await createRapierCar();

  let tuning: Tuning = { ...DEFAULT_TUNING };
  if (migrated.tuning) tuning = { ...DEFAULT_TUNING, ...migrated.tuning };
  car.tuning = tuning;

  let prevSnap = car.snapshot();
  let currentSnap = car.snapshot();
  let paused = false;
  let timer = 0;
  let fps = 0;
  let accumulator = 0;
  let prevInput: import('./core/input').InputState | null = null;
  let errors: string[] = [];
  let cameraMode: CameraMode = 'chase';

  const setScreen = (s: import('./core/types').Screen) => {
    ui.setScreen(s);
    if (s === 'free-roam') paused = false;
    if (s === 'paused') paused = true;
  };

  const saveTuning = () => {
    void store.save({ ...migrated, tuning });
  };

  document.getElementById('btn-free-roam')?.addEventListener('click', () => setScreen('free-roam'));
  document.getElementById('btn-settings')?.addEventListener('click', () => { ui.setScreen('settings'); ui.renderBindings(input, migrated); ui.renderTuning(tuning); });
  document.getElementById('btn-credits')?.addEventListener('click', () => ui.setScreen('credits'));
  document.getElementById('btn-credits-back')?.addEventListener('click', () => ui.setScreen('menu'));
  document.getElementById('btn-settings-back')?.addEventListener('click', () => ui.setScreen('menu'));
  document.getElementById('btn-pause')?.addEventListener('click', () => setScreen('paused'));
  document.getElementById('btn-resume')?.addEventListener('click', () => setScreen('free-roam'));
  document.getElementById('btn-restart')?.addEventListener('click', () => { car.reset(); prevSnap = car.snapshot(); currentSnap = car.snapshot(); timer = 0; setScreen('free-roam'); });
  document.getElementById('btn-quit')?.addEventListener('click', () => ui.setScreen('menu'));
  document.getElementById('btn-reset-bindings')?.addEventListener('click', () => { input.resetBindings(); ui.renderBindings(input, migrated); });
  document.getElementById('deadzone')?.addEventListener('input', (e) => { input.deadzone = Number((e.target as HTMLInputElement).value); });
  document.getElementById('preset')?.addEventListener('change', (e) => {
    const v = (e.target as HTMLSelectElement).value as import('./core/types').GraphicsPreset;
    if (v === 'low') renderer.setPixelRatio(1);
    if (v === 'medium') renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    if (v === 'high') renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  });
  document.getElementById('drivetrain')?.addEventListener('change', (e) => { tuning.drivetrain = (e.target as HTMLSelectElement).value as Tuning['drivetrain']; car.tuning = tuning; saveTuning(); });
  type AssistKey = 'abs' | 'traction' | 'stability' | 'steeringAssist';
  const assistKeys: Array<[string, AssistKey]> = [['abs', 'abs'], ['traction', 'traction'], ['stability', 'stability'], ['steering-assist', 'steeringAssist']];
  for (const [id, key] of assistKeys) {
    document.getElementById(id)?.addEventListener('change', (e) => {
      tuning[key] = (e.target as HTMLInputElement).checked; car.tuning = tuning; saveTuning();
    });
  }
  document.getElementById('grip-scale')?.addEventListener('input', (e) => { tuning.gripScale = Number((e.target as HTMLInputElement).value); car.tuning = tuning; saveTuning(); const o = document.getElementById('grip-scale-value'); if (o) o.textContent = tuning.gripScale.toFixed(2); });
  document.getElementById('suspension')?.addEventListener('input', (e) => { tuning.suspensionStiffness = Number((e.target as HTMLInputElement).value); car.tuning = tuning; saveTuning(); const o = document.getElementById('suspension-value'); if (o) o.textContent = String(tuning.suspensionStiffness); });
  document.getElementById('steering-sensitivity')?.addEventListener('input', (e) => { tuning.steeringSensitivity = Number((e.target as HTMLInputElement).value); car.tuning = tuning; saveTuning(); const o = document.getElementById('steering-sensitivity-value'); if (o) o.textContent = tuning.steeringSensitivity.toFixed(1); });

  const timerObj = new THREE.Timer();
  timerObj.connect(document);

  renderer.setAnimationLoop(() => {
    timerObj.update();
    const dt = Math.min(Math.max(timerObj.getDelta(), 0), 0.1);
    fps = dt > 0 ? Math.round(1 / dt) : 0;
    if (!paused && ui.screen === 'free-roam') {
      const inputState = input.poll(input.getPads(), prevInput);
      prevInput = inputState;
      if (inputState.cameraPressed) cameraMode = nextCameraMode(cameraMode);
      const res = accumulate(accumulator, dt);
      accumulator = res.accumulator;
      for (let i = 0; i < res.steps; i++) {
        prevSnap = currentSnap;
        car.step(inputState);
        currentSnap = car.snapshot();
        timer += PHYSICS_DT;
      }
      if (inputState.pausePressed && ui.screen === 'free-roam') setScreen('paused');
    }
    placeCar(carMesh, wheels, prevSnap, currentSnap, paused ? 1 : accumulate(accumulator, 0).alpha, car.controller.wheelSteering(0) ?? 0);
    updateCamera(camera, currentSnap, cameraMode, car.controller.wheelSteering(0) ?? 0);
    renderer.render(scene, camera);

    const setText = (id: string, text: string) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    setText('hud-speed', `${Math.round(currentSnap.speed * 3.6)} km/h`);
    setText('hud-surface', currentSnap.surface);
    setText('hud-fps', `${fps} fps`);
    setText('hud-screen', ui.screen);
    setText('hud-position', `${currentSnap.pos.x.toFixed(1)}, ${currentSnap.pos.z.toFixed(1)}`);
    setText('hud-gear', `Gear ${currentSnap.gear} · ${Math.round(currentSnap.rpm)} rpm`);
    setText('hud-slip', `Slip ${currentSnap.slipAngle.toFixed(2)} rad${currentSnap.slide ? ' · SLIDE' : ''} · ${cameraMode} · ${tuning.drivetrain.toUpperCase()}`);
    setText('hud-suspension', `Susp ${currentSnap.suspension.map((v) => v.toFixed(2)).join(' ')} · ${currentSnap.wheelsInContact.filter(Boolean).length}/4`);
    const timerEl = document.getElementById('hud-timer');
    if (timerEl) {
      const m = Math.floor(timer / 60); const s = timer % 60;
      timerEl.textContent = `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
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
      speed: () => currentSnap.speed,
      gear: () => currentSnap.gear,
      rpm: () => currentSnap.rpm,
      slipAngle: () => currentSnap.slipAngle,
      slide: () => currentSnap.slide,
      position: () => ({ x: currentSnap.pos.x, z: currentSnap.pos.z }),
      surface: () => currentSnap.surface,
      camera: () => cameraMode,
      tuning: () => car.tuning,
      checkpoint: () => 0,
      timer: () => timer,
      fps: () => fps,
      rendererKind: () => kind,
      errors: () => errors,
      pause: () => setScreen('paused'),
      resume: () => setScreen('free-roam'),
      restart: () => { car.reset(); prevSnap = car.snapshot(); currentSnap = car.snapshot(); timer = 0; setScreen('free-roam'); },
      input: () => prevInput,
    };
  }
}

main().catch((err: unknown) => {
  const el = document.getElementById('load-error');
  if (el) el.textContent = `Startup failed: ${(err as Error).message}`;
});
