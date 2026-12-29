# Open-World Rally Web Game: Build Instructions for OpenCode

## How to use this file
1. Install Bun (1.4 or later), Git, the GitHub CLI and ffmpeg. Run `gh auth login`. Keep Node.js LTS installed only as a fallback for tools that fail under Bun.
2. Make an empty folder, put this file in it, then run:
   - `bunx skills add gamedev-skills/awesome-gamedev-agent-skills -y`
   - `bun init -y`, `bun add -d @playwright/test` and `bunx --bun playwright install`
3. Create `opencode.json` in the folder:
```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "playwright": {
      "type": "local",
      "command": ["bunx", "@playwright/mcp@latest"],
      "enabled": true
    }
  }
}
```
4. Open OpenCode and say: `Read RALLY_PROMPT.md and run Phase 0. Stop at the gate and report.`
5. After each gate, play the live site, give feedback, then say: `Run the next phase.`

---

## Mission
Build an original open-world rally racing game that runs in a desktop browser and is deployed on GitHub Pages. Keyboard and gamepad. The player drives freely across a large landscape, finds rally stages, races the clock and ghosts, earns upgrades and unlocks regions.

Priorities, in order: (1) driving feel, (2) stable frame rate, (3) stage design, (4) graphics and sound, (5) amount of content. Graphics and sound standards are set by the two Bibles below and are not optional polish.

## Tech stack
Use the latest stable releases. Versions seen on npm on 29 December 2026 are listed; check again with `bun info` before installing.
- Bun as package manager, script runner and test runtime. Use `bun add`, `bun run` and `bunx`; never create npm, pnpm or yarn lockfiles.
- TypeScript 7.1 in strict mode. If a tool does not support it yet, use the newest version that works and record why.
- Vite 8.4 for dev server and build.
- three.js r188 using `WebGPURenderer` from `three/webgpu`, TSL shaders, automatic WebGL 2 fallback. Read the migration notes; skills and examples may target older releases.
- Rapier 0.21 (`@dimforge/rapier3d-compat`, or the SIMD build if it benchmarks faster).
- Web Audio API with AudioWorklet.
- HTML and CSS for menus and HUD.
- `bun test tests/unit` for unit tests. Playwright 1.66 for browser tests, run with `bunx --bun playwright test` (without `--bun` it runs on Node).
- GitHub Actions for deployment, using `oven-sh/setup-bun` and `bun install --frozen-lockfile`.

Pin exact versions and commit `bun.lock`. If a very new release is broken, step back one and tell me.

## GitHub Pages constraints
- Static files only. No server, database or secrets.
- Published site must stay under 1 GB. Bandwidth has a soft limit of 100 GB per month. Set budgets: first playable download under 40 MB, whole game under 300 MB.
- No custom response headers, so do not depend on SharedArrayBuffer or WASM threads. Use Web Workers with transferable buffers.
- Set Vite `base` to `/<repo-name>/` and load every asset through it.
- Progress is stored in IndexedDB, versioned, with export and import.
- No file over 100 MB in Git.

## Standing rules
- Load the `router` skill first, then only the skills the step needs. Use `game-loop` to build, play and refine.
- Add to AGENTS.md: "For any game-development task, load the `router` skill first and follow the skill it points to."
- No racing genre skill is assumed. This file is the racing design authority.
- Original cars, places, brands and music. Only CC0 assets, assets you make, or assets I supply. Record every source in `CREDITS.md`.
- Commit after every working step. Main must always build and deploy.
- Keep `PROGRESS.md` (done, next, bugs, decisions) and read it at the start of each session.
- Never claim something works unless you ran it. Say what you could not verify.
- You cannot judge driving feel or sound by ear. I approve those.
- At most 8 improvement passes per phase.
- At each gate report: live URL, what changed, test results, frame times, download size, known problems, and 3 questions.

## Testing with Playwright (every phase)
Skill: `web-game-playtest`
- Scripts: `dev`, `build` (type check, then Vite), `preview`, `test:unit`, `test:e2e`. Run Vite with `bun --bun`. Keep unit and browser test folders separate so `bun test` never picks up Playwright files.
- Expose a test-only `window.__game` object with state: screen, speed, gear, position, surface, checkpoint, timer, FPS, errors. Exclude it from production builds.
- Tests use real keyboard input: load, menus, start, drive, pause, reset, finish, save, reload. Simulate the gamepad by stubbing `navigator.getGamepads`.
- Test the production build under the same base path as GitHub Pages.
- Fail on console errors and missing assets. Keep screenshots, video and traces on failure.
- Force WebGL 2 in one run to cover the fallback. Headless browsers may use software rendering, so measure FPS in a headed browser on real hardware.
- After each deploy, run a smoke test against the live URL.
- Use Playwright MCP to explore, then turn each bug into a repeatable test.

