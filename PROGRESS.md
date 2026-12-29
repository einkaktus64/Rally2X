# PROGRESS — Rally2X

## Done
- Setup: Bun 1.4.5, Git, GitHub CLI authenticated, ffmpeg 9.0.3, Node LTS fallback. Skills installed (`skills-lock.json`).
- Pinned deps: three 0.188.0, TypeScript 7.1.2, Vite 8.4.6, Rapier 0.21.0, @playwright/test 1.66.1, @types/three 0.188.0. `bun.lock` committed.
- `AGENTS.md`, `opencode.json` (Playwright MCP local), `docs/GDD.md`, `docs/STYLE.md`.

## Next
- Phase 0 code: folders `src/{core,vehicle,world,race,audio,render,ui,save}`, `public/assets`, `tests/{unit,e2e}`; 120 Hz loop, input, asset loading, lit test scene, test hook.
- Ask user for public GitHub repo name before creating repo + Pages workflow. Gate: lit test scene live + smoke test passing.

## Bugs
- None yet. (Verify after first build.)

## Decisions
- Repo/base placeholder: `Rally2X` (`/Rally2X/`), to confirm with user before publishing.
- Test hook (`window.__game`) only in `build:test` (`VITE_ENABLE_TEST_HOOK=1`) or dev; excluded from normal production build.
- Phase 0 car is a kinematic placeholder; Rapier integration lands in Phase 1.
