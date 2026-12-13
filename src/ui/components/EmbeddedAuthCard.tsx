/**
 * EmbeddedAuthCard.tsx — Redesigned Glassmorphic Heritage Login & Registration Card.
 * Built directly inside the Hero Game Portal (`LandingPage.tsx`) and reused by `AuthScreen.tsx`.
 * Follows `gemini-frontend-design`:
 * - Strictly 2 fonts (`Cormorant Garamond` + `Be Vietnam Pro`, zero monospace clutter)
 * - Clean sentence case, refined glassmorphism over the live 3D background, subtle antique-bronze trim
 * - Triggers the 2.4s Bronze Drum `HubEntranceIntro` on sign-in / registration / guest play
 */

import { useState, type FormEvent, type MouseEvent } from 'react';
import {
  Cloud,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  LogIn,
  ShieldCheck,
  Sparkles,
  User,
  UserPlus,
} from 'lucide-react';
import { getAuthApiBaseUrl, useAuthStore } from '../../store/authStore';
import { useGameStore } from '../../store/useGameStore';

export type AuthCardTab = 'login' | 'register';

export interface EmbeddedAuthCardProps {
  initialTab?: AuthCardTab;
  className?: string;
}

export function EmbeddedAuthCard({
  initialTab = 'login',
  className = '',
}: EmbeddedAuthCardProps) {
  const loading = useAuthStore((s) => s.loading);
  const error = useAuthStore((s) => s.error);
  const login = useAuthStore((s) => s.login);
  const register = useAuthStore((s) => s.register);
  const loginAsGuest = useAuthStore((s) => s.loginAsGuest);
  const clearError = useAuthStore((s) => s.clearError);

  const [tab, setTab] = useState<AuthCardTab>(initialTab);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [localValidationError, setLocalValidationError] = useState<string | null>(null);

  const cloudEnabled = getAuthApiBaseUrl().length > 0;
  const activeError = localValidationError ?? error;

  const switchTab = (next: AuthCardTab) => {
    setTab(next);
    setShowPassword(false);
    setShowConfirmPassword(false);
    setLocalValidationError(null);
    clearError();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalValidationError(null);
    clearError();

    if (tab === 'register') {
      if (password !== confirmPassword) {
        setLocalValidationError('Mật khẩu nhập lại không khớp.');
        return;
      }
      const res = await register(username, password, displayName);
      if (res.ok) {
        useGameStore.getState().setShowHubIntro(true);
      }
    } else {
      const res = await login(username, password);
      if (res.ok) {
        useGameStore.getState().setShowHubIntro(true);
      }
    }
  };

  const handleGuestLogin = () => {
    const res = loginAsGuest();
    if (res.ok) {
      useGameStore.getState().setShowHubIntro(true);
    }
  };

  const handleCardSpotlight = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    e.currentTarget.style.setProperty('--mx', `${x.toFixed(1)}%`);
    e.currentTarget.style.setProperty('--my', `${y.toFixed(1)}%`);
  };

  return (
    <div
      onMouseMove={handleCardSpotlight}
      className={`relative w-full max-w-[420px] overflow-hidden rounded-2xl border border-amber-400/25 bg-[#0D0A08]/82 shadow-[0_24px_70px_rgba(0,0,0,0.78)] backdrop-blur-xl ${className}`}
      style={{
        backgroundImage:
          'radial-gradient(260px circle at var(--mx, 50%) var(--my, 15%), rgba(212, 163, 89, 0.11), transparent 72%)',
      }}
    >
      {/* Top Antique Gold Hairline Highlight */}
      <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-amber-400/80 to-transparent" />

      <div className="p-5 sm:p-6">
        {/* Card Header */}
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="font-heritage text-2xl leading-tight font-bold tracking-tight text-amber-50">
              {tab === 'login' ? 'Cổng Nhà Khảo Cổ' : 'Ghi Danh Thám Hiểm'}
            </h2>
            <p className="mt-0.5 text-xs text-stone-400">
              {tab === 'login'
                ? 'Đăng nhập để tiếp tục hành trình & bảo tàng 3D'
                : 'Tạo hồ sơ lưu trữ riêng cho 24 cổ vật di sản'}
            </p>
          </div>
          <span
            title={cloudEnabled ? 'Đồng bộ Cloudflare D1 & cục bộ' : 'Lưu cục bộ an toàn theo tài khoản'}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-stone-700/80 bg-stone-900/85 px-2.5 py-1 text-[11px] font-medium text-stone-300"
          >
            {cloudEnabled ? (
              <>
                <Cloud className="h-3 w-3 text-teal-300" />
                <span>Cloud</span>
              </>
            ) : (
              <>
                <HardDrive className="h-3 w-3 text-amber-300" />
                <span>Offline</span>
              </>
            )}
          </span>
        </div>

        {/* Segmented Auth Tab Control */}
        <div className="mb-4 grid grid-cols-2 rounded-xl border border-stone-800 bg-stone-950/85 p-1">
          <button
            type="button"
            onClick={() => switchTab('login')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
              tab === 'login'
                ? 'bg-gradient-to-r from-amber-500/25 to-amber-400/20 text-amber-200 ring-1 ring-amber-400/40'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <LogIn className="h-3.5 w-3.5" />
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => switchTab('register')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
              tab === 'register'
                ? 'bg-gradient-to-r from-amber-500/25 to-amber-400/20 text-amber-200 ring-1 ring-amber-400/40'
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <UserPlus className="h-3.5 w-3.5" />
            Đăng ký
          </button>
        </div>

        {/* Form — compact 2-column rows in Register tab so Login & Register share identical vertical height */}
        <form onSubmit={handleSubmit} className="space-y-3">
          {activeError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs font-medium text-rose-200">
              {activeError}
            </div>
          )}

          <div className={tab === 'register' ? 'grid grid-cols-1 gap-2.5 sm:grid-cols-2' : ''}>
            <div>
              <label htmlFor="portal-username" className="mb-1 block text-xs font-medium text-stone-300">
                Tên đăng nhập
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-500" />
                <input
                  id="portal-username"
                  type="text"
                  required
                  minLength={3}
                  maxLength={24}
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="vd: khaoco_vn"
                  className="w-full rounded-xl border border-stone-800 bg-stone-950/85 py-2 pr-3 pl-9 text-sm text-stone-100 placeholder-stone-600 transition focus:border-amber-400/75 focus:bg-stone-950 focus:outline-none"
                />
              </div>
            </div>

            {tab === 'register' && (
              <div>
                <label htmlFor="portal-display" className="mb-1 block text-xs font-medium text-stone-300">
                  Tên hiển thị
                </label>
                <input
                  id="portal-display"
                  type="text"
                  maxLength={24}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Nhà Khảo Cổ"
                  className="w-full rounded-xl border border-stone-800 bg-stone-950/85 px-3 py-2 text-sm text-stone-100 placeholder-stone-600 transition focus:border-amber-400/75 focus:bg-stone-950 focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className={tab === 'register' ? 'grid grid-cols-1 gap-2.5 sm:grid-cols-2' : ''}>
            <div>
              <label htmlFor="portal-password" className="mb-1 block text-xs font-medium text-stone-300">
                Mật khẩu
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-500" />
                <input
                  id="portal-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={4}
                  maxLength={64}
                  autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={tab === 'register' ? '≥ 4 ký tự' : 'Tối thiểu 4 ký tự'}
                  className="w-full rounded-xl border border-stone-800 bg-stone-950/85 py-2 pr-9 pl-9 text-sm text-stone-100 placeholder-stone-600 transition focus:border-amber-400/75 focus:bg-stone-950 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  aria-pressed={showPassword}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-stone-500 transition-colors duration-200 hover:text-amber-300"
                >
                  {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            {tab === 'register' && (
              <div>
                <label htmlFor="portal-confirm" className="mb-1 block text-xs font-medium text-stone-300">
                  Nhập lại mật khẩu
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-stone-500" />
                  <input
                    id="portal-confirm"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={4}
                    maxLength={64}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Xác nhận"
                    className="w-full rounded-xl border border-stone-800 bg-stone-950/85 py-2 pr-9 pl-9 text-sm text-stone-100 placeholder-stone-600 transition-colors duration-200 focus:border-amber-400/75 focus:bg-stone-950 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    aria-label={showConfirmPassword ? 'Ẩn mật khẩu nhập lại' : 'Hiện mật khẩu nhập lại'}
                    aria-pressed={showConfirmPassword}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-stone-500 transition-colors duration-200 hover:text-amber-300"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="bronze-sheen mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300/60 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 px-5 py-2.5 text-sm font-bold text-stone-950 shadow-lg shadow-amber-500/20 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
          >
            {tab === 'login' ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
            {loading
              ? 'Đang xác thực...'
              : tab === 'login'
                ? 'Bước vào Sảnh Chính'
                : 'Tạo tài khoản & Khai quật'}
          </button>
        </form>

        {/* Subtle Divider */}
        <div className="my-3.5 flex items-center gap-3 text-xs text-stone-500">
          <div className="h-px flex-1 bg-stone-800/90" />
          <span>hoặc</span>
          <div className="h-px flex-1 bg-stone-800/90" />
        </div>

        {/* 1-Click Guest Play */}
        <button
          type="button"
          disabled={loading}
          onClick={handleGuestLogin}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-teal-400/35 bg-teal-950/40 px-4 py-2 text-xs font-semibold text-teal-200 transition hover:border-teal-400/70 hover:bg-teal-950/70 disabled:opacity-50"
        >
          <Sparkles className="h-3.5 w-3.5 text-teal-300" />
          Chơi nhanh tài khoản Khách (Lưu cục bộ)
        </button>

        <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[11px] text-stone-500">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-amber-400/80" />
          <span>Tiến trình RF, KP &amp; 24 cổ vật cô lập riêng theo tài khoản</span>
        </p>
      </div>
    </div>
  );
}

export default EmbeddedAuthCard;