---

## Phase 0: Foundation and first deploy
Skills: `threejs-scene-setup`, `input-systems`, `game-docs`
- One-page design doc and `docs/STYLE.md`.
- Folders: `src/{core,vehicle,world,race,audio,render,ui,save}`, `public/assets`, `tests/{unit,e2e}`.
- Fixed 120 Hz physics loop, interpolated rendering, remappable input with deadzones.
- Asset loading with progress bar and error messages.
- Create a public GitHub repo (ask me first) and a workflow that tests, builds and deploys to Pages.

**Gate:** a lit test scene is live on GitHub Pages and passes the smoke test.

## Phase 1: Vehicle handling
Skills: `physics-tuning`, `camera-systems`, `game-feel`
- Rigid body car with four custom raycast wheels.
- Springs, dampers, anti-roll bars, weight transfer, combined-slip tire model, torque curve, clutch, gearbox, differentials, AWD/FWD/RWD, brake bias, handbrake.
- Surfaces: tarmac, gravel, mud, snow, ice, grass, water.
- Sim-cade target: start a slide, hold it on throttle, catch it with counter-steer. Switchable ABS, traction, stability and steering assists.
- Chase, hood and cockpit cameras.
- Test track with skidpad, jump, bumps, hairpin and surface strips; telemetry overlay and live tuning panel.

Tests: car rests without jitter; braking distances differ correctly by surface; no tunneling at top speed; same inputs give the same result.

**Gate:** I approve the driving. Keep tuning until then.

## Phase 2: One complete stage
Skills: `level-design`, `game-ui-ux`, `save-systems`
- 3 to 4 km spline gravel stage: crests, camber, hairpins, jumps, one risky shortcut.
- Countdown, checkpoints, splits, cut and reset penalties, results, instant restart, ghost.
- Pace notes generated from the spline: direction, severity 1 to 6, distance, crest, jump, "don't cut". Icons plus voice.
- HUD: speed, gear, RPM, time, delta, next note, damage.

**Gate:** full run from menu to results on the live site, best time and ghost saved.

## Phase 2B: Look and sound benchmark
Skills: `threejs-materials-lighting`, `threejs-gltf-loading`, `game-visuals`, `shader-programming`, `audio-design`, `create-game-assets`
Bring 500 m of the stage and one car to final quality against both Bibles. Record a 60-second video with sound.

**Gate:** I approve the video and a live drive. No open world before this.

## Phase 3: Open world
Skills: `procedural-gen`, `level-design`, `performance-optimization`
- 4 x 4 km with three regions: pine forest, mountain pass, lakeside farmland.
- Seeded terrain, hand-authored road splines, junctions, trails, villages, bridges, scenery jumps.
- Chunk streaming in workers, LODs, impostors, instancing, frustum and distance culling, floating origin.
- Map, minimap, waypoints, fast travel to service parks, safe reset.

Target: 60 FPS at 1080p on my machine. Record my GPU first.

**Gate:** 10-minute automated drive with no holes, crashes or growing memory.

## Phase 4: Game systems
Skills: `game-ai`, `save-systems`
- At least 12 stages plus time trials, drift zones, speed traps and jump challenges.
- AI rivals with racing lines, braking points, believable mistakes and difficulty levels.
- Championships, money, reputation, region unlocks.
- Six original cars in three classes, upgrades, setup tuning, paint.
- Visual and mechanical damage (adjustable), service park repairs.

**Gate:** a new player can win a first championship.

## Phase 5: World-wide art and audio pass
- Bring every region, car, menu and event up to the Phase 2B benchmark.
- Check every region in every weather and time of day; screenshot, list defects, fix, repeat.
- Run audio checks over a 15-minute drive.

**Gate:** before and after captures, frame times per preset.

## Phase 6: Hardening and release
- Try to break it: skip checkpoints, restart mid-air, unplug gamepad, switch tabs, lose GPU device, corrupt a save, throttle the network.
- Test current Chrome, Edge, Firefox and Safari where available.
- Profile and fix the three biggest costs and the largest downloads.
- README with controls, requirements and live link; credits screen.

**Gate:** final public URL and an honest list of weaknesses.

---

# Art Bible

## Direction
Grounded cinematic realism, like a late-afternoon rally broadcast. The road ahead must read clearly at speed. Define palette, texel density and triangle budgets in `docs/STYLE.md`. 1 unit = 1 m.

