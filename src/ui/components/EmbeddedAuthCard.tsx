/**
 * T20+ — EmbeddedAuthCard.tsx
 * AAA Pure-Game Split-Panel Temple Gate Auth Portal (Đăng nhập / Đăng ký).
 * - Matches GeoVault's chamfered Obsidian & Cast-Bronze visual language (`LandingPage` + `MainHubScreen`)
 * - Left Wing (desktop): Live crossfading subterranean sanctuary artwork + spinning Ngọc Lũ Logo + game seals
 * - Right Wing: Sliding bronze tab control (`layoutId`), recessed obsidian inputs with bronze focus glow,
 *   forged-gold `.rpg-play-cta` submit button, and chamfered jade Guest Play entry
 * - Automatically triggers the mandatory 2.8s Temple Gate `HubEntranceIntro` on sign-in / register / guest
 */

import { useState, type FormEvent, type MouseEvent } from 'react';
import {
  ArrowRight,
  Cloud,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  LogIn,
  Pickaxe,
  ShieldCheck,
  Sparkles,
  User,
  UserPlus,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { soundSynth } from '../../audio/soundSynth';
import { getAuthApiBaseUrl, useAuthStore } from '../../store/authStore';
import { useGameStore } from '../../store/useGameStore';
import { requestGameLandscape } from '../../utils/mobileOrientation';
import { GeoVaultLogo } from './GeoVaultLogo';
import { EASE_OUT_CUBIC, TAB_SPRING } from './HubMotionGraphics';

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
    soundSynth.playUiClick();
    setTab(next);
    setShowPassword(false);
    setShowConfirmPassword(false);
    setLocalValidationError(null);
    clearError();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    soundSynth.unlockAudio();
    setLocalValidationError(null);
    clearError();

    if (tab === 'register') {
      if (password !== confirmPassword) {
        setLocalValidationError('Mật khẩu nhập lại không khớp.');
        return;
      }
      void requestGameLandscape();
      const res = await register(username, password, displayName);
      if (res.ok) {
        useGameStore.getState().setShowHubIntro(true);
      }
    } else {
      void requestGameLandscape();
      const res = await login(username, password);
      if (res.ok) {
        useGameStore.getState().setShowHubIntro(true);
      }
    }
  };

  const handleGuestLogin = () => {
    soundSynth.unlockAudio();
    soundSynth.playUiClick();
    void requestGameLandscape();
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

  const sideArt =
    tab === 'login'
      ? '/images/landing/hero-sanctuary-gate.jpg'
      : '/images/landing/chapter-imperial.jpg';

  return (
    <div
      onMouseMove={handleCardSpotlight}
      className={`rpg-corner-panel relative w-full max-w-[780px] overflow-hidden shadow-[0_32px_90px_rgba(0,0,0,0.88)] ${className}`}
      style={{
        backgroundImage:
          'radial-gradient(320px circle at var(--mx, 65%) var(--my, 20%), rgba(212, 163, 89, 0.12), transparent 72%)',
      }}
    >
      {/* Top Engraved Antique Gold Horizon Bar */}
      <div
        aria-hidden="true"
        className="h-[2px] w-full"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(212,163,89,0.5) 20%, rgba(253,230,138,0.92) 50%, rgba(212,163,89,0.5) 80%, transparent 100%)',
        }}
      />

      {/* Decorative Engraved Corner L-Brackets */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-3 z-20 h-4 w-4 border-l border-t border-[#D4A359]/55"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-3 left-3 z-20 h-4 w-4 border-b border-l border-[#D4A359]/55"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-3 right-3 z-20 h-4 w-4 border-b border-r border-[#D4A359]/55"
      />

      <div className="grid grid-cols-1 md:grid-cols-[300px_1fr]">
        {/* =============================================================== */}
        {/* LEFT WING: CINEMATIC GAME ARTWORK & HERITAGE SEAL PANEL         */}
        {/* =============================================================== */}
        <div className="relative hidden flex-col justify-between overflow-hidden border-r border-[#D4A359]/22 bg-[#080605] p-6 md:flex">
          <AnimatePresence mode="sync" initial={false}>
            <motion.img
              key={sideArt}
              src={sideArt}
              alt=""
              aria-hidden="true"
              initial={{ opacity: 0, scale: 1.06 }}
              animate={{ opacity: 0.72, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.55, ease: EASE_OUT_CUBIC }}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
            />
          </AnimatePresence>

          {/* Atmospheric dark scrim for razor-legible overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(8,6,5,0.72) 0%, rgba(8,6,5,0.22) 42%, rgba(8,6,5,0.88) 80%, #080605 100%)',
            }}
          />

          {/* Top Emblem */}
          <div className="relative z-10">
            <GeoVaultLogo size="sm" showSubtitle />
          </div>

          {/* Bottom Narrative & Game Pillars */}
          <div className="relative z-10">
            <p className="font-mono text-[10px] font-semibold tracking-[0.22em] uppercase text-[#D4A359]">
              {tab === 'login' ? 'Hành Trình Tiếp Nối' : 'Khởi Tạo Hồ Sơ Mới'}
            </p>
            <p className="font-heritage mt-2 text-lg leading-snug font-semibold text-[#FEF6E4]">
              {tab === 'login'
                ? '“Đèn pin đã sạc đầy. Những bí mật dưới lòng đất đang chờ bạn quay lại.”'
                : '“Mỗi nhà khảo cổ sở hữu một Đại Bảo Tàng 3D và biên niên sử của riêng mình.”'}
            </p>

            <div className="mt-5 grid grid-cols-3 gap-2 border-t border-[#D4A359]/22 pt-4 text-center">
              <div>
                <span className="block font-mono text-sm font-bold text-[#FDE68A]">3</span>
                <span className="text-[10px] text-[#B5A694]">Di chỉ cổ</span>
              </div>
              <div className="border-x border-[#D4A359]/18">
                <span className="block font-mono text-sm font-bold text-[#FEF6E4]">24</span>
                <span className="text-[10px] text-[#B5A694]">Bảo vật 3D</span>
              </div>
              <div>
                <span className="block font-mono text-sm font-bold text-[#5EEAD4]">2–4</span>
                <span className="text-[10px] text-[#B5A694]">Co-op</span>
              </div>
            </div>
          </div>
        </div>

        {/* =============================================================== */}
        {/* RIGHT WING: CARVED OBSIDIAN AUTH FORM                           */}
        {/* =============================================================== */}
        <div className="relative flex flex-col justify-between bg-[#0E0B08]/92 p-5 sm:p-7">
          <div>
            {/* Compact Mobile Header Crest */}
            <div className="mb-4 flex items-center justify-between md:hidden">
              <GeoVaultLogo size="sm" />
            </div>

            {/* Form Title + Sync Status */}
            <div className="mb-5 flex items-start justify-between gap-3 pr-7 md:pr-8">
              <div>
                <p className="font-mono text-[10px] font-semibold tracking-[0.22em] uppercase text-[#D4A359]">
                  {tab === 'login' ? 'Cổng Khai Quật · Đăng Nhập' : 'Ghi Danh · Hồ Sơ Mới'}
                </p>
                <h2 className="font-heritage mt-1 text-2xl leading-tight font-semibold text-[#FEF6E4]">
                  {tab === 'login' ? 'Cổng Nhà Khảo Cổ' : 'Ghi Danh Thám Hiểm'}
                </h2>
              </div>

              <span
                title={
                  cloudEnabled
                    ? 'Đồng bộ Cloudflare D1 & cục bộ'
                    : 'Lưu cục bộ an toàn tách biệt theo tài khoản'
                }
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#D4A359]/25 bg-[#16110C]/90 px-2.5 py-1 text-[10px] font-medium text-[#C8B9A6]"
              >
                {cloudEnabled ? (
                  <>
                    <Cloud className="h-3 w-3 text-[#5EEAD4]" />
                    <span>Cloud</span>
                  </>
                ) : (
                  <>
                    <HardDrive className="h-3 w-3 text-[#D4A359]" />
                    <span>Cục bộ</span>
                  </>
                )}
              </span>
            </div>

            {/* Sliding-Pill Game Tab Bar */}
            <div
              role="tablist"
              aria-label="Chế độ tài khoản"
              className="mb-5 grid grid-cols-2 rounded-lg border border-[#D4A359]/22 bg-[#090705]/95 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'login'}
                onClick={() => switchTab('login')}
                className={`relative inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold tracking-wider uppercase transition-colors ${
                  tab === 'login' ? 'text-[#FEF6E4]' : 'text-[#9E9080] hover:text-[#E5D5C0]'
                }`}
              >
                {tab === 'login' && (
                  <motion.span
                    layoutId="auth-portal-tab"
                    transition={TAB_SPRING}
                    className="absolute inset-0 rounded-md border border-[#D4A359]/50 bg-gradient-to-b from-[#2A1E10] to-[#1A120A]"
                  />
                )}
                <LogIn className="relative z-10 h-3.5 w-3.5 text-[#D4A359]" />
                <span className="relative z-10">Đăng nhập</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={tab === 'register'}
                onClick={() => switchTab('register')}
                className={`relative inline-flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold tracking-wider uppercase transition-colors ${
                  tab === 'register' ? 'text-[#FEF6E4]' : 'text-[#9E9080] hover:text-[#E5D5C0]'
                }`}
              >
                {tab === 'register' && (
                  <motion.span
                    layoutId="auth-portal-tab"
                    transition={TAB_SPRING}
                    className="absolute inset-0 rounded-md border border-[#D4A359]/50 bg-gradient-to-b from-[#2A1E10] to-[#1A120A]"
                  />
                )}
                <UserPlus className="relative z-10 h-3.5 w-3.5 text-[#D4A359]" />
                <span className="relative z-10">Đăng ký</span>
              </button>
            </div>

            {/* Auth Form */}
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {activeError && (
                <div
                  role="alert"
                  className="rounded-lg border border-rose-500/45 bg-rose-950/65 px-3.5 py-2 text-xs font-medium text-rose-200"
                >
                  {activeError}
                </div>
              )}

              <div className={tab === 'register' ? 'grid grid-cols-1 gap-3 sm:grid-cols-2' : ''}>
                <div>
                  <label
                    htmlFor="portal-username"
                    className="mb-1.5 block text-[11px] font-semibold tracking-wider uppercase text-[#B9AA98]"
                  >
                    Tên đăng nhập
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8C7E6D]" />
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
                      className="w-full rounded-lg border border-[#D4A359]/20 bg-[#090705]/95 py-2.5 pr-3 pl-9 text-sm text-[#FEF6E4] placeholder-[#5F5448] transition focus:border-[#F5C563]/75 focus:shadow-[0_0_0_3px_rgba(212,163,89,0.14)] focus:outline-none"
                    />
                  </div>
                </div>

                {tab === 'register' && (
                  <div>
                    <label
                      htmlFor="portal-display"
                      className="mb-1.5 block text-[11px] font-semibold tracking-wider uppercase text-[#B9AA98]"
                    >
                      Tên hiển thị
                    </label>
                    <input
                      id="portal-display"
                      type="text"
                      maxLength={24}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Nhà Khảo Cổ"
                      className="w-full rounded-lg border border-[#D4A359]/20 bg-[#090705]/95 px-3 py-2.5 text-sm text-[#FEF6E4] placeholder-[#5F5448] transition focus:border-[#F5C563]/75 focus:shadow-[0_0_0_3px_rgba(212,163,89,0.14)] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <div className={tab === 'register' ? 'grid grid-cols-1 gap-3 sm:grid-cols-2' : ''}>
                <div>
                  <label
                    htmlFor="portal-password"
                    className="mb-1.5 block text-[11px] font-semibold tracking-wider uppercase text-[#B9AA98]"
                  >
                    Mật khẩu
                  </label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8C7E6D]" />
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
                      className="w-full rounded-lg border border-[#D4A359]/20 bg-[#090705]/95 py-2.5 pr-9 pl-9 text-sm text-[#FEF6E4] placeholder-[#5F5448] transition focus:border-[#F5C563]/75 focus:shadow-[0_0_0_3px_rgba(212,163,89,0.14)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      aria-pressed={showPassword}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#8C7E6D] transition-colors hover:text-[#FDE68A]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {tab === 'register' && (
                  <div>
                    <label
                      htmlFor="portal-confirm"
                      className="mb-1.5 block text-[11px] font-semibold tracking-wider uppercase text-[#B9AA98]"
                    >
                      Xác nhận mật khẩu
                    </label>
                    <div className="relative">
                      <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#8C7E6D]" />
                      <input
                        id="portal-confirm"
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        minLength={4}
                        maxLength={64}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Nhập lại mật khẩu"
                        className="w-full rounded-lg border border-[#D4A359]/20 bg-[#090705]/95 py-2.5 pr-9 pl-9 text-sm text-[#FEF6E4] placeholder-[#5F5448] transition focus:border-[#F5C563]/75 focus:shadow-[0_0_0_3px_rgba(212,163,89,0.14)] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((v) => !v)}
                        aria-label={showConfirmPassword ? 'Ẩn mật khẩu nhập lại' : 'Hiện mật khẩu nhập lại'}
                        aria-pressed={showConfirmPassword}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[#8C7E6D] transition-colors hover:text-[#FDE68A]"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* MONUMENTAL FORGED-GOLD CHAMFERED SUBMIT CTA */}
              <button
                type="submit"
                disabled={loading}
                className="rpg-play-cta btn-press mt-2 flex w-full items-center justify-center gap-2.5 py-3.5 text-xs font-bold tracking-[0.16em] uppercase text-[#140D05] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Pickaxe className="h-4 w-4" />
                <span>
                  {loading
                    ? 'Đang mở cổng đại sảnh...'
                    : tab === 'login'
                      ? 'Bước Vào Sảnh Chính'
                      : 'Khai Mở Hồ Sơ Khảo Cổ'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {/* Engraved Diamond Divider */}
            <div className="my-4 flex items-center gap-3">
              <div className="h-px flex-1 bg-gradient-to-r from-transparent to-[#D4A359]/25" />
              <span className="h-1.5 w-1.5 rotate-45 border border-[#D4A359]/60 bg-[#1A130B]" />
              <span className="font-mono text-[10px] tracking-[0.18em] uppercase text-[#8A7D6D]">
                Hoặc
              </span>
              <span className="h-1.5 w-1.5 rotate-45 border border-[#D4A359]/60 bg-[#1A130B]" />
              <div className="h-px flex-1 bg-gradient-to-l from-transparent to-[#D4A359]/25" />
            </div>

            {/* Chamfered Jade Guest Play Entry */}
            <button
              type="button"
              onClick={handleGuestLogin}
              className="rpg-rail-btn rpg-rail-btn-jade btn-press flex w-full items-center justify-center gap-2 py-2.5 text-xs font-semibold tracking-wider text-[#99F6E4] hover:text-[#CCFBF1]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#5EEAD4]" />
              <span>Chơi nhanh tài khoản Khách (Lưu cục bộ)</span>
            </button>
          </div>

          {/* Security Footer Note */}
          <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-[#8A7D6D]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#D4A359]/80" />
            <span>Tiến trình RF, KP &amp; 24 cổ vật cô lập riêng theo từng tài khoản</span>
          </p>
        </div>
      </div>
    </div>
  );
}

export default EmbeddedAuthCard;
