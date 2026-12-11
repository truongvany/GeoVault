# Phase M0 Implementation Plan — Scaffold, Data Contracts & Static Game Data

> **Milestone:** M0 (`T0.1` – `T0.4`)  
> **Goal:** Establish a strict, zero-warning TypeScript + Vite + React + Three.js/R3F + Tailwind CSS + Vitest project baseline and lock all Track A static types and game balance tables against [spec.md](../spec.md) and [game-play.md](../game-play.md).

---

## 1. Scope & Track Boundaries

| Task | Track | Target Files | Responsibility |
| :--- | :---: | :--- | :--- |
| **T0.1** | Setup | `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `src/main.tsx`, `src/App.tsx`, `src/index.css` | Project toolchain, peer-compatible dependencies, strict TS config, Tailwind v4, Vitest Node test runner, minimal shell UI |
| **T0.2** | Track A (Data) | `src/types/game.ts` | Core Data Contracts (`StratumId`, `ChapterId`, `ChestTier`, `BuriedChest`, `ArtifactDef`, `EquipmentState`, `PlayerProgress`, `WorldOp`, etc.) |
| **T0.3** | Track A (Data) | `src/data/strata.ts`, `src/data/equipment.ts`, `src/data/dropTables.ts` | 4 hardness strata + clay + bedrock, hardness penalty & swing helpers, 5-level equipment tables, 6 consumables, keybindings map, lucky drop & chest rarity tables |
| **T0.4** | Track A (Data) | `src/data/chapters.ts`, `src/data/artifacts.ts`, `src/data/loreQuizzes.ts` | 3 Chapters (`0 / 350 / 900 KP`), 24 Vietnamese historical artifacts (8/chapter), 18 lore quizzes (6/chapter) |
| **Verify** | QA | `src/engine/__tests__/dataIntegrity.test.ts` | Automated mathematical & architectural verification for all M0 data & Track A isolation |

### Track A Hard Guardrail (from `AGENTS.md`)
- `src/types/`, `src/data/`, `src/engine/`, and `src/store/` **MUST NOT** import `three`, `@react-three/*`, or access `window`/`document` directly (except isolated `localStorage` adapter in `useGameStore.ts` in M2).
- Vitest runs in `environment: 'node'` by default to enforce DOM-free Track A execution.

---

## 2. Dependency Matrix & Peer Compatibility

All runtime and tooling packages are aligned on **React 19 + R3F v9 + Three.js r187 + Tailwind CSS v4 + Vite 8 + Vitest 5**:

### Runtime Dependencies
| Package | Version | Role & Compatibility Note |
| :--- | :---: | :--- |
| `react` / `react-dom` | `^19.3.1` | Satisfies `@react-three/fiber` (`>=19 <19.4`), `@react-three/drei` (`^19`), `@react-three/postprocessing` (`^19.0.0`) |
| `three` | `^0.187.0` | Satisfies `postprocessing` (`>=0.168.0 <0.188.0`) and all `@react-three/*` peers |
| `@react-three/fiber` | `^9.8.2` | WebGL2 R3F renderer (`>=9.7.0` for postprocessing v3) |
| `@react-three/drei` | `^10.7.9` | R3F helpers (GLTF loader, controls/utilities) |
| `@react-three/postprocessing` | `^3.2.2` | Selective Bloom (`luminanceThreshold={1.0}`, `mipmapBlur`) for Monolith, Buffer & Grade S relics |
| `postprocessing` | `^6.39.6` | Peer of `@react-three/postprocessing` (`^6.36.0`) |
| `zustand` | `^5.1.0` | Low/medium-frequency game state store with atomic selectors |
| `lucide-react` | `^1.89.0` | Crisp iconography for HUD, Hotbar, and Camp Modals |

### Development Dependencies
| Package | Version | Role |
| :--- | :---: | :--- |
| `vite` | `^8.4.2` | Fast ESM dev server and production bundler |
| `@vitejs/plugin-react` | `^6.3.1` | React fast refresh & JSX transform (`vite: ^8.0.0`) |
| `tailwindcss` + `@tailwindcss/vite` | `^4.3.5` | Tailwind CSS v4 via first-party Vite plugin (zero PostCSS/config boilerplate; `@import "tailwindcss";` in `src/index.css`) |
| `vitest` | `^5.1.2` | Pure Node unit test runner for Track A engine & data tables |
| `typescript` | `^7.0.2` | Static type checking (`tsc --noEmit`) |
| `@types/three` | `^0.187.0` | Type definitions matching `three` |
| `@types/react` / `@types/react-dom` | `^19.3.3` / `^19.3.0` | React 19 type definitions |
| `@types/node` | `^26.6.12` | Node built-in types for Vitest test utilities (`node:fs`, `node:path`) |

### Standard npm Scripts (`package.json`)
- `npm run dev` → `vite` (dev server on `http://localhost:5173`)
- `npm run build` → `vite build` (production bundle check)
- `npm run preview` → `vite preview`
- `npm run test` → `vitest run` (single-pass CI/verification run)
- `npm run test:watch` → `vitest`
- `npm run typecheck` → `tsc --noEmit`

---

## 3. Strict TypeScript Configuration (`tsconfig.json`)

Key enforced compiler flags:
- `"strict": true` — full strict null checks, no implicit `any`, strict function types.
- `"noUnusedLocals": true` and `"noUnusedParameters": true` — prevents dead variables and stale code.
- `"noFallthroughCasesInSwitch": true` — guards exhaustiveness across `StratumId`, `ChapterId`, `ActiveToolId`, `WorldOp`.
- `"target": "ES2022"`, `"module": "ESNext"`, `"moduleResolution": "bundler"`, `"types": ["vite/client", "node"]`, `"jsx": "react-jsx"`, `"isolatedModules": true`, `"noEmit": true`, `"skipLibCheck": true`.
- `"include": ["src", "vite.config.ts"]`.

---

## 4. Vite, Tailwind CSS v4 & Vitest Setup (`vite.config.ts`)

- Uses `defineConfig` from `vitest/config` so Vite build and Vitest config live in one strongly-typed file.
- Plugins: `[react(), tailwindcss()]`.
- Test config:
  - `environment: 'node'` — enforces zero browser/DOM dependency for Track A tests.
  - `include: ['src/**/*.test.ts']`.
