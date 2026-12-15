---
name: vietnamese-heritage-storyteller
description: Craft evocative, historically grounded Vietnamese archaeological storytelling, 3-act artifact chronicles, chapter prologues, curatorial annotations, and voice narration scripts for GeoVault. Combines scene-craft sensory pacing with voice-style literary discipline and anti-dry-textbook editorial presentation.
---

# Vietnamese Heritage Storyteller — GeoVault Craft Standard

## 1. Core Narrative Philosophy (Chống Văn Sách Giáo Khoa Khô Khan)
Every artifact in GeoVault is NOT a museum label — it is a **surviving witness** pulled out of the earth after centuries of silence.

### Mandatory 3-Act Structure per Artifact (`ArtifactStoryDef`)
1. **Hồi I — Khởi Nguồn (Origin & Sensory Opening):**
   - Ground the reader immediately in a **concrete sensory moment**: the smell of molten bronze & beeswax, monsoon salt on sandstone, kiln heat at dawn, or palace silk rustling before court.
   - Establish **where** and **when** through vivid physical action — never start with `"Đây là hiện vật..."` or `"Vào thế kỷ..."`.
2. **Hồi II — Câu Chuyện Nhân Vật & Biến Cố (Human Moment & Turning Point):**
   - Center on a human figure — a bronze caster, a Lạc Việt chieftain, a Chăm Pa temple sculptor, a Hội An spice merchant, a Chu Đậu potter, or an imperial scribe.
   - Include at least **one authentic historical tension, trade route, craft secret, or ritual stake** (inspired by `story-scene-craft` try/fail & dilemma beats) plus a memorable **quote / inscription (`epigraphVi`)** that anchors the era's voice.
3. **Hồi III — Giấc Ngủ Địa Tầng & Dấu Ấn Hôm Nay (Burial & Resonance):**
   - Trace how the object entered the soil (ritual burial, shipwreck, fallen kiln, dynastic transition) and why uncovering it today matters to Vietnamese cultural continuity.
   - End with a resonant closing image that links naturally to sibling artifacts (`relatedArtifactIds`).

## 2. Voice & Style Rules (Áp Dụng `story-voice-style`)
- **Language:** Natural, refined literary Vietnamese — evocative yet clear, rhythmic when spoken aloud by a narrator (`Web Speech vi-VN`).
- **Avoid clichés & Wikipedia prose:** Never pad with empty filler (`"vô cùng quý giá"`, `"hết sức tinh xảo"`, `"đóng vai trò vô cùng quan trọng"` repeated across entries). Prefer concrete craft verbs (*đúc khuôn hai mang*, *hàn hạt vàng*, *vẽ lam dưới men*, *chạm lộng xuyên thấu*).
- **Distinct Era Voices across 3 Chapters:**
  - **Văn Lang – Đông Sơn:** Earthy, rhythmic, grounded in rivers, floodplains, drums, fire, and collective ceremony.
  - **Kinh Thành Chăm Pa:** Sun-drenched, aromatic (agarwood, sea salt, sandstone dust), sculptural, maritime cosmopolitan.
  - **Hoàng Thành Cố Đô:** Poised, ceremonial, calligraphic, layered with courtly dignity, ink, celadon silence, and dynastic weight.

## 3. Archaeological Integrity & Field Annotations
Each story carries structured curatorial metadata alongside the narrative:
- `yearSort`: Numeric chronological marker (negative for BCE, positive for CE) for ordering on the **3-Era Historical Timeline**.
- `locationVi` & `coordinatesVi`: Authentic Vietnamese provenance (e.g., *Bình Lục, Hà Nam*, *Trà Kiệu, Quảng Nam*, *Hoàng thành Thăng Long, Hà Nội*).
- `teaserVi`: Single haunting 1–2 sentence hook shown right at the **Chest Unboxing moment** ("Mảnh ký ức vừa thức giấc").
- `epigraphVi` & `epigraphSourceVi`: Authentic proverb, stele/inscription motif, or era voice quote.
- `annotations`: 2–3 crisp **Chú Giải Khảo Cổ** (craft technique, hidden detail to look for on the 3D model, real historical connection).
- `relatedArtifactIds`: 2 sibling artifact IDs with narrative links so readers can hop across history like a living web.
- `storyKpReward`: One-time `+KP` bonus granted when the player finishes reading all 3 acts of a discovered artifact's story.

## 4. UI & Audio Delivery Standards
- **Zero forced waiting:** Subtle cinematic act transitions / optional gentle text reveal with instant-read toggle; never trap the player behind unskippable slow typing.
- **Voice Narration (`storyNarrator.ts`):**
  - Clean `window.speechSynthesis` Vietnamese (`vi-VN`) narrator with Play / Pause / Stop / Rate (`0.9× / 1.0× / 1.15×`), auto-advancing across Acts I → II → III.
  - Automatically ducks `musicEngine` BGM volume smoothly while speaking and restores it on pause/end/unmount.
  - Graceful fallback when browser lacks `vi-VN` voices (clear subtle notice, never throws errors).
- **Track A Purity (`AGENTS.md`):** All story data (`src/data/historicalStories.ts`) and read-tracking (`readStoryIds` + `claimStoryReadReward` in `useGameStore.ts`) stay 100% pure TypeScript with zero Three.js/DOM imports so Vitest verifies every single one of the 24 stories and 3 chapter chronicles.
