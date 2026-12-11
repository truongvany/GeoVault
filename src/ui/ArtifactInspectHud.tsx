/**
 * T4.2 — ArtifactInspectHud.tsx
 * Opens when pressing [E] on any museum pedestal in the 3-Hall 3D Museum.
 * Displays a 360° interactive 3D preview + full Vietnamese Historical Encyclopedia Card.
 */

import { useEffect } from 'react';
import { Award, BookOpen, Calendar, Layers, Sparkles, X } from 'lucide-react';
import { getArtifactById } from '../data/artifacts';
import { getChapter } from '../data/chapters';
import { ArtifactPreviewCanvas } from '../scene/ArtifactModels';
import { useGameStore } from '../store/useGameStore';
import type { ArtifactRarity, QualityGrade } from '../types/game';

const RARITY_STYLES: Record<ArtifactRarity, { label: string; cls: string }> = {
  common: { label: 'Phổ Thông', cls: 'border-stone-500/50 bg-stone-800/80 text-stone-200' },
  rare: { label: 'Hiếm', cls: 'border-sky-400/50 bg-sky-950/80 text-sky-300' },
  epic: { label: 'Sử Thi', cls: 'border-purple-400/50 bg-purple-950/80 text-purple-300' },
  legendary: { label: 'Huyền Thoại', cls: 'border-amber-400/70 bg-amber-950/80 text-amber-300' },
};

const GRADE_BADGES: Record<QualityGrade, { label: string; cls: string }> = {
  S: {
    label: 'Hạng S · Nguyên Vẹn Hoàn Hảo',
    cls: 'border-amber-400 bg-amber-500/20 text-amber-200 shadow-amber-500/20 shadow-md',
  },
  A: { label: 'Hạng A · Bảo Quản Tốt', cls: 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200' },
  B: { label: 'Hạng B · Trầy Xước Nhẹ', cls: 'border-stone-400/50 bg-stone-700/40 text-stone-200' },
};

export function ArtifactInspectHud() {
  const activeModal = useGameStore((s) => s.activeModal);
  const inspectArtifactId = useGameStore((s) => s.inspectedArtifactId);
  const museum = useGameStore((s) => s.museum);
  const closeModal = useGameStore((s) => s.closeModal);

  useEffect(() => {
    if (activeModal !== 'artifact_inspect') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyE') {
        e.preventDefault();
        closeModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, closeModal]);

  if (activeModal !== 'artifact_inspect' || !inspectArtifactId) return null;

  const artifact = getArtifactById(inspectArtifactId);
  if (!artifact) return null;

  const chapter = getChapter(artifact.chapterId);
  const entry = museum[artifact.id];
  const rarityInfo = RARITY_STYLES[artifact.rarity];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-amber-500/40 bg-stone-900 text-stone-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 bg-stone-950/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-amber-100">
                  {entry ? artifact.nameVi : '??? · Hiện Vật Chưa Khai Quật'}
                </h2>
                <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${rarityInfo.cls}`}>
                  {rarityInfo.label}
                </span>
              </div>
              <p className="text-xs text-stone-400">{chapter.nameVi}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeModal}
            className="rounded-lg border border-stone-700 bg-stone-800 p-1.5 text-stone-300 transition hover:bg-stone-700"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 gap-5 p-6 md:grid-cols-2">
          {/* Left: 3D Interactive Viewer */}
          <div className="flex flex-col gap-3">
            {entry ? (
              <>
                <ArtifactPreviewCanvas
                  meshKind={artifact.meshKind}
                  grade={entry.bestGrade}
                  className="h-64 w-full overflow-hidden rounded-xl border border-stone-800 bg-stone-950"
                />
                <p className="text-center text-[11px] text-stone-400">
                  Kéo chuột để xoay hiện vật 360°
                </p>
              </>
            ) : (
              <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-stone-700 bg-stone-950/60 p-6 text-center">
                <Sparkles className="mb-3 h-8 w-8 text-stone-600" />
                <p className="text-sm font-semibold text-stone-300">Chưa có trong Bảo Tàng</p>
                <p className="mt-1 text-xs text-stone-400">
                  Hãy khai quật Rương Cổ Vật tại <strong>{chapter.nameVi}</strong> để mở khóa hiện vật này!
                </p>
              </div>
            )}
          </div>

          {/* Right: Encyclopedia Card & Discovery Stats */}
          <div className="flex flex-col justify-between gap-4">
            {entry ? (
              <>
                <div className="space-y-3">
                  <div
                    className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-bold ${GRADE_BADGES[entry.bestGrade].cls}`}
                  >
                    <Award className="h-4 w-4" />
                    {GRADE_BADGES[entry.bestGrade].label}
                  </div>

                  <div className="space-y-1.5 rounded-xl border border-stone-800 bg-stone-950/60 p-3 text-xs">
                    <div className="flex items-start gap-2 text-stone-300">
                      <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <span>
                        <strong className="text-stone-200">Niên đại:</strong> {artifact.eraVi}
                      </span>
                    </div>
                    <div className="flex items-start gap-2 text-stone-300">
                      <Layers className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                      <span>
                        <strong className="text-stone-200">Chất liệu:</strong> {artifact.materialVi}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-stone-800/80 bg-stone-950/40 p-3.5">
                    <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-amber-400">
                      Thẻ Bách Khoa Sử Học
                    </h3>
                    <p className="text-xs leading-relaxed text-stone-200">{artifact.summaryVi}</p>
                  </div>
                </div>

                <div className="space-y-2 border-t border-stone-800 pt-3 text-xs text-stone-400">
                  <div className="flex items-center justify-between">
                    <span>Số lần khai quật:</span>
                    <span className="font-bold text-stone-200">{entry.discoveredCount} lần</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Phát hiện lần đầu:</span>
                    <span className="font-mono text-stone-300">
                      {new Date(entry.firstFoundAt).toLocaleDateString('vi-VN')}
                    </span>
                  </div>
                  {entry.bestGrade !== 'S' && (
                    <p className="rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-300">
                      Mẹo: Dùng Bay &amp; Chổi bóc sạch Đất sét bảo quản (Integrity ≥ 90%) để nâng cấp lên Hạng S có hào quang vàng!
                    </p>
                  )}
                </div>
              </>
            ) : (
              <div className="flex h-full flex-col justify-center gap-3 text-xs text-stone-400">
                <p className="leading-relaxed">
                  Hồ sơ Bách Khoa Sử Học sẽ tự động mở khóa ngay khi bạn khai quật và giám định thành công hiện vật này tại Bàn Giám Định.
                </p>
                <div className="rounded-xl border border-stone-800 bg-stone-950/50 p-3">
                  <p className="text-stone-300">
                    <strong>Khu vực di chỉ:</strong> {chapter.nameVi}
                  </p>
                  <p className="mt-1 text-stone-300">
                    <strong>Độ hiếm:</strong> {rarityInfo.label}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end border-t border-stone-800 bg-stone-950/60 px-6 py-3">
          <button
            type="button"
            onClick={closeModal}
            className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-stone-950 transition hover:bg-amber-300"
          >
            Quay lại Bảo Tàng [ESC / E]
          </button>
        </div>
      </div>
    </div>
  );
}