- Stylesheet (`src/index.css`): `@import "tailwindcss";` plus full-viewport reset (`html, body, #root { width: 100%; height: 100%; margin: 0; padding: 0; overflow: hidden; }`).
- Entry shell (`src/App.tsx`): Minimal standalone component rendering `"GeoVault — M0 Ready"` without importing `src/data/*` or `src/scene/*` so setup verification stays decoupled from subsequent milestones.

---

## 5. Verification Checklist (Definition of Done for M0)

Before marking M0 complete in [TASK.md](../TASK.md):

1. **Dependency & Install Cleanliness**
   - `npm install` completes with **0 peer dependency errors**.
   - `node_modules` resolves React 19, Three.js, R3F, Drei, Postprocessing, Zustand, Tailwind v4, and Vitest cleanly.
2. **Type Safety (`npx tsc --noEmit`)**
   - Exits with code `0` and **0 TypeScript errors** under `strict: true` + `noUnusedLocals: true`.
3. **Production Build (`npm run build`)**
   - Exits with code `0`, generates `dist/`, zero circular import warnings.
4. **Dev Server Smoke Check**
   - `npm run dev` boots cleanly and serves `"GeoVault — M0 Ready"` without runtime console errors.
5. **Track A Data Integrity & Guardrails (`npx vitest run`)**
   - `src/engine/__tests__/dataIntegrity.test.ts` passes 100%:
     - All drop & chest rarity probability distributions sum to `1.0`.
     - Exact Pickaxe Lv.1–Lv.5 swings & break times across all 4 strata match [spec.md](../spec.md#L69-L77).
     - All 24 artifacts present (8 per chapter), unique IDs, non-empty Vietnamese metadata & `meshKind`.
     - All 18 lore quizzes present (6 per chapter) with valid answer indices and positive KP rewards.
     - Zero keybinding conflicts across `1/2/Q/E/F/T/R/G/B/H`.
     - Zero imports of `three`, `@react-three/*`, `window`, or `document` in `src/types/` and `src/data/`.
6. **Documentation Sync**
   - Mark `T0.1`–`T0.4` `[x]` in [TASK.md](../TASK.md) and update [HANDOFF.md](../HANDOFF.md) once `@verifier` approves M0.