## Lighting and rendering
- Physically based materials, HDR environment lighting, physical sky.
- Cascaded soft shadows plus contact shadows under cars.
- TSL post-processing: ambient occlusion, restrained screen-space reflections, bloom, height fog, temporal anti-aliasing, AgX or ACES tonemapping, exposure limits, color grade per region and weather.
- Motion blur and depth of field are optional with toggles.
- Low, Medium, High presets and dynamic resolution. WebGL 2 fallback may drop effects but must look coherent.

## World
- Terrain blends at least 4 layers by slope, height and masks, with triplanar cliffs and macro variation.
- Roads have crown, ruts, loose shoulders, puddles, decals and patches.
- At least 3 tree species per forest region with 4 variants each, wind-animated grass, rocks, fences, signs, tape, buildings, bridges.
- No obvious tiling, floating objects, popping or empty horizons.

## Cars and effects
- Separate panels, wheels, glass, lights and interior; clearcoat paint; emissive lamps.
- Visible suspension travel, steering wheel and hands, wheel blur, brake glow.
- Progressive dirt, rain droplets, dents, detachable bumpers.
- Dust, gravel spray, mud, snow and water particles driven by slip and speed; lingering dust; persistent skid marks and ruts.

## Interface
Clean rally timing style, consistent icons, transitions under 250 ms, gamepad navigable, text scaling, colorblind-safe.

## Asset pipeline
glTF/GLB with Meshopt compression, KTX2 textures, LODs for every large model. Automate conversion with a script and fail the build if a budget is exceeded.

## Visual checks
Fixed camera captures compared between builds. No z-fighting, shadow acne, seams or popping. On High: 60 FPS average, 1% lows above 50.

---

# Audio Bible

## Principles
The player should hear RPM, load, grip and surface without looking at the HUD.

## Mix
Buses: Engine, Tyres, Surface, Impacts, Ambience, Voice, Music, UI into a limited Master. Volume sliders, ducking under pace notes. Start audio only after a user gesture.

## Engine
- Layered loops at several RPM points, separate on-load and off-load, equal-power crossfades, small pitch range. Use AudioWorklet granular playback if loops sound static.
- Intake, exhaust, transmission whine, turbo, blow-off, anti-lag, limiter and shifts.
- A different voice per car and a different mix per camera. No clicks or audible loop points.

## Tyres, impacts, world
- Per-wheel sound from surface, speed, slip ratio and slip angle.
- Underbody gravel, mud, splashes, snow, tarmac squeal, suspension thumps, material-based impacts with variations.
- HRTF positioning, Doppler for rivals (implement it yourself), reverb for forest, canyon, tunnel and village, speed wind, rain on roof and glass, regional wildlife.

## Voice and music
- Co-driver calls timed by speed so they finish before the corner, never cut mid-word.
- Original adaptive music in menus and free roam; off during stages by default.

## Sources
Use CC0 or my files. If good engine or voice recordings are unavailable, list exactly what you need (content, length, format) and label placeholders. Never present synthesized noise as finished audio.

## Audio checks
- Capture gameplay audio and measure with ffmpeg: about -16 LUFS integrated, true peak below -1 dB.
- Automated idle-to-redline sweep looking for gaps and clipping.
- Give me a listening checklist at each gate and treat my notes as bugs.

---

# Performance budgets (High preset, 1080p)
Treat these as starting limits; measure and revise them in Phase 2B.
- Frame: 16.6 ms total. Physics under 3 ms, game logic under 2 ms, GPU under 12 ms.
- Under 1,000 draw calls and about 2 million visible triangles.
- GPU texture memory under 1 GB. No growth in JS heap over a 15-minute drive.
- No allocations in per-frame hot paths. No hitch over 50 ms while streaming.
- Precompile shaders during loading to avoid first-use stutter.
- Log frame time, draw calls, triangles and memory in a debug overlay.

# Screens and flow
Title → main menu → free roam, career, time trial, garage, settings, credits.
- Garage: car select, stats, upgrades, setup, paint, rotating 3D view.
- Settings: graphics preset, resolution scale, audio buses, controls remapping, assists, units, accessibility.
- Pause: resume, restart, settings, quit to free roam.
- Every screen works with keyboard, mouse and gamepad, and has a loading and error state.
- Pause the game and audio when the tab is hidden.

# Definition of done (every feature)
1. It works in the production build on the live site.
2. It has a unit or Playwright test where one can check it.
3. It stays inside the performance and download budgets.
4. No console errors.
5. PROGRESS.md and CREDITS.md are current.
6. Anything needing human eyes or ears is on my checklist.
