# AGENTS.md — Codex Autonomous Engineering Guide for RuneDeck (弈界牌阵)

You are building **RuneDeck (弈界牌阵)**, a browser-native tactical grid deckbuilding roguelike combining **Slay the Spire** deckbuilding, **Into the Breach** 3×5 grid push/collision tactics, and **Inscryption**-inspired Card Fusion & Sigil crafting.

Read `SPEC.md`, `MILESTONES.md`, and `PROGRESS.md` before starting any task.

## Non-Negotiable Architecture Rules

1. **Pure Headless Simulation Engine (`src/engine/`)**
   - `src/engine/` MUST NEVER import DOM APIs, `window`, `document`, Canvas, SVG, or Web Audio.
   - Enforced at compile time via `tsconfig.engine.json` (`tsc -p tsconfig.engine.json` uses ECMAScript lib ONLY).
   - Every battle, card play, fusion, map transition, event, shop, and full 3-act run must execute deterministically in Node/Vitest at thousands of turns per second (enabling AI Monte Carlo balance testing!).
2. **100% Determinism**
   - NEVER call `Math.random()` or `Date.now()` inside `src/engine/`.
   - Always use the seeded `PRNG` (`src/engine/prng.ts`).
   - Same seed + same action sequence MUST produce bit-for-bit identical game states and combat logs.
3. **Data-Driven Design & Modularity**
   - Define cards, sigils, relics, tiles, statuses, enemies, events, and heroes via declarative typed registries — NO giant switch statements.
   - Keep every source file clean and focused (**target < 400 lines per file**).
4. **Zero External Binary Assets**
   - Do NOT add external `.png`, `.jpg`, `.mp3`, `.wav`, or font binary files.
   - All card illustrations, hero/enemy tokens, tile textures, and animations are procedurally rendered (crisp SVG/Canvas2D/CSS); all SFX and ambient music are synthesized via Web Audio API.
5. **Day-One UX Standards (Chinese-First & MacBook Keyboard-First)**
   - **Default UI language is Simplified Chinese (`zh-CN`)**, with a live header toggle (`中 / EN`) preserving active game state.
   - **Full keyboard playability**: `1–9` select cards, `Arrow keys` / `Tab` cycle valid targets, `Enter` / `Space` confirm play, `E` end turn, `Esc` cancel selection, `U` toggle draw/discard/deck view. Zero reliance on awkward MacBook trackpad right-clicks.
   - **100% transparent combat math**: Hovering or focusing any card + target MUST show a live deterministic **Action Preview** computed by cloning/simulating the engine (exact damage, block gained, push destination, wall/unit collision damage, elemental tile reaction, lethal skull indicator).
   - **Auto-save**: Persist active run state to `localStorage` on every room entry/exit so browser refreshes never lose progress.
6. **Strict TypeScript**
   - `tsconfig.json` and `tsconfig.engine.json` both have `strict: true`. Never use `any`, `@ts-ignore`, or `@ts-expect-error`.

## Verification Commands (Run Before Finishing Every Milestone)

```bash
npm run typecheck
npm test
npm run build
```

When Playwright E2E and AI balance suites exist (M7+/M9+):

```bash
npm run bench:balance
npm run test:e2e
```

## Milestone Workflow & Definition of Done

1. Check `PROGRESS.md` for the next incomplete milestone.
2. Read requirements & acceptance criteria in `MILESTONES.md` and `SPEC.md`.
3. Implement cleanly with comprehensive Vitest tests covering mechanics, edge cases, fusion combos, and determinism.
4. Ensure `npm run typecheck`, `npm test`, and `npm run build` exit 0 (and E2E/balance scripts when applicable).
5. Update `PROGRESS.md` with test counts, AI balance metrics (when applicable), and browser verification notes.
6. Commit each milestone cleanly as an independent commit on `main`.
