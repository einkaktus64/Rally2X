# PROGRESS — Rally2X

## Done
- Setup: Bun 1.4.5, Git, GitHub CLI authenticated, ffmpeg 9.0.3, Node LTS fallback. Skills installed (`skills-lock.json`).
- Pinned deps: three 0.188.0, TypeScript 7.1.2, Vite 8.4.6, Rapier 0.21.0, @playwright/test 1.66.1, @types/three 0.188.0. `bun.lock` committed.
- `AGENTS.md`, `opencode.json` (Playwright MCP local), `docs/GDD.md`, `docs/STYLE.md`.
- Phase 0 code: `src/{core,vehicle,world,race,audio,render,ui,save}`, `public/assets/manifest.json`, `tests/{unit,e2e}`. 120 Hz loop with interpolated rendering, remappable input with deadzones, asset loading with progress/error messages, lit test scene, `window.__game` test hook (build:test/dev only).
- Local verification: typecheck clean, 16 unit tests pass, Playwright smoke test passes (menu → free roam → keyboard drive → pause/resume/quit, no console errors). Production build ~1.2 MB.
- Public repo created: `https://github.com/einkaktus64/Rally2X`. Pages source set to `gh-pages` branch (classic deployment); workflow builds, runs unit + Playwright tests, then pushes `dist/` to `gh-pages`.

## Next
- Phase 0 gate PASSED: live URL `https://einkaktus64.github.io/Rally2X/` serves the built game; live smoke test passed (menu → free roam, HUD, canvas, no console/page errors; screenshot confirms lit scene).
- Phase 1 implementation complete, awaiting human driving approval at the gate: Rapier `DynamicRayCastVehicleController` car with four raycast wheels, pure deterministic `carModel` (torque curve, clutch, gearbox, differentials AWD/FWD/RWD, brake bias, handbrake, surfaces, ABS/traction/stability/steering assists), chase/hood/cockpit cameras, test track (gravel skidpad, ice, tarmac, mud bumps, snow, jump platform, hairpin cones), telemetry HUD and live tuning panel (drivetrain, assists, grip/suspension/steering sliders, persisted in IndexedDB save). Verified: typecheck clean, 27 unit tests pass, 4 Playwright browser tests pass (keyboard drive, brake, camera cycle, stubbed gamepad, WebGL2 fallback via `?force-webgl2`, no console errors). Production build ~5.4 MB (gzip ~2.0 MB). Physics terrain uses cuboids (flat ground, bump ridges, jump platform) — visual terrain mesh uses `heightAt`; trimesh raycast contact was flaky in this Rapier build, so terrain physics is approximate.

- Phase 2 implemented, awaiting human approval of the full stage drive: Stage 1 is a ~4.1 km gravel spline (17 control points, crests, a jump, a backtracking hairpin, alternating bends), road ribbon + checkpoint gates in the scene, countdown → checkpoints (8) → splits → cut/missed/reset penalties (+10/+5/+10 s) → results screen → instant restart, pace notes generated from spline curvature (severity 1–6, crest/jump/don't-cut), HUD (checkpoint, next note, ghost delta, penalties), ghost recording (every 6 physics steps) saved to IndexedDB with best time, translucent ghost mesh playback. Verified: typecheck clean, 38 unit tests pass, 6 Playwright browser tests pass (stage countdown/drive/checkpoints/results, ghost persistence across reload, plus Phase 1 tests), no console errors.

## Bugs
- Pages initially served the repo root (legacy `main` source); fixed by switching to `gh-pages` deployment. `dist/` was gitignored, so the first gh-pages push failed — fixed with `git add -f dist`.
- Headless test browser falls back to WebGL2 (no WebGPU in CI/headless); WebGPU path verified locally only. FPS on real hardware not yet measured.

## Decisions
- Repo/base: `Rally2X` (`/Rally2X/`), confirmed by user.
- CI runs unit + Playwright browser tests before deploy.
- Test hook (`window.__game`) only in `build:test` (`VITE_ENABLE_TEST_HOOK=1`) or dev; excluded from normal production build.
- Phase 0 car is a kinematic placeholder; Rapier integration lands in Phase 1.
