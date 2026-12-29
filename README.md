# Rally2X

Original open-world rally racing game for desktop browsers (GitHub Pages). Keyboard and gamepad.

**Live (pending Phase 0 gate):** https://einkaktus64.github.io/Rally2X/

## Controls (Phase 0 defaults)
- Throttle: `W` / `↑` / gamepad button 7 (RT)
- Brake: `S` / `↓` / gamepad button 6 (LT)
- Steering: `A`/`D` or `←`/`→` / left stick (axis 0)
- Pause: `Esc` / `P` / gamepad button 9
- Confirm: `Enter` / gamepad button 0
- Camera: `C` (cycles chase / hood / cockpit in later phases)

## Requirements
- Modern desktop browser with WebGL 2 (WebGPU preferred, automatic WebGL 2 fallback).
- Bun 1.4+ for development.

## Development
```bash
bun install --frozen-lockfile
bun run dev        # dev server
bun run build      # typecheck + production build
bun run build:test # production build with test hook
bun run preview    # preview production build
bun run test:unit  # bun test tests/unit
bun run test:e2e   # Playwright against preview build
```

See `docs/GDD.md`, `docs/STYLE.md`, `PROGRESS.md`, `CREDITS.md`.
