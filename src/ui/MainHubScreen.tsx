/**
 * T6.2 — MainHubScreen.tsx
 * Central Hub after Auth: Top bar (Account, RF, KP, X/24, Co-op, Logout) +
 * 3 prominent cards (Đảo Khai Quật, Kho Vật Phẩm, Bảo Tàng Của Tôi) & sub-views.
 */

import {
  Award,
  BookOpen,
  ChevronRight,
  Coins,
  Compass,
  Landmark,
  LogOut,
  Map,
  PackageOpen,
  Pickaxe,
  User,
  Users,
} from 'lucide-react';
import { ARTIFACTS } from '../data/artifacts';
import { getChapter } from '../data/chapters';
import { getPickaxeTier } from '../data/equipment';
import { useAuthStore } from '../store/authStore';
import { useGameStore } from '../store/useGameStore';
import { IslandSelectView } from './IslandSelectView';
import { MuseumGalleryView } from './MuseumGalleryView';
import { WarehouseView } from './WarehouseView';

export function MainHubScreen() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const hubSection = useGameStore((s) => s.hubSection);
  const setHubSection = useGameStore((s) => s.setHubSection);
  const setAppScreen = useGameStore((s) => s.setAppScreen);
  const openModal = useGameStore((s) => s.openModal);

  const displayName = useGameStore((s) => s.displayName);
  const rf = useGameStore((s) => s.rf);
  const kp = useGameStore((s) => s.kp);
  const museum = useGameStore((s) => s.museum);
  const chestBag = useGameStore((s) => s.chestBag);
  const unlockedChapters = useGameStore((s) => s.unlockedChapters);
  const currentChapter = useGameStore((s) => s.currentChapter);
  const equipment = useGameStore((s) => s.equipment);
  const coopStatus = useGameStore((s) => s.coop.status);
  const coopRoomCode = useGameStore((s) => s.coop.roomCode);

  const discoveredCount = ARTIFACTS.filter((a) => Boolean(museum[a.id])).length;
  const gradeSCount = ARTIFACTS.filter((a) => museum[a.id]?.bestGrade === 'S').length;
  const activeChapter = getChapter(currentChapter);
  const pickaxeTier = getPickaxeTier(equipment.pickaxeLevel);
  const pickaxeDurPct = Math.round((equipment.pickaxeDurability / pickaxeTier.maxDurability) * 100);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-gradient-to-b from-stone-950 via-stone-900 to-stone-950 text-stone-100">
      {/* Top Bar */}
      <header className="shrink-0 border-b border-stone-800/90 bg-stone-950/90 px-4 py-3 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          {/* Brand + User */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setHubSection('home')}
              className="flex items-center gap-2.5 rounded-xl pr-2 text-left transition hover:opacity-90"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
                <Compass className="h-5 w-5" />
              </div>
              <div>
                <div className="text-base font-extrabold tracking-tight text-amber-100">
                  GEOVAULT
                </div>
                <div className="text-[10px] font-semibold tracking-wider text-stone-400 uppercase">
                  Sảnh Chính Khảo Cổ
                </div>
              </div>
            </button>

            <div className="hidden h-7 w-px bg-stone-800 sm:block" />

            <div className="flex items-center gap-2 rounded-xl border border-stone-800 bg-stone-900/90 px-3 py-1.5 text-xs">
              <User className="h-3.5 w-3.5 text-amber-400" />
              <span className="font-bold text-stone-100">{user?.displayName || displayName}</span>
              {user && (
                <span className="hidden text-stone-500 sm:inline">@{user.username}</span>
              )}
            </div>
          </div>

          {/* Currencies + Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-3 rounded-xl border border-stone-800 bg-stone-900/90 px-3.5 py-1.5 text-xs">
              <span className="flex items-center gap-1.5 font-bold text-amber-300">
                <Coins className="h-4 w-4" />
                {rf.toLocaleString()} RF
              </span>
              <span className="text-stone-700">|</span>
              <span className="flex items-center gap-1.5 font-bold text-sky-300">
                <BookOpen className="h-4 w-4" />
                {kp.toLocaleString()} KP
              </span>
              <span className="text-stone-700">|</span>
              <span className="flex items-center gap-1.5 font-bold text-emerald-300">
                <Award className="h-4 w-4" />
                {discoveredCount}/24
              </span>
            </div>

            <button
              type="button"
              onClick={() => openModal('coop_lobby')}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                coopStatus === 'connected'
                  ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                  : 'border-stone-700 bg-stone-800/90 text-stone-200 hover:border-sky-400/50 hover:text-sky-200'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              {coopStatus === 'connected' && coopRoomCode ? `Co-op #${coopRoomCode}` : 'Co-op'}
            </button>

            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-700 bg-stone-900 px-3 py-1.5 text-xs font-semibold text-stone-300 transition hover:border-rose-400/50 hover:bg-rose-950/40 hover:text-rose-200"
            >
              <LogOut className="h-3.5 w-3.5" />
              Đăng xuất
            </button>
          </div>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto">
        {hubSection === 'home' && (
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
            {/* Hero Expedition Banner */}
            <div className="relative overflow-hidden rounded-3xl border border-amber-500/30 bg-gradient-to-r from-stone-900 via-stone-900 to-amber-950/40 p-6 shadow-xl sm:p-8">
              <div className="relative z-10 flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-[11px] font-bold text-amber-300">
                    <Compass className="h-3.5 w-3.5" />
                    Di chỉ đang chọn: {activeChapter.nameVi}
                  </span>
                  <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-amber-50 sm:text-3xl">
                    Xin chào, {user?.displayName || displayName}!
                  </h1>
                  <p className="mt-1.5 max-w-xl text-sm text-stone-300">
                    Chuẩn bị trang bị trong Kho Vật Phẩm, chọn Đảo Khai Quật để xuống địa đạo săn
                    Rương Cổ Vật, hoặc tham quan Bảo Tàng 3D của riêng bạn.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setAppScreen('island')}
                  className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-amber-400 px-6 py-3.5 text-sm font-extrabold text-stone-950 shadow-lg shadow-amber-500/25 transition hover:bg-amber-300 active:scale-[0.99]"
                >
                  <Pickaxe className="h-5 w-5" />
                  Vào Đảo Khai Quật Ngay
                </button>
              </div>
            </div>

            {/* 3 Prominent Hub Cards */}
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {/* Card 1: Đảo Khai Quật */}
              <button
                type="button"
                onClick={() => setHubSection('islands')}
                className="group flex flex-col justify-between rounded-3xl border border-stone-800 bg-stone-900/85 p-6 text-left shadow-lg transition hover:-translate-y-0.5 hover:border-amber-400/60 hover:bg-stone-900"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400 transition group-hover:scale-105">
                      <Map className="h-7 w-7" />
                    </div>
                    <span className="rounded-full bg-stone-800 px-2.5 py-1 text-[11px] font-bold text-amber-300">
                      {unlockedChapters.length}/3 Chương
                    </span>
                  </div>
                  <h2 className="mt-5 text-xl font-extrabold text-stone-50 group-hover:text-amber-200">
                    Đảo Khai Quật
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-stone-400">
                    Chọn 1 trong 3 Chương Di Chỉ Lịch Sử (Đông Sơn, Chăm Pa, Hoàng Thành), mở khóa
                    bằng KP, tạo địa đạo mới và bắt đầu khai quật 3D.
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-stone-800 pt-4 text-xs font-bold text-amber-300">
                  <span>Chọn Đảo &amp; Xuống Hầm</span>
                  <ChevronRight className="h-4 w-4 transition group-hover:translate-x-1" />
                </div>
              </button>

              {/* Card 2: Kho Vật Phẩm */}
              <button
                type="button"
                onClick={() => setHubSection('warehouse')}
                className="group flex flex-col justify-between rounded-3xl border border-stone-800 bg-stone-900/85 p-6 text-left shadow-lg transition hover:-translate-y-0.5 hover:border-amber-400/60 hover:bg-stone-900"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-orange-500/15 text-orange-400 transition group-hover:scale-105">
                      <PackageOpen className="h-7 w-7" />
                    </div>
                    {chestBag.length > 0 ? (
                      <span className="animate-pulse rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-extrabold text-stone-950">
                        {chestBag.length} Rương chờ mở!
                      </span>
                    ) : (
                      <span className="rounded-full bg-stone-800 px-2.5 py-1 text-[11px] font-bold text-stone-300">
                        Cuốc {pickaxeDurPct}% bền
                      </span>
                    )}
                  </div>
                  <h2 className="mt-5 text-xl font-extrabold text-stone-50 group-hover:text-amber-200">
                    Kho Vật Phẩm
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-stone-400">
                    Mở Rương Cổ Vật với mô hình 360°, sửa &amp; nâng cấp 5 trang bị chuyên dụng, và
                    mua sắm 6 loại vật tư thực địa.
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-stone-800 pt-4 text-xs font-bold text-amber-300">
                  <span>Mở Kho &amp; Xưởng Rèn</span>
                  <ChevronRight className="h-4 w-4 transition group-hover:translate-x-1" />
                </div>
              </button>

              {/* Card 3: Bảo Tàng Của Tôi */}
              <button
                type="button"
                onClick={() => setHubSection('museum')}
                className="group flex flex-col justify-between rounded-3xl border border-stone-800 bg-stone-900/85 p-6 text-left shadow-lg transition hover:-translate-y-0.5 hover:border-amber-400/60 hover:bg-stone-900"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-400 transition group-hover:scale-105">
                      <Landmark className="h-7 w-7" />
                    </div>
                    <span className="rounded-full bg-stone-800 px-2.5 py-1 text-[11px] font-bold text-emerald-300">
                      {discoveredCount}/24 · {gradeSCount} S
                    </span>
                  </div>
                  <h2 className="mt-5 text-xl font-extrabold text-stone-50 group-hover:text-amber-200">
                    Bảo Tàng Của Tôi
                  </h2>
                  <p className="mt-2 text-xs leading-relaxed text-stone-400">
                    Chiêm ngưỡng 24 cổ vật di sản theo 3 Chương, đọc Thẻ Bách Khoa Sử Học 360°,
                    hoặc tự do đi bộ tham quan Bảo Tàng 3D.
                  </p>

                  <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-stone-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all"
                      style={{ width: `${(discoveredCount / 24) * 100}%` }}
                    />
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-stone-800 pt-4 text-xs font-bold text-amber-300">
                  <span>Xem Bộ Sưu Tập &amp; 3D</span>
                  <ChevronRight className="h-4 w-4 transition group-hover:translate-x-1" />
                </div>
              </button>
            </div>
          </div>
        )}

        {hubSection === 'islands' && <IslandSelectView onBack={() => setHubSection('home')} />}
        {hubSection === 'warehouse' && <WarehouseView onBack={() => setHubSection('home')} />}
        {hubSection === 'museum' && <MuseumGalleryView onBack={() => setHubSection('home')} />}
      </div>
    </div>
  );
}

export default MainHubScreen;
