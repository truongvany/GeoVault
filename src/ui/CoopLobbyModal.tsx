/**
 * T5.3 — CoopLobbyModal.tsx
 * 3-Tab Co-op & Cloud Save Modal:
 * 1. Tạo Phòng (Host 6-char room code)
 * 2. Vào Phòng (Join by 6-char code)
 * 3. Tổ Đội & Bảng Xếp Hạng (Roster + Global Leaderboard + Cloud Save Sync)
 */

import { useEffect, useState } from 'react';
import {
  CloudUpload,
  Copy,
  Crown,
  LogOut,
  PlusCircle,
  RefreshCw,
  Trophy,
  UserPlus,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { CHAPTERS } from '../data/chapters';
import { coopClient, type LeaderboardEntry } from '../net/coopClient';
import { useGameStore } from '../store/useGameStore';
import type { ChapterId } from '../types/game';

type LobbyTab = 'host' | 'join' | 'roster';

const PEER_COLORS = ['#38BDF8', '#F59E0B', '#34D399', '#F472B6'] as const;

export function CoopLobbyModal() {
  const activeModal = useGameStore((s) => s.activeModal);
  const closeModal = useGameStore((s) => s.closeModal);
  const unlockedChapters = useGameStore((s) => s.unlockedChapters);
  const currentChapter = useGameStore((s) => s.currentChapter);
  const displayName = useGameStore((s) => s.displayName);
  const coop = useGameStore((s) => s.coop);

  const [tab, setTab] = useState<LobbyTab>('host');
  const [nameInput, setNameInput] = useState(displayName);
  const [selectedChapter, setSelectedChapter] = useState<ChapterId>(currentChapter);
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'info' | 'error'; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [lbLoading, setLbLoading] = useState(false);
  const [lbError, setLbError] = useState<string | null>(null);

  useEffect(() => {
    if (activeModal !== 'coop_lobby') return;
    setNameInput(displayName);
    setSelectedChapter(currentChapter);
    setFeedback(null);
    if (coop.status === 'connected') {
      setTab('roster');
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        closeModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, closeModal, currentChapter, displayName, coop.status]);

  useEffect(() => {
    if (activeModal === 'coop_lobby' && tab === 'roster') {
      void loadLeaderboard();
    }
  }, [activeModal, tab]);

  if (activeModal !== 'coop_lobby') return null;

  const backendReady = coopClient.isBackendConfigured();

  const loadLeaderboard = async () => {
    setLbLoading(true);
    setLbError(null);
    const res = await coopClient.fetchLeaderboard(30);
    setLeaderboard(res.entries);
    if (res.error) setLbError(res.error);
    setLbLoading(false);
  };

  const handleSaveName = () => {
    coopClient.setDisplayName(nameInput);
    setFeedback({ kind: 'info', text: `Đã cập nhật tên nhà khảo cổ: ${nameInput.trim() || 'Nhà Khảo Cổ'}` });
  };

  const handleCreateRoom = async () => {
    setBusy(true);
    setFeedback(null);
    coopClient.setDisplayName(nameInput);
    const res = await coopClient.createRoom(selectedChapter);
    setBusy(false);
    if (!res.ok) {
      setFeedback({ kind: 'error', text: res.error || 'Không thể tạo phòng.' });
      return;
    }
    setFeedback({ kind: 'info', text: `Đã tạo phòng Co-op thành công! Mã phòng: ${res.roomCode}` });
    setTab('roster');
  };

  const handleJoinRoom = async () => {
    setBusy(true);
    setFeedback(null);
    coopClient.setDisplayName(nameInput);
    const res = await coopClient.joinRoom(joinCode);
    setBusy(false);
    if (!res.ok) {
      setFeedback({ kind: 'error', text: res.error || 'Không thể tham gia phòng.' });
      return;
    }
    setTab('roster');
  };

  const handleCopyCode = async () => {
    if (!coop.roomCode) return;
    try {
      await navigator.clipboard.writeText(coop.roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleCloudSync = async () => {
    setBusy(true);
    setFeedback(null);
    coopClient.setDisplayName(nameInput);
    const res = await coopClient.syncCloudSaveNow();
    setBusy(false);
    if (!res.ok) {
      setFeedback({ kind: 'error', text: res.error || 'Không thể đồng bộ Cloud Save.' });
      return;
    }
    setFeedback({ kind: 'info', text: 'Đã đồng bộ tiến trình & Bảo Tàng 3D lên Cloudflare D1!' });
    void loadLeaderboard();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-sky-500/35 bg-stone-900 text-stone-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-800 bg-stone-950/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-sky-100">Tổ Đội Khai Quật Co-op (2–4 Người)</h2>
              <p className="text-xs text-stone-400">
                Đào chung địa đạo Smooth Voxel · Instanced Chest Loot (1 người bóc Rương, cả đội cùng nhận!)
              </p>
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

        {/* Status Bar + Display Name */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 bg-stone-950/40 px-6 py-3 text-xs">
          <div className="flex items-center gap-2">
            {coop.status === 'connected' ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 font-bold text-emerald-300">
                <Wifi className="h-3.5 w-3.5" /> Đang trong phòng: {coop.roomCode} ({coop.peers.length}/4)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-800 px-2.5 py-1 font-semibold text-stone-300">
                <WifiOff className="h-3.5 w-3.5 text-stone-400" /> Chế độ Chơi Đơn (Offline an toàn)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="coop-name-input" className="text-stone-400">
              Tên hiển thị:
            </label>
            <input
              id="coop-name-input"
              type="text"
              maxLength={24}
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onBlur={handleSaveName}
              className="w-40 rounded-lg border border-stone-700 bg-stone-950 px-2.5 py-1 text-xs text-stone-100 focus:border-sky-400 focus:outline-none"
              placeholder="Nhà Khảo Cổ"
            />
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-stone-800 bg-stone-950/30 px-6 pt-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab('host')}
            className={`flex items-center gap-1.5 border-b-2 px-4 py-2.5 transition ${
              tab === 'host'
                ? 'border-sky-400 text-sky-300'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <PlusCircle className="h-3.5 w-3.5" /> Tạo Phòng (Host)
          </button>
          <button
            type="button"
            onClick={() => setTab('join')}
            className={`flex items-center gap-1.5 border-b-2 px-4 py-2.5 transition ${
              tab === 'join'
                ? 'border-sky-400 text-sky-300'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" /> Vào Phòng
          </button>
          <button
            type="button"
            onClick={() => setTab('roster')}
            className={`flex items-center gap-1.5 border-b-2 px-4 py-2.5 transition ${
              tab === 'roster'
                ? 'border-sky-400 text-sky-300'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Trophy className="h-3.5 w-3.5" /> Tổ Đội &amp; Bảng Xếp Hạng
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          {!backendReady && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-950/30 px-4 py-3 text-xs text-amber-200">
              <strong>Lưu ý cấu hình:</strong> Biến môi trường <code className="font-mono">VITE_API_BASE_URL</code> chưa được thiết lập. Chế độ <strong>Chơi Đơn (Solo)</strong> vẫn hoạt động 100% offline. Để bật Co-op &amp; Cloud Save, chạy <code className="font-mono">cd worker &amp;&amp; npm run dev</code> và trỏ <code className="font-mono">VITE_API_BASE_URL</code> tới Worker URL.
            </div>
          )}

          {(feedback || coop.errorMessage) && (
            <div
              className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
                feedback?.kind === 'error' || coop.errorMessage
                  ? 'border-rose-500/40 bg-rose-950/40 text-rose-200'
                  : 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
              }`}
            >
              {feedback?.text ?? coop.errorMessage}
            </div>
          )}

          {/* TAB 1: HOST */}
          {tab === 'host' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  Chọn Chương Di Chỉ cho Tổ Đội
                </h3>
                <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {CHAPTERS.map((ch) => {
                    const unlocked = unlockedChapters.includes(ch.id);
                    const active = selectedChapter === ch.id;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => setSelectedChapter(ch.id)}
                        className={`rounded-xl border p-3 text-left transition ${
                          active
                            ? 'border-sky-400 bg-sky-500/15'
                            : unlocked
                              ? 'border-stone-700 bg-stone-950/60 hover:border-stone-500'
                              : 'cursor-not-allowed border-stone-800 bg-stone-950/30 opacity-50'
                        }`}
                      >
                        <div className="text-xs font-bold text-stone-100">{ch.shortNameVi}</div>
                        <div className="mt-1 text-[11px] text-stone-400">
                          {unlocked ? ch.eraSummaryVi : `Cần mở khóa (${ch.unlockKp} KP)`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleCreateRoom}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-400 px-5 py-2.5 text-xs font-bold text-stone-950 transition hover:bg-sky-300 disabled:opacity-50"
              >
                <PlusCircle className="h-4 w-4" />
                {busy ? 'Đang khởi tạo phòng...' : 'Tạo Phòng Co-op (2–4 người)'}
              </button>
            </div>
          )}

          {/* TAB 2: JOIN */}
          {tab === 'join' && (
            <div className="space-y-4">
              <p className="text-xs text-stone-300">
                Nhập mã phòng 6 ký tự từ Trưởng nhóm để cùng vào chung 1 địa đạo Smooth Voxel:
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  maxLength={6}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                  placeholder="VD: K7M4P9"
                  className="w-48 rounded-xl border border-stone-700 bg-stone-950 px-4 py-2.5 font-mono text-base font-bold tracking-widest text-sky-300 uppercase focus:border-sky-400 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={busy || joinCode.length !== 6}
                  onClick={handleJoinRoom}
                  className="inline-flex items-center gap-2 rounded-xl bg-sky-400 px-5 py-2.5 text-xs font-bold text-stone-950 transition hover:bg-sky-300 disabled:opacity-40"
                >
                  <UserPlus className="h-4 w-4" />
                  {busy ? 'Đang đồng bộ địa đạo...' : 'Tham Gia Tổ Đội'}
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: ROSTER & LEADERBOARD */}
          {tab === 'roster' && (
            <div className="space-y-5">
              {/* Active Room Card */}
              {coop.roomCode && (
                <div className="rounded-xl border border-sky-500/35 bg-sky-950/20 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-semibold uppercase text-sky-400">Mã phòng tổ đội</div>
                      <div className="mt-0.5 flex items-center gap-2">
                        <span className="font-mono text-2xl font-extrabold tracking-widest text-sky-200">
                          {coop.roomCode}
                        </span>
                        <button
                          type="button"
                          onClick={handleCopyCode}
                          className="inline-flex items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1 text-xs font-semibold text-sky-200 hover:bg-sky-500/25"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          {copied ? 'Đã sao chép!' : 'Sao chép mã'}
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => coopClient.leaveRoom()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200 transition hover:bg-rose-500/25"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Rời Phòng về Chơi Đơn
                    </button>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {coop.peers.map((peer) => (
                      <div
                        key={peer.playerId}
                        className="flex items-center justify-between rounded-lg border border-stone-800 bg-stone-950/70 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: PEER_COLORS[peer.colorIndex % PEER_COLORS.length] }}
                          />
                          <span className="font-semibold text-stone-100">{peer.displayName}</span>
                          {peer.isHost && <Crown className="h-3.5 w-3.5 text-amber-400" />}
                        </div>
                        <span className="font-mono text-[11px] text-stone-400">Cuốc Lv.{peer.pickaxeLevel}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Cloud Save Sync Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-800 bg-stone-950/60 p-3.5 text-xs">
                <div>
                  <div className="font-bold text-stone-200">Đồng bộ Cloud Save (Cloudflare D1)</div>
                  <div className="text-[11px] text-stone-400">
                    {coop.lastCloudSavedAt
                      ? `Lần lưu gần nhất: ${new Date(coop.lastCloudSavedAt).toLocaleTimeString('vi-VN')}`
                      : 'Tiến trình đang được lưu tự động tại máy cục bộ (localStorage).'}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCloudSync}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
                >
                  <CloudUpload className="h-3.5 w-3.5" />
                  Đồng bộ Cloud Save
                </button>
              </div>

              {/* Global Leaderboard */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                    <Trophy className="h-4 w-4" /> Bảng Xếp Hạng Nhà Khảo Cổ
                  </h3>
                  <button
                    type="button"
                    disabled={lbLoading}
                    onClick={loadLeaderboard}
                    className="inline-flex items-center gap-1 rounded-md border border-stone-700 bg-stone-800 px-2.5 py-1 text-[11px] text-stone-300 hover:bg-stone-700"
                  >
                    <RefreshCw className={`h-3 w-3 ${lbLoading ? 'animate-spin' : ''}`} />
                    Làm mới
                  </button>
                </div>

                {lbError ? (
                  <div className="rounded-xl border border-stone-800 bg-stone-950/50 p-4 text-center text-xs text-stone-400">
                    {lbError}
                  </div>
                ) : leaderboard.length === 0 ? (
                  <div className="rounded-xl border border-stone-800 bg-stone-950/50 p-4 text-center text-xs text-stone-400">
                    {lbLoading ? 'Đang tải bảng xếp hạng...' : 'Chưa có nhà khảo cổ nào đồng bộ lên Cloud.'}
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-xl border border-stone-800">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-stone-950/80 text-[11px] uppercase text-stone-400">
                        <tr>
                          <th className="px-3 py-2">#</th>
                          <th className="px-3 py-2">Nhà Khảo Cổ</th>
                          <th className="px-3 py-2 text-right">Cổ Vật</th>
                          <th className="px-3 py-2 text-right">Hạng S</th>
                          <th className="px-3 py-2 text-right">KP</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-800/80 bg-stone-950/40">
                        {leaderboard.map((entry) => (
                          <tr key={`${entry.rank}_${entry.displayName}`}>
                            <td className="px-3 py-2 font-mono font-bold text-amber-300">#{entry.rank}</td>
                            <td className="px-3 py-2 font-semibold text-stone-100">{entry.displayName}</td>
                            <td className="px-3 py-2 text-right font-mono text-emerald-300">
                              {entry.artifactCount}/24
                            </td>
                            <td className="px-3 py-2 text-right font-mono text-amber-300">
                              ★ {entry.sGradeCount}
                            </td>
                            <td className="px-3 py-2 text-right font-mono text-sky-300">
                              {entry.kp.toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-stone-800 bg-stone-950/60 px-6 py-3">
          <button
            type="button"
            onClick={closeModal}
            className="rounded-lg bg-stone-800 px-4 py-2 text-xs font-bold text-stone-200 transition hover:bg-stone-700"
          >
            Đóng [ESC]
          </button>
        </div>
      </div>
    </div>
  );
}
