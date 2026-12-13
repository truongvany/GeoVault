# Phase M7 Implementation Plan — Brand Logo, Figma Design System, Heritage Landing Page, Cinematic Intro & Reimagined Main Hub

> **Milestone:** M7 (`T7.1` → `T7.5`)  
> **Trigger:** `/grill-me` design lock (2026-12-11)  
> **Design Inspiration & Skills:** `gemini-frontend-design` (from `google-gemini/demolab`) + Figma MCP (`figma-create-new-file`, `figma-use`, `figma-generate-design`)  
> **Visual Direction:** **Di Sản Đồng Thau & Hổ Phách Tối** (`#0B0907` basalt obsidian, `#D4A359` / `#F59E0B` antique bronze-gold, `#2DD4BF` Đông Sơn jade, translucent rotating Bronze Drum motifs & floating golden archaeological dust).

---

## 1. Locked User Flow

```
[LandingPage: Trang Chủ & Giới Thiệu]
   │  (Hero + Logo Trống Đồng -> 3 Chương Di Chỉ -> 4 Tầng Địa Chất & 24 Cổ Vật -> CTA)
   ▼ (click "Đăng Nhập / Bắt Đầu Khai Quật")
[AuthScreen: Đăng Nhập / Đăng Ký] (re-styled in Heritage Bronze & Obsidian)
   │  (on successful login / register / guest)
   ▼
[HubEntranceIntro: Khai Mở Trống Đồng 2.2s] (14-ray Ngọc Lũ Sun glow + golden dust + "Bỏ qua")
   ▼
[MainHubScreen: Sảnh Chính Di Sản]
   (Rotating faded Bronze Drum + parallax archaeological engravings + 3 sculpted portals:
    Đảo Khai Quật | Kho Vật Phẩm | Bảo Tàng Của Tôi)
```

---

## 2. Task Breakdown (`T7.1` → `T7.5`)

### T7.1 — Install `gemini-frontend-design` Skill & Create Figma Design File (Logo + Landing + Hub)
- **Scope:**
  - Install/fetch `gemini-frontend-design` from `https://github.com/google-gemini/demolab.git` (or apply its exact design constraints locally).
  - Using Figma MCP (`figma-create-new-file` + `figma-use`), create a dedicated **GeoVault — Brand & UI Redesign** Figma file containing:
    1. **GeoVault Brand Logo** (Vector 14-ray Đông Sơn Bronze Drum Sun + stylized Lac Bird ring + Vault diamond core + wordmark).
    2. **Color & Typography Tokens** (`#0B0907`, `#17120E`, `#D4A359`, `#F59E0B`, `#2DD4BF`, max 2 fonts: `Cinzel` / `Cormorant Garamond` display + `Be Vietnam Pro` UI).
    3. **3 Key Screen Frames (1440×900):** Trang Chủ (Landing Hero + Sections), Đăng Nhập / Đăng Ký, và Sảnh Chính Nghệ Thuật (3 Cánh Cổng Khảo Cổ).
- **Done when:** Figma file URL is created and shared with the user (or cleanly documented if Figma auth is pending).

### T7.2 — Heritage Brand Assets, Typography & Ambient Archaeological Backdrop Components
- **Files:** `index.html`, `src/index.css`, `src/ui/components/GeoVaultLogo.tsx`, `src/ui/components/HeritageBackdrop.tsx`
- **Scope:**
  - Load 2 purposeful Google Fonts (`Cormorant Garamond` / `Cinzel` for Vietnamese heritage display titles + `Be Vietnam Pro` for crisp Vietnamese body/HUD) with graceful fallback.
  - Build crisp SVG `<GeoVaultLogo />` (14-ray Đông Sơn sun, concentric engraved rings, diamond vault core, animated shimmer option).
  - Build `<HeritageBackdrop />`:
    - Large slowly-rotating faded **Trống Đồng Ngọc Lũ** SVG mandala (sun rays, Lac birds, geometric sawtooth bands, opacity `0.06..0.12`).
    - Subtle corner archaeological stone-rubbing engravings & Chăm Pa / Imperial wave borders.
    - Floating golden dust motes (pure CSS GPU-composited `transform`/`opacity`, zero React re-renders, respects `prefers-reduced-motion`).
    - Optional gentle mouse-driven CSS variable parallax (`--px`, `--py`) without React state thrashing.

