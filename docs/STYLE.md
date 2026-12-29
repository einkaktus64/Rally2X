# Rally2X — Art Style (Phase 0 baseline)

**Direction:** grounded cinematic realism, late-afternoon rally broadcast. Road ahead must read clearly at speed. 1 unit = 1 m.

## Palette (starting)
- Sky: warm blue-grey, late afternoon. Ground: muted greens/browns. Road: grey gravel with lighter centre line. Car: deep red clearcoat (original "Kestrel" test car).
- Lighting: directional sun (warm), hemisphere ambient, fog light haze. Cascaded shadows deferred to Phase 2B; Phase 0 uses one shadow-casting directional light.

## Rendering (Phase 0)
- `WebGPURenderer` with automatic WebGL 2 fallback. Pixel ratio capped at 1.5. Presets Low/Medium/High (resolution scale only in Phase 0).
- Phase 2B targets: HDR environment, TSL post (bloom, fog, tonemapping), contact shadows, dust/skid marks.

## Budgets
See `docs/GDD.md`. Phase 0 scene must stay well under draw-call and triangle budgets; a debug overlay reports FPS, draw calls and triangles.

## World layers (Phase 0 → later)
Terrain blends ≥4 layers by slope/height/mask (Phase 3+). Phase 0: flat ground plane + road strip + cones + simple trees (instanced cones/spheres).

## Cars (Phase 0)
Separate body, wheels, glass, lights. Phase 0 test car is procedural boxes; Phase 1 adds suspension travel and wheel blur.

## Interface
Clean rally timing style, consistent icons, transitions <250 ms, gamepad navigable, colourblind-safe. HUD: speed, gear, surface, timer, FPS (Phase 0 minimal).
