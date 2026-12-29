import * as THREE from 'three';
import { loadAssets } from './core/assets';
import { accumulate, PHYSICS_DT } from './core/loop';
import { InputManager } from './core/input';
import { createRapierCar } from './vehicle/rapierCar';
import type { Tuning } from './vehicle/carModel';
import { DEFAULT_TUNING } from './vehicle/carModel';
import { buildScene, createRenderer, placeCar, createGhostMesh } from './render/scene';
import { RaceState, pointAtDistance, headingAtDistance, nearestArc, nextNoteForArc, ghostDelta, CHECKPOINT_DISTANCES } from './race/stage';
import type { GhostSample } from './race/stage';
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
  const ghostMesh = createGhostMesh();
  scene.add(ghostMesh);
  ghostMesh.visible = false;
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
  let mode: 'free' | 'stage' = 'free';
  let race: RaceState | null = null;
  let ghostSamples: GhostSample[] = migrated.ghost ?? [];
  let recordedGhost: GhostSample[] = [];
  let ghostStepCount = 0;

  const setScreen = (s: import('./core/types').Screen) => {
    ui.setScreen(s);
    if (s === 'free-roam') paused = false;
    if (s === 'paused') paused = true;
  };

  const saveTuning = () => {
    void store.save({ ...migrated, tuning });
  };

  function startStage(): void {
    mode = 'stage';
    car.stageMode = true;
    const start = pointAtDistance(0);
    car.placeAt(start.x, start.z, headingAtDistance(0));
    prevSnap = car.snapshot();
    currentSnap = car.snapshot();
    race = new RaceState();
    recordedGhost = [];
    ghostStepCount = 0;
    timer = 0;
    ghostMesh.visible = ghostSamples.length > 0;
    setScreen('stage');
  }

  function finishStage(): void {
    if (!race) return;
    const penalties = race.cutCount + race.missedCount + race.resetCount;
    const isBest = migrated.bestTime === null || race.finalTime < migrated.bestTime;
    if (isBest) {
      migrated.bestTime = race.finalTime;
      migrated.ghost = recordedGhost;
      void store.save({ ...migrated, tuning });
      ghostSamples = recordedGhost;
    }
    ghostMesh.visible = false;
    ui.renderResults(race.finalTime, race.splits, migrated.bestTime, penalties);
    setScreen('results');
  }

  function restartStage(): void {
    if (race) race.addReset();
    startStage();
    // addReset already reset; startStage makes a fresh race — preserve the penalty:
    if (race) { race.resetCount = 1; }
  }

  function teleportNextCheckpoint(): void {
    if (!race || race.phase !== 'running') return;
    const cp = pointAtDistance(CHECKPOINT_DISTANCES[Math.min(race.nextIndex, CHECKPOINT_DISTANCES.length - 1)]);
    car.placeAt(cp.x, cp.z, headingAtDistance(CHECKPOINT_DISTANCES[Math.min(race.nextIndex, CHECKPOINT_DISTANCES.length - 1)]));
    prevSnap = car.snapshot();
    currentSnap = car.snapshot();
  }

  document.getElementById('btn-free-roam')?.addEventListener('click', () => { mode = 'free'; car.reset(); prevSnap = car.snapshot(); currentSnap = car.snapshot(); ghostMesh.visible = false; setScreen('free-roam'); });
  document.getElementById('btn-stage')?.addEventListener('click', startStage);
  document.getElementById('btn-results-restart')?.addEventListener('click', restartStage);
  document.getElementById('btn-results-menu')?.addEventListener('click', () => { mode = 'free'; car.reset(); setScreen('menu'); });
  document.getElementById('btn-settings')?.addEventListener('click', () => { ui.setScreen('settings'); ui.renderBindings(input, migrated); ui.renderTuning(tuning); });
  document.getElementById('btn-credits')?.addEventListener('click', () => ui.setScreen('credits'));
  document.getElementById('btn-credits-back')?.addEventListener('click', () => ui.setScreen('menu'));
  document.getElementById('btn-settings-back')?.addEventListener('click', () => ui.setScreen('menu'));
  document.getElementById('btn-pause')?.addEventListener('click', () => setScreen('paused'));
  document.getElementById('btn-resume')?.addEventListener('click', () => setScreen(mode === 'stage' ? 'stage' : 'free-roam'));
  document.getElementById('btn-restart')?.addEventListener('click', () => { if (mode === 'stage') restartStage(); else { car.reset(); prevSnap = car.snapshot(); currentSnap = car.snapshot(); timer = 0; setScreen('free-roam'); } });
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
    if (!paused && (ui.screen === 'free-roam' || ui.screen === 'stage')) {
      const inputState = input.poll(input.getPads(), prevInput);
      prevInput = inputState;
      if (inputState.cameraPressed) cameraMode = nextCameraMode(cameraMode);
      const res = accumulate(accumulator, dt);
      accumulator = res.accumulator;
      for (let i = 0; i < res.steps; i++) {
        prevSnap = currentSnap;
        const stepInput = race && race.phase === 'countdown' ? { ...inputState, throttle: false, brake: false, steer: 0 } : inputState;
        car.step(stepInput);
        currentSnap = car.snapshot();
        timer += PHYSICS_DT;
        if (race) {
          const finished = race.update(currentSnap.pos.x, currentSnap.pos.z, PHYSICS_DT);
          if (race.phase === 'running') {
            ghostStepCount++;
            if (ghostStepCount % 6 === 0) {
              recordedGhost.push({ t: race.elapsed, x: currentSnap.pos.x, z: currentSnap.pos.z, arc: nearestArc(currentSnap.pos.x, currentSnap.pos.z).arc });
            }
          }
          if (finished) { finishStage(); break; }
        }
      }
      if (inputState.pausePressed && (ui.screen === 'free-roam' || ui.screen === 'stage')) setScreen('paused');
    }
    placeCar(carMesh, wheels, prevSnap, currentSnap, paused ? 1 : accumulate(accumulator, 0).alpha, car.controller.wheelSteering(0) ?? 0);
    updateCamera(camera, currentSnap, cameraMode, car.controller.wheelSteering(0) ?? 0);
    if (ghostMesh.visible && ghostSamples.length > 1 && race && race.phase === 'running') {
      let gx = ghostSamples[0].x; let gz = ghostSamples[0].z;
      for (let i = 1; i < ghostSamples.length; i++) {
        const a = ghostSamples[i - 1]; const b = ghostSamples[i];
        if (race.elapsed >= a.t && race.elapsed <= b.t) {
          const t = b.t === a.t ? 0 : (race.elapsed - a.t) / (b.t - a.t);
          gx = a.x + (b.x - a.x) * t; gz = a.z + (b.z - a.z) * t;
          break;
        }
      }
      if (race.elapsed > ghostSamples[ghostSamples.length - 1].t) { gx = ghostSamples[ghostSamples.length - 1].x; gz = ghostSamples[ghostSamples.length - 1].z; }
      ghostMesh.position.set(gx, currentSnap.pos.y - 0.5, gz);
    }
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
    if (race) {
      const near = nearestArc(currentSnap.pos.x, currentSnap.pos.z);
      const note = nextNoteForArc(near.arc);
      setText('hud-countdown', race.phase === 'countdown' ? `Countdown ${Math.ceil(race.countdown)}` : race.phase === 'finished' ? 'Finished' : 'Running');
      setText('hud-checkpoint', `Checkpoint ${Math.min(race.nextIndex, CHECKPOINT_DISTANCES.length - 1)}/${CHECKPOINT_DISTANCES.length}`);
      setText('hud-next-note', note ? `${note.text} — ${Math.round(note.distance - near.arc)}m` : 'No more notes');
      setText('hud-delta', ghostSamples.length > 1 ? `Delta ${ghostDelta(ghostSamples, near.arc, race.elapsed).toFixed(1)}s` : 'No ghost');
      setText('hud-penalties', `Penalties ${race.cutCount + race.missedCount + race.resetCount}`);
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
      checkpoint: () => race ? race.nextIndex : 0,
      stage: () => mode,
      stagePhase: () => race ? race.phase : 'none',
      stageElapsed: () => race ? race.elapsed : 0,
      finalTime: () => race ? race.finalTime : 0,
      nextNote: () => { const n = race ? nextNoteForArc(nearestArc(currentSnap.pos.x, currentSnap.pos.z).arc) : null; return n ? n.text : ''; },
      delta: () => race && ghostSamples.length > 1 ? ghostDelta(ghostSamples, nearestArc(currentSnap.pos.x, currentSnap.pos.z).arc, race.elapsed) : 0,
      ghostCount: () => ghostSamples.length,
      startStage: () => startStage(),
      teleportNextCheckpoint: () => teleportNextCheckpoint(),
      timer: () => timer,
      fps: () => fps,
      rendererKind: () => kind,
      errors: () => errors,
      pause: () => setScreen('paused'),
      resume: () => setScreen('free-roam'),
      restart: () => { if (mode === 'stage') restartStage(); else { car.reset(); prevSnap = car.snapshot(); currentSnap = car.snapshot(); timer = 0; setScreen('free-roam'); } },
      input: () => prevInput,
    };
  }
}

main().catch((err: unknown) => {
  const el = document.getElementById('load-error');
  if (el) el.textContent = `Startup failed: ${(err as Error).message}`;
});