### T7.3 — Heritage Landing Page (`LandingPage.tsx`) & Re-styled `AuthScreen.tsx`
- **Files:** `src/ui/LandingPage.tsx`, `src/ui/AuthScreen.tsx`, `src/store/useGameStore.ts`, `src/App.tsx`
- **Scope:**
  - Add `'landing'` to `AppScreen` (`'landing' | 'auth' | 'hub' | 'island' | 'museum_3d'`), defaulting unauthenticated visitors to `'landing'`.
  - Build scrollable `LandingPage.tsx`:
    - Sticky translucent obsidian top nav (`GeoVaultLogo`, quick section anchors, buttons *Đăng Nhập* / *Đăng Ký*).
    - **Section 1 — Full-Screen Hero:** Rotating faded Bronze Drum behind `<GeoVaultLogo />`, Vietnamese heritage headline, concise tagline, primary CTA *"Bắt Đầu Hành Trình Khai Quật"* + secondary *"Khám Phá Di Chỉ"*.
    - **Section 2 — 3 Chương Di Chỉ Lịch Sử Việt Nam:** Interactive editorial showcase of *Văn Lang – Đông Sơn*, *Kinh Thành Chăm Pa*, and *Hoàng Thành Cố Đô* with stratum color ribbons & era highlights.
    - **Section 3 — 4 Tầng Địa Chất & 24 Cổ Vật 3D:** Visual cross-section of the 4 Smooth Voxel strata (Đất bồi → Đất nện → Đá vôi → Đá Phong Ấn) + real 3D rotating preview of a flagship artifact (`ArtifactPreviewCanvas` — Trống Đồng Ngọc Lũ!).
    - **Section 4 — Footer CTA:** *"Sẵn sàng cầm Cuốc & Radar?"* with direct buttons to Register / Guest Play.
  - Re-style `AuthScreen.tsx` to match the Obsidian & Antique Bronze aesthetic with `<HeritageBackdrop />`, `<GeoVaultLogo />`, and a *"← Quay lại Trang Chủ"* button.

### T7.4 — Cinematic Bronze-Drum Entrance Intro (2.2s) & Reimagined Main Hub (`MainHubScreen.tsx`)
- **Files:** `src/ui/HubEntranceIntro.tsx`, `src/ui/MainHubScreen.tsx`
- **Scope:**
  - Build `HubEntranceIntro.tsx` (triggered once right after successful login/register/guest):
    - 2.2-second choreographed reveal: 14-ray Bronze Drum flares with antique gold light, concentric engraved rings expand, golden dust drifts, title *"CHÀO MỪNG NHÀ KHẢO CỔ"* fades smoothly into the Main Hub.
    - Always provides a clean **"Bỏ qua →"** button and respects `prefers-reduced-motion`.
  - Redesign `MainHubScreen.tsx`:
    - Wrapped in interactive `<HeritageBackdrop interactiveParallax />` with faded rotating Bronze Drum & golden dust.
    - Sculpted bronze-bordered top bar with `<GeoVaultLogo />`, Explorer crest, `RF` / `KP` / `X/24` pills, Co-op status & Logout.
    - **3 Sculpted Archaeological Portals** (*Đảo Khai Quật*, *Kho Vật Phẩm*, *Bảo Tàng Của Tôi*) with custom SVG heritage medallions (Pickaxe & Compass, Chest & Anvil, Bronze Drum & Pedestal), subtle gold rim glow on hover, live progress telemetry, and crisp visual hierarchy (zero generic cookie-cutter cards!).

### T7.5 — Verification, Visual Audit & Documentation Sync
- **Scope:**
  - Ensure all existing 92 tests pass + add unit test for `'landing'` → `'auth'` → `'hub'` screen transitions.
  - Run `npx tsc --noEmit`, `npx vitest run`, `npm run build`.
  - Update `TASK.md` and `HANDOFF.md`.
