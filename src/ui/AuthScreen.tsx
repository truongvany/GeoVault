/**
 * T6.1 — AuthScreen.tsx
 * Vietnamese Hybrid Auth Screen (Đăng Nhập / Đăng Ký + Chơi nhanh tài khoản Khách).
 */

import { useState, type FormEvent } from 'react';
import {
  Cloud,
  Compass,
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
import { getAuthApiBaseUrl, useAuthStore } from '../store/authStore';

type AuthTab = 'login' | 'register';

export function AuthScreen() {
  const loading = useAuthStore((s) => s.loading);
  const error = useAuthStore((s) => s.error);
  const login = useAuthStore((s) => s.login);
  const register = useAuthStore((s) => s.register);
  const loginAsGuest = useAuthStore((s) => s.loginAsGuest);
  const clearError = useAuthStore((s) => s.clearError);

  const [tab, setTab] = useState<AuthTab>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localValidationError, setLocalValidationError] = useState<string | null>(null);

  const cloudEnabled = getAuthApiBaseUrl().length > 0;
  const activeError = localValidationError ?? error;

  const switchTab = (next: AuthTab) => {
    setTab(next);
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
      await register(username, password, displayName);
    } else {
      await login(username, password);
    }
  };

  return (
    <div className="relative flex min-h-full w-full items-center justify-center overflow-y-auto bg-gradient-to-br from-stone-950 via-stone-900 to-amber-950/40 p-4 text-stone-100">
      {/* Subtle decorative radial glow */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(245,158,11,0.14),transparent_55%)]" />

      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-amber-500/30 bg-stone-900/95 shadow-2xl shadow-black/60 backdrop-blur-md">
        {/* Hero Header */}
        <div className="border-b border-stone-800 bg-stone-950/75 px-7 py-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-500/15 text-amber-300 shadow-lg shadow-amber-500/10">
            <Compass className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-amber-100">GEOVAULT</h1>
          <p className="mt-1 text-xs text-stone-400">
            Hành Trình Khảo Cổ Địa Tầng 3D · Bộ Sưu Tập Di Sản Việt Nam
          </p>

          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-stone-800 bg-stone-900/90 px-3 py-1 text-[11px] font-medium text-stone-300">
            {cloudEnabled ? (
              <>
                <Cloud className="h-3.5 w-3.5 text-sky-400" />
                <span>Chế độ Hybrid: Đồng bộ Cloud D1 + Lưu cục bộ</span>
              </>
            ) : (
              <>
                <HardDrive className="h-3.5 w-3.5 text-emerald-400" />
                <span>Lưu đa tài khoản ngoại tuyến an toàn trên thiết bị</span>
              </>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 border-b border-stone-800 bg-stone-950/40 p-1.5">
          <button
            type="button"
            onClick={() => switchTab('login')}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition ${
              tab === 'login'
                ? 'bg-amber-400 text-stone-950 shadow'
                : 'text-stone-400 hover:bg-stone-800/70 hover:text-stone-200'
            }`}
          >
            <LogIn className="h-4 w-4" />
            Đăng Nhập
          </button>
          <button
            type="button"
            onClick={() => switchTab('register')}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition ${
              tab === 'register'
                ? 'bg-amber-400 text-stone-950 shadow'
                : 'text-stone-400 hover:bg-stone-800/70 hover:text-stone-200'
            }`}
          >
            <UserPlus className="h-4 w-4" />
            Đăng Ký
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {activeError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-3.5 py-2.5 text-xs font-medium text-rose-200">
              {activeError}
            </div>
          )}

          <div>
            <label
              htmlFor="auth-username"
              className="mb-1.5 block text-xs font-semibold text-stone-300"
            >
              Tên đăng nhập
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <input
                id="auth-username"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="vd: khaoco_vn"
                className="w-full rounded-xl border border-stone-700 bg-stone-950/80 py-2.5 pr-3.5 pl-10 text-sm text-stone-100 placeholder-stone-500 outline-none transition focus:border-amber-400"
              />
            </div>
          </div>

          {tab === 'register' && (
            <div>
              <label
                htmlFor="auth-display-name"
                className="mb-1.5 block text-xs font-semibold text-stone-300"
              >
                Tên hiển thị nhà khảo cổ (tùy chọn)
              </label>
              <div className="relative">
                <Sparkles className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-500" />
                <input
                  id="auth-display-name"
                  type="text"
                  maxLength={24}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="vd: Minh Khôi"
                  className="w-full rounded-xl border border-stone-700 bg-stone-950/80 py-2.5 pr-3.5 pl-10 text-sm text-stone-100 placeholder-stone-500 outline-none transition focus:border-amber-400"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1.5 block text-xs font-semibold text-stone-300"
            >
              Mật khẩu
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-500" />
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 4 ký tự"
                className="w-full rounded-xl border border-stone-700 bg-stone-950/80 py-2.5 pr-10 pl-10 text-sm text-stone-100 placeholder-stone-500 outline-none transition focus:border-amber-400"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-stone-400 hover:text-stone-200"
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {tab === 'register' && (
            <div>
              <label
                htmlFor="auth-confirm-password"
                className="mb-1.5 block text-xs font-semibold text-stone-300"
              >
                Nhập lại mật khẩu
              </label>
              <div className="relative">
                <ShieldCheck className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-500" />
                <input
                  id="auth-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu"
                  className="w-full rounded-xl border border-stone-700 bg-stone-950/80 py-2.5 pr-3.5 pl-10 text-sm text-stone-100 placeholder-stone-500 outline-none transition focus:border-amber-400"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 py-3 text-sm font-extrabold text-stone-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-300 active:scale-[0.99] disabled:opacity-50"
          >
            {tab === 'login' ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
            {loading
              ? 'Đang xử lý...'
              : tab === 'login'
                ? 'Vào Sảnh Chính'
                : 'Tạo Tài Khoản & Bắt Đầu'}
          </button>

          <div className="relative flex items-center py-1">
            <div className="flex-1 border-t border-stone-800" />
            <span className="px-3 text-[11px] font-medium text-stone-500">hoặc</span>
            <div className="flex-1 border-t border-stone-800" />
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={() => loginAsGuest()}
            className="w-full rounded-xl border border-stone-700 bg-stone-800/80 py-2.5 text-xs font-semibold text-stone-200 transition hover:border-amber-400/50 hover:bg-stone-800 hover:text-amber-200"
          >
            Chơi nhanh tài khoản Khách (Lưu riêng biệt)
          </button>
        </form>
      </div>
    </div>
  );
}

export default AuthScreen;
