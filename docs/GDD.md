# Rally2X — Game Design Document (one page)

**Status:** Phase 0 foundation. **Platform:** desktop browser (GitHub Pages), keyboard + gamepad.

## Fantasy
Drive a rally car freely through a large, original landscape, find stages, race the clock and ghosts, earn upgrades and unlock regions. Priority order: driving feel, stable frame rate, stage design, graphics/sound, content volume.

## Core loop
Free roam → stage entry → timed run (checkpoints, splits, pace notes) → results → earn money/reputation → garage upgrades/setup/paint → unlock next region → repeat.

## Features (index)
| Feature | Status |
|---|---|
| 120 Hz physics + interpolated rendering | in progress (Phase 0 skeleton) |
| Remappable input, deadzones, gamepad | in progress (Phase 0) |
| Asset loading with progress/error | in progress (Phase 0) |
| Test scene (lit, driveable) | in progress (Phase 0) |
| Vehicle handling (raycast wheels, surfaces, assists) | idea (Phase 1) |
| First complete stage (3–4 km gravel) | idea (Phase 2) |
| Look/sound benchmark | idea (Phase 2B) |
| Open world 4×4 km, 3 regions | idea (Phase 3) |
| 12 stages, AI rivals, championships, 6 cars | idea (Phase 4) |
| World-wide art/audio pass | idea (Phase 5) |
| Hardening/release | idea (Phase 6) |

## Starting numbers [ASSUMPTION]
- Physics step: 1/120 s. Render: interpolated, capped pixel ratio 1.5.
- Test car (Phase 0): kinematic placeholder, max speed 40 m/s, surface grip 1.0.
- Budgets (High, 1080p): frame 16.6 ms, physics <3 ms, logic <2 ms, GPU <12 ms, <1,000 draw calls, ~2M visible triangles, GPU texture memory <1 GB.
- First playable download <40 MB; whole game <300 MB; no file >100 MB.

## Screens
Title → main menu → free roam / career / time trial / garage / settings / credits. Pause: resume, restart, settings, quit to free roam. Every screen: keyboard, mouse, gamepad; loading and error states.

## Rules
Static hosting only; no server/database/secrets. Progress in IndexedDB (versioned, export/import). Original cars/places/brands/music; CC0 or self-made assets only. `Vite base` = `/Rally2X/`.
