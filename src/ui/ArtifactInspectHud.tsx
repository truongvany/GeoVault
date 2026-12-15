/**
 * T4.2 / T9.3 — ArtifactInspectHud.tsx
 * Inspect modal for both 3-Hall 3D Museum ([E] on pedestal) and 2D Museum Gallery.
 * - Discovered: 360° interactive 3D preview + full Vietnamese Historical Encyclopedia Dossier
 * - Undiscovered: Real archaeological field clues computed from artifacts.ts, chapters.ts,
 *   dropTables.ts, strata.ts, and equipment.ts (Chapter, Stratum depth, Best Chest tier,
 *   Pickaxe Lv recommendation & Trowel/Brush Grade S advice)
 * - Clean Editorial Museum layout (hairline dividers, zero nested dashed boxes, atomic selectors)
 * - Displays [ESC / E] ONLY in 3D museum (`appScreen === 'museum_3d'`)
 */

import { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  Compass,
  FileText,
  Layers,
  Lock,
  Pickaxe,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { storyNarrator } from '../audio/storyNarrator';
import { getArtifactById } from '../data/artifacts';
import { getChapter } from '../data/chapters';
import {
  CHEST_TIER_DROP_TABLES,
  getAdjustedChestRarityTable,
} from '../data/dropTables';
import { getPickaxeTier } from '../data/equipment';
import { STRATA } from '../data/strata';
import { ArtifactPreviewCanvas } from '../scene/ArtifactModels';
import { useGameStore } from '../store/useGameStore';
import type {
  ArtifactRarity,
  ChapterDef,
  ChapterId,
  ChestTier,
  DiggableStratumId,
  EquipmentLevel,
  QualityGrade,
} from '../types/game';
import { ArtifactEmblemSvg } from './components/ArtifactEmblemSvg';
import { ArtifactStoryReader } from './components/ArtifactStoryReader';

const RARITY_STYLES: Record<
  ArtifactRarity,
  { label: string; textCls: string; dotBg: string; bestChestTier: ChestTier }
> = {
  common: {
    label: 'Phổ Thông',
    textCls: 'text-[#C8B9A6]',
    dotBg: 'bg-[#A89A89]',
    bestChestTier: 'common_chest',
  },
  rare: {
    label: 'Hiếm',
    textCls: 'text-sky-300',
    dotBg: 'bg-sky-400',
    bestChestTier: 'rare_chest',
  },
  epic: {
    label: 'Sử Thi',
    textCls: 'text-purple-300',
    dotBg: 'bg-purple-400',
    bestChestTier: 'royal_chest',
  },
  legendary: {
    label: 'Huyền Thoại',
    textCls: 'text-[#FDE68A]',
    dotBg: 'bg-[#F59E0B]',
    bestChestTier: 'royal_chest',
  },
};

const CHAPTER_ACCENT_HEX: Record<ChapterId, string> = {
  dong_son: '#D4A359',
  cham_pa: '#E07A48',
  imperial_citadel: '#5EEAD4',
};

const GRADE_BADGES: Record<QualityGrade, { label: string; cls: string }> = {
  S: {
    label: 'Hạng S · Nguyên Vẹn Hoàn Hảo',
    cls: 'text-[#FDE68A]',
  },
  A: {
    label: 'Hạng A · Bảo Quản Tốt',
    cls: 'text-[#5EEAD4]',
  },
  B: {
    label: 'Hạng B · Trầy Xước Nhẹ',
    cls: 'text-[#C8B9A6]',
  },
};

function getStratumDepthRangeM(
  chapter: ChapterDef,
  stratumId: DiggableStratumId,
): { minDepthM: number; maxDepthM: number; layerNumber: number } {
  const { surfaceY, bedrockMaxY, alluvialMinY, rammedEarthMinY, limestoneMinY } =
    chapter.depthConfig;

  switch (stratumId) {
    case 'alluvial_sand':
      return {
        minDepthM: 0,
        maxDepthM: Math.max(1, surfaceY - alluvialMinY),
        layerNumber: 1,
      };
    case 'rammed_earth':
      return {
        minDepthM: Math.max(1, surfaceY - alluvialMinY),
        maxDepthM: Math.max(2, surfaceY - rammedEarthMinY),
        layerNumber: 2,
      };
    case 'ancient_limestone':
      return {
        minDepthM: Math.max(2, surfaceY - rammedEarthMinY),
        maxDepthM: Math.max(3, surfaceY - limestoneMinY),
        layerNumber: 3,
      };
    case 'sealed_monolith':
      return {
        minDepthM: Math.max(3, surfaceY - limestoneMinY),
        maxDepthM: Math.max(4, surfaceY - bedrockMaxY),
        layerNumber: 4,
      };
  }
}

export function ArtifactInspectHud() {
  const activeModal = useGameStore((s) => s.activeModal);
  const inspectArtifactId = useGameStore((s) => s.inspectedArtifactId);
  const museum = useGameStore((s) => s.museum);
  const appScreen = useGameStore((s) => s.appScreen);
  const unlockedChapters = useGameStore((s) => s.unlockedChapters);
  const pickaxeLevel = useGameStore((s) => s.equipment.pickaxeLevel);
  const openModal = useGameStore((s) => s.openModal);
  const closeModal = useGameStore((s) => s.closeModal);

  const [dossierTab, setDossierTab] = useState<'story' | 'specs'>('story');

  const is3DMuseum = appScreen === 'museum_3d';

  useEffect(() => {
    setDossierTab('story');
    storyNarrator.stop();
  }, [inspectArtifactId]);

  useEffect(() => {
    if (activeModal !== 'artifact_inspect') {
      storyNarrator.stop();
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || (is3DMuseum && e.code === 'KeyE')) {
        e.preventDefault();
        storyNarrator.stop();
        closeModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, is3DMuseum, closeModal]);

  if (activeModal !== 'artifact_inspect' || !inspectArtifactId) return null;

  const artifact = getArtifactById(inspectArtifactId);
  if (!artifact) return null;

  const chapter = getChapter(artifact.chapterId);
  const entry = museum[artifact.id];
  const rarityInfo = RARITY_STYLES[artifact.rarity];
  const chapterHex = CHAPTER_ACCENT_HEX[artifact.chapterId];

  // Computed real archaeological clues from game data
  const bestChestDef = CHEST_TIER_DROP_TABLES[rarityInfo.bestChestTier];
  const targetStratum = STRATA[bestChestDef.targetStratum];
  const depthInfo = getStratumDepthRangeM(chapter, bestChestDef.targetStratum);
  const chestCountInSite = chapter.depthConfig.chestCounts[bestChestDef.tier];
  const gradeSChancePct = Math.round(
    getAdjustedChestRarityTable(bestChestDef.tier, 'S')[artifact.rarity] * 100,
  );
  const recLevel = Math.min(5, Math.max(1, targetStratum.recLv)) as EquipmentLevel;
  const recommendedPickaxe = getPickaxeTier(recLevel);
  const isChapterUnlocked = unlockedChapters.includes(artifact.chapterId);
  const isPickaxeReady = pickaxeLevel >= recLevel;

  const secondaryRareChestChancePct =
    artifact.rarity === 'epic'
      ? Math.round(getAdjustedChestRarityTable('rare_chest', 'S').epic * 100)
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060504]/82 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          closeModal();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="artifact-inspect-title"
        className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-2xl border border-[#D4A359]/30 bg-[#0E0B08] text-stone-100 shadow-[0_28px_84px_rgba(0,0,0,0.85)] ${
          entry ? 'max-w-5xl' : 'max-w-3xl'
        }`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#D4A359]/18 bg-[#0A0806] px-6 py-4">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className={`inline-flex items-center gap-1.5 font-semibold ${rarityInfo.textCls}`}>
                <span aria-hidden="true" className={`h-1.5 w-1.5 rotate-45 ${rarityInfo.dotBg}`} />
                {rarityInfo.label}
              </span>
              <span className="text-stone-600">·</span>
              <span className="text-[#A89A89]">{chapter.nameVi}</span>
            </div>

            <h2
              id="artifact-inspect-title"
              className="font-heritage text-2xl leading-[1.2] font-semibold text-[#FEF6E4] sm:text-[28px]"
            >
              {entry ? artifact.nameVi : `Hồ sơ gợi ý · ${chapter.shortNameVi}`}
            </h2>
          </div>

          <button
            type="button"
            onClick={closeModal}
            className="shrink-0 rounded-lg border border-[#D4A359]/24 bg-[#16110D] p-1.5 text-[#C8B9A6] transition-colors duration-200 hover:border-[#D4A359]/55 hover:text-[#FEF6E4]"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body — Clean 2-Column Editorial Split with Hairline Divider (Zero Nested Boxes) */}
        <div className="grid flex-1 grid-cols-1 divide-y divide-[#D4A359]/16 overflow-y-auto overscroll-contain md:grid-cols-12 md:divide-x md:divide-y-0">
          {/* Left Stage: 3D Preview OR Archaeological Silhouette & Depth Profile */}
          <div className="flex flex-col justify-between p-5 sm:p-6 md:col-span-5">
            {entry ? (
              <>
                <div className="overflow-hidden rounded-xl border border-[#D4A359]/22 bg-[#080705]">
                  <ArtifactPreviewCanvas
                    meshKind={artifact.meshKind}
                    grade={entry.bestGrade}
                    className="h-64 w-full"
                  />
                </div>
                <p className="mt-3 text-center text-xs text-[#9C8E7D]">
                  Kéo chuột xoay 360° · Cuộn để phóng to chi tiết
                </p>
              </>
            ) : (
              <div className="flex h-full flex-col justify-between gap-5">
                <div
                  className="relative flex h-56 flex-col items-center justify-center overflow-hidden rounded-xl border border-[#D4A359]/18 px-4 text-center"
                  style={{
                    background: `radial-gradient(ellipse 75% 75% at 50% 42%, ${chapterHex}22, #090706 76%)`,
                  }}
                >
                  <ArtifactEmblemSvg
                    meshKind={artifact.meshKind}
                    discovered={false}
                    className="h-24 w-24 opacity-90"
                  />
                  <div
                    aria-hidden="true"
                    className="mt-3 h-px w-28"
                    style={{
                      background: `linear-gradient(90deg, transparent, ${chapterHex}88, transparent)`,
                    }}
                  />
                  <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#C8B9A6]">
                    <Lock className="h-3.5 w-3.5 text-[#D4A359]" />
                    Bản vẽ nhận dạng chưa khai quật
                  </p>
                </div>

                {/* Stratum & Depth Profile Summary */}
                <div className="space-y-2 border-t border-[#D4A359]/14 pt-4 text-xs tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#9C8E7D]">Tầng mục tiêu</span>
                    <span className="font-semibold text-[#FEF6E4]">
                      Tầng {depthInfo.layerNumber} · {targetStratum.nameVi}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#9C8E7D]">Độ sâu dự kiến</span>
                    <span className="font-semibold text-[#FDE68A]">
                      -{depthInfo.minDepthM}m đến -{depthInfo.maxDepthM}m
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#9C8E7D]">Mật độ {bestChestDef.nameVi}</span>
                    <span className="font-semibold text-[#5EEAD4]">
                      {chestCountInSite} rương / địa đạo
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Dossier: 3-Act Story & Encyclopedia Card OR Real Archaeological Clues */}
          <div className="flex flex-col justify-between gap-4 p-5 sm:p-6 md:col-span-7">
            {entry ? (
              <div className="flex flex-col gap-4">
                {/* Clean Hairline Mode Switcher: 3-Act Story vs Archaeological Dossier */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4A359]/18">
                  <div className="flex items-center gap-5" role="tablist" aria-label="Chế độ xem hồ sơ cổ vật">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={dossierTab === 'story'}
                      onClick={() => setDossierTab('story')}
                      className={`relative inline-flex items-center gap-1.5 pb-2.5 text-xs font-semibold uppercase tracking-[0.12em] transition ${
                        dossierTab === 'story'
                          ? 'text-[#FDE68A]'
                          : 'text-[#9C8E7D] hover:text-[#EAE0D2]'
                      }`}
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Câu Chuyện 3 Hồi
                      {dossierTab === 'story' && (
                        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[2px] bg-[#D4A359]" />
                      )}
                    </button>

                    <button
                      type="button"
                      role="tab"
                      aria-selected={dossierTab === 'specs'}
                      onClick={() => setDossierTab('specs')}
                      className={`relative inline-flex items-center gap-1.5 pb-2.5 text-xs font-semibold uppercase tracking-[0.12em] transition ${
                        dossierTab === 'specs'
                          ? 'text-[#FDE68A]'
                          : 'text-[#9C8E7D] hover:text-[#EAE0D2]'
                      }`}
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Hồ Sơ Khảo Cổ
                      {dossierTab === 'specs' && (
                        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[2px] bg-[#D4A359]" />
                      )}
                    </button>
                  </div>

                  <span className={`pb-2 text-xs font-bold ${GRADE_BADGES[entry.bestGrade].cls}`}>
                    {GRADE_BADGES[entry.bestGrade].label}
                  </span>
                </div>

                {dossierTab === 'story' ? (
                  <ArtifactStoryReader
                    artifactId={artifact.id}
                    compact
                    onSelectArtifact={(nextId) => openModal('artifact_inspect', nextId)}
                  />
                ) : (
                  <div className="divide-y divide-[#D4A359]/14">
                    {/* Grade & Metadata */}
                    <div className="space-y-2.5 pb-4">
                      <div
                        className={`inline-flex items-center gap-2 text-sm font-bold ${GRADE_BADGES[entry.bestGrade].cls}`}
                      >
                        <Award className="h-4.5 w-4.5" />
                        <span>{GRADE_BADGES[entry.bestGrade].label}</span>
                      </div>

                      <div className="space-y-1.5 text-sm text-[#CFC3B4]">
                        <p className="flex items-start gap-2">
                          <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#D4A359]" />
                          <span>
                            <strong className="text-[#FEF6E4]">Niên đại:</strong> {artifact.eraVi}
                          </span>
                        </p>
                        <p className="flex items-start gap-2">
                          <Layers className="mt-0.5 h-4 w-4 shrink-0 text-[#D4A359]" />
                          <span>
                            <strong className="text-[#FEF6E4]">Chất liệu:</strong>{' '}
                            {artifact.materialVi}
                          </span>
                        </p>
                      </div>
                    </div>

                    {/* Historical Summary */}
                    <div className="py-4">
                      <h3 className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4A359]">
                        <BookOpen className="h-3.5 w-3.5" />
                        Tóm tắt bách khoa sử học
                      </h3>
                      <p className="text-sm leading-relaxed text-[#E2D6C5]">{artifact.summaryVi}</p>
                    </div>

                    {/* Discovery Telemetry */}
                    <div className="space-y-2 pt-4 text-xs text-[#A89A89] tabular-nums">
                      <div className="flex items-center justify-between">
                        <span>Số lần khai quật</span>
                        <span className="font-semibold text-[#FEF6E4]">
                          {entry.discoveredCount} lần
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Phát hiện lần đầu</span>
                        <span className="font-medium text-[#D8CCC0]">
                          {new Date(entry.firstFoundAt).toLocaleDateString('vi-VN')}
                        </span>
                      </div>
                      {entry.bestGrade !== 'S' && (
                        <p className="border-l-2 border-[#D4A359]/60 pl-3 pt-0.5 text-xs leading-relaxed text-[#E5B567]">
                          Mẹo nâng Hạng S: Dùng Bay &amp; Chổi [2] bóc sạch Đất sét bảo quản (nguyên
                          vẹn ≥ 90%) để mở khóa hào quang vàng và tối đa Điểm Tri Thức.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="divide-y divide-[#D4A359]/14">
                {/* Clue 1: Chapter & Era */}
                <div className="space-y-1.5 pb-4">
                  <h3 className="inline-flex items-center gap-2 text-xs font-semibold text-[#D4A359]">
                    <Compass className="h-3.5 w-3.5" />
                    Chương di chỉ &amp; niên đại
                  </h3>
                  <p className="text-sm font-semibold text-[#FEF6E4]">{chapter.nameVi}</p>
                  <p className="text-xs leading-relaxed text-[#B5A694]">
                    Niên đại {chapter.eraSummaryVi}.{' '}
                    {isChapterUnlocked ? (
                      <span className="font-medium text-[#5EEAD4]">
                        Bạn đã mở khóa di chỉ này.
                      </span>
                    ) : (
                      <span className="font-medium text-[#F5B951] tabular-nums">
                        Cần tích lũy {chapter.unlockKp} KP để mở khóa di chỉ này.
                      </span>
                    )}
                  </p>
                </div>

                {/* Clue 2: Rarity & Best Chest / Stratum */}
                <div className="space-y-1.5 py-4">
                  <h3 className="inline-flex items-center gap-2 text-xs font-semibold text-[#D4A359]">
                    <Sparkles className="h-3.5 w-3.5" />
                    Độ hiếm &amp; bậc Rương rơi tốt nhất
                  </h3>
                  <p className="text-sm leading-relaxed text-[#E2D6C5] tabular-nums">
                    Nhóm <strong className={rarityInfo.textCls}>{rarityInfo.label}</strong> (+
                    {artifact.baseKp} KP gốc) — ưu tiên săn{' '}
                    <strong className="text-[#FEF6E4]">{bestChestDef.nameVi}</strong> tại tầng{' '}
                    <strong className="text-[#FEF6E4]">
                      {targetStratum.nameVi} (Lv.{targetStratum.recLv})
                    </strong>
                    , tỷ lệ rơi đạt{' '}
                    <strong className="text-[#FDE68A]">{gradeSChancePct}%</strong> khi giữ nguyên
                    vẹn Hạng S.
                  </p>
                  {secondaryRareChestChancePct !== null && (
                    <p className="text-xs text-[#A89A89] tabular-nums">
                      Ngoài ra vẫn có thể tìm thấy từ Rương Hiếm ở tầng Đá vôi Lv.3 (tỷ lệ{' '}
                      {secondaryRareChestChancePct}% ở Hạng S).
                    </p>
                  )}
                </div>

                {/* Clue 3: Pickaxe & Preservation Toolkit */}
                <div className="space-y-2 pt-4">
                  <h3 className="inline-flex items-center gap-2 text-xs font-semibold text-[#D4A359]">
                    <Pickaxe className="h-3.5 w-3.5" />
                    Cấp Cuốc &amp; dụng cụ đề xuất
                  </h3>
                  <p className="text-sm leading-relaxed text-[#E2D6C5] tabular-nums">
                    Đề xuất{' '}
                    <strong className="text-[#FEF6E4]">
                      {recommendedPickaxe.nameVi} (Lv.{recommendedPickaxe.level}+)
                    </strong>{' '}
                    để khoét hiệu quả tầng {targetStratum.nameVi}.{' '}
                    {isPickaxeReady ? (
                      <span className="font-medium text-[#5EEAD4]">
                        Cuốc hiện tại (Lv.{pickaxeLevel}) đã đạt chuẩn.
                      </span>
                    ) : (
                      <span className="font-medium text-[#F5B951]">
                        Cuốc hiện tại mới Lv.{pickaxeLevel}, nên nâng cấp tại Kho để giảm số nhát
                        đào.
                      </span>
                    )}
                  </p>
                  <p className="flex items-start gap-2 text-xs leading-relaxed text-[#B5A694]">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2DD4BF]" />
                    <span>
                      Khi chạm lớp Đất sét bảo quản quanh Rương, đổi ngay sang{' '}
                      <strong className="text-[#FEF6E4]">Bay &amp; Chổi [2]</strong> để gọt sạch
                      giữ <strong className="text-[#FDE68A]">Hạng S (≥ 90% nguyên vẹn)</strong> và
                      tránh kích nổ bom trong bán kính 3.5m.
                    </span>
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-[#D4A359]/18 bg-[#0A0806] px-6 py-3.5">
          <span className="text-xs text-[#8C7E6E]">
            {entry
              ? 'Hiện vật đã được lưu vĩnh viễn vào Bảo Tàng Quốc Gia'
              : 'Hồ sơ sử học đầy đủ sẽ mở khóa ngay sau khi giám định tại Kho'}
          </span>

          <button
            type="button"
            onClick={closeModal}
            className="bronze-sheen inline-flex items-center rounded-xl border border-[#FDE68A]/65 bg-gradient-to-r from-[#C28E36] via-[#E8AD3E] to-[#C98720] px-5 py-2 text-xs font-bold text-[#0A0806] transition-[filter,transform] duration-200 ease-out hover:brightness-110 active:scale-[0.98]"
          >
            {is3DMuseum ? 'Quay lại Bảo Tàng [ESC / E]' : 'Quay lại Bảo Tàng'}
          </button>
        </div>
      </div>
    </div>
  );
}
