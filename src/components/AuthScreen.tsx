/**
 * AuthScreen Component
 * Full-bleed dark obsidian editorial Login & Register screen (#060607) with:
 * - Purposeful warm orange radial light blooms (.kasatune-auth-bloom)
 * - Asymmetric full-screen editorial showcase featuring Kasatune Top-3 portrait rank previews
 *   and miniature waveform cue (with hover photo zoom)
 * - Single focused frosted glass auth panel (.kasatune-glass-panel, R-10 dose cap)
 * - Responsive mobile layout with 44px+ accessible tap targets and zero overflow (R-03, R-39)
 */

import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, Loader2, Mail, Lock, User, Play } from 'lucide-react';
import { KasatuneLogoIcon } from './KasatuneLogo';
import {
  GOOGLE_CLIENT_ID,
  loginWithEmail,
  registerWithEmail,
  type AuthUser,
} from '../utils/authStore';

interface AuthScreenProps {
  onAuthenticated: (user: AuthUser) => void;
  initialError?: string | null;
}

const PREVIEW_CARDS = [
  { rank: '1', label: 'Top Global', artist: 'Chart Pilihan', img: '/covers/radiohead.jpg' },
  { rank: '2', label: 'Pop & R&B', artist: 'Koleksi Hits', img: '/covers/brunomars.jpg' },
  { rank: '3', label: 'J-Pop & OST', artist: 'Lirik Tersinkron', img: '/covers/akumanoko.jpg' },
];

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onAuthenticated,
  initialError = null,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError);

  const currentYear = new Date().getFullYear();

  useEffect(() => {
    if (initialError) {
      setErrorMsg(initialError);
    }
  }, [initialError]);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const authErr = params.get('auth_error') || params.get('error');
      if (authErr) {
        if (authErr === 'cancelled' || authErr === 'access_denied') {
          setErrorMsg('Login Google dibatalkan.');
        } else {
          setErrorMsg(`Login Google gagal (${authErr}). Silakan coba lagi.`);
        }
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    } catch {}
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      const res =
        mode === 'register'
          ? await registerWithEmail({ name, email, password })
          : await loginWithEmail({ email, password });

      if (res.error) {
        setErrorMsg(res.error);
        return;
      }
      if (res.user) {
        onAuthenticated(res.user);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleLogin = () => {
    setErrorMsg(null);
    setIsGoogleLoading(true);

    try {
      const stateBytes = new Uint8Array(12);
      if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
        crypto.getRandomValues(stateBytes);
      }
      const state =
        Array.from(stateBytes, (b) => b.toString(16).padStart(2, '0')).join('') ||
        String(Date.now());
      try {
        sessionStorage.setItem('kasatune_google_oauth_state', state);
      } catch {}

      const redirectUri = `${window.location.origin}/`;

      const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      authUrl.searchParams.set('client_id', GOOGLE_CLIENT_ID);
      authUrl.searchParams.set('redirect_uri', redirectUri);
      authUrl.searchParams.set('response_type', 'token');
      authUrl.searchParams.set('scope', 'openid email profile');
      authUrl.searchParams.set('prompt', 'select_account');
      authUrl.searchParams.set('include_granted_scopes', 'true');
      authUrl.searchParams.set('state', state);

      window.location.assign(authUrl.toString());
    } catch {
      setIsGoogleLoading(false);
      setErrorMsg('Gagal membuka halaman login Google.');
    }
  };

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setErrorMsg(null);
  };

  return (
    <div className="min-h-[100dvh] w-full bg-[#060607] kasatune-auth-bloom text-[#F5EBDD] flex flex-col justify-between overflow-y-auto overflow-x-hidden select-none">
      {/* Top Minimal Brand Header */}
      <header className="w-full px-5 sm:px-10 lg:px-14 pt-5 pb-2 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <KasatuneLogoIcon size={28} />
          <span className="text-base font-bold tracking-tight text-[#F5EBDD]">
            Kasatune
          </span>
        </div>
        <span className="text-xs font-mono text-[#847A70] tabular-nums">
          {currentYear}
        </span>
      </header>

      {/* Main Full-Bleed Asymmetric Grid */}
      <main className="flex-1 w-full max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-14 py-6 lg:py-8 grid grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-12">
        {/* Left Editorial Stage Showcase (Desktop / Tablet) */}
        <section
          aria-label="Ringkasan pengalaman Kasatune"
          className="lg:col-span-7 flex flex-col justify-center space-y-6 lg:space-y-8"
        >
          <div className="space-y-3 max-w-xl">
            <h1 className="text-3xl sm:text-4xl lg:text-[46px] font-bold tracking-tight leading-[1.1] text-[#F5EBDD]">
              Dengarkan musik global dengan lirik tersinkron dan antrian cepat.
            </h1>
            <p className="text-sm sm:text-base text-[#A69B8F] leading-relaxed max-w-lg">
              Simpan artis favoritmu, pantau durasi dengar setiap bulan, dan pindah lagu seketika dari cache lokal.
            </p>
          </div>

          {/* Portrait Preview Strip Matching Kasatune Home Cards */}
          <div className="hidden sm:grid grid-cols-3 gap-3.5 max-w-[560px]">
            {PREVIEW_CARDS.map((card) => (
              <div
                key={card.rank}
                className="group kasatune-card relative aspect-[4/5] rounded-2xl overflow-hidden bg-[#111114] border border-white/[0.09]"
              >
                <img
                  src={card.img}
                  alt={card.label}
                  width={180}
                  height={225}
                  className="w-full h-full object-cover kasatune-photo opacity-85"
                  onError={(e) => {
                    (e.currentTarget as HTMLElement).style.display = 'none';
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#060607] via-[#060607]/30 to-black/25" />
                <span className="absolute top-2.5 left-3 text-2xl font-bold text-[#F5EBDD]/90 tracking-tight leading-none">
                  {card.rank}
                </span>
                <div className="absolute inset-x-3 bottom-3 space-y-0.5">
                  <p className="text-xs font-semibold text-[#F5EBDD] truncate">
                    {card.label}
                  </p>
                  <p className="text-[11px] text-[#A69B8F] truncate">
                    {card.artist}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Static Visual Waveform Cue */}
          <div className="hidden lg:flex items-center gap-3 px-4 py-2.5 rounded-full bg-[#111114]/90 border border-white/[0.08] w-fit">
            <span className="w-7 h-7 rounded-full bg-[#CE7F20] text-[#060607] flex items-center justify-center flex-shrink-0">
              <Play className="w-3.5 h-3.5 fill-current translate-x-0.5" aria-hidden="true" />
            </span>
            <div className="flex items-center gap-[3px] h-5" aria-hidden="true">
              {[38, 68, 52, 86, 62, 92, 48, 76, 60, 84, 42, 66, 54, 72, 40, 58].map((h, i) => (
                <span
                  key={i}
                  className={`w-[2.5px] rounded-full ${i < 9 ? 'bg-[#CE7F20]' : 'bg-white/25'}`}
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
            <span className="text-[11px] font-mono text-[#A69B8F] pl-1">
              Lirik &amp; Waveform Dock
            </span>
          </div>
        </section>

        {/* Right Focused Glass Auth Panel */}
        <section
          aria-label="Autentikasi akun"
          className="lg:col-span-5 flex justify-center lg:justify-end w-full"
        >
          <div className="w-full max-w-[420px] kasatune-glass-panel rounded-2xl p-6 sm:p-8">
            {/* Underline Tabs: Masuk | Daftar */}
            <div role="tablist" aria-label="Mode autentikasi" className="flex items-center gap-6 border-b border-white/[0.09] mb-6">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`pb-3 text-sm font-semibold border-b-2 -mb-px transition-colors min-h-[44px] ${
                  mode === 'login'
                    ? 'border-[#CE7F20] text-[#F5EBDD]'
                    : 'border-transparent text-[#847A70] hover:text-[#F5EBDD]'
                }`}
              >
                Masuk
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`pb-3 text-sm font-semibold border-b-2 -mb-px transition-colors min-h-[44px] ${
                  mode === 'register'
                    ? 'border-[#CE7F20] text-[#F5EBDD]'
                    : 'border-transparent text-[#847A70] hover:text-[#F5EBDD]'
                }`}
              >
                Daftar
              </button>
            </div>

            {/* Form Title */}
            <div className="mb-5 space-y-1">
              <h2 className="text-xl font-bold text-[#F5EBDD] tracking-tight">
                {mode === 'login' ? 'Masuk ke akunmu' : 'Buat akun baru'}
              </h2>
              <p className="text-xs text-[#A69B8F]">
                {mode === 'login'
                  ? 'Akses artis tersimpan, favorit, dan riwayat dengar pribadimu.'
                  : 'Simpan koleksi lagu dan artis secara terpisah per akun.'}
              </p>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div className="space-y-1.5">
                  <label htmlFor="auth-name" className="block text-xs font-medium text-[#A69B8F]">
                    Nama <span className="text-[#847A70]">(Opsional)</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#847A70] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                    <input
                      id="auth-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Nama panggilan"
                      autoComplete="name"
                      className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#0D0D0F]/90 border border-white/[0.1] focus:border-[#CE7F20] text-sm text-[#F5EBDD] placeholder-[#6E665D] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="auth-email" className="block text-xs font-medium text-[#A69B8F]">
                  Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#847A70] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="email@domain.com"
                    autoComplete="email"
                    className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#0D0D0F]/90 border border-white/[0.1] focus:border-[#CE7F20] text-sm text-[#F5EBDD] placeholder-[#6E665D] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="auth-password" className="block text-xs font-medium text-[#A69B8F]">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#847A70] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'register' ? 6 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'Minimal 6 karakter' : 'Masukkan password'}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    className="w-full h-11 pl-10 pr-11 rounded-xl bg-[#0D0D0F]/90 border border-white/[0.1] focus:border-[#CE7F20] text-sm text-[#F5EBDD] placeholder-[#6E665D] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-[#847A70] hover:text-[#F5EBDD]"
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div role="alert" className="px-3.5 py-2.5 rounded-xl bg-[#53341A]/55 border border-[#CE7F20]/55 text-xs text-[#F5EBDD] leading-relaxed">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || isGoogleLoading}
                className="w-full h-11 rounded-xl bg-[#CE7F20] hover:bg-[#E08E2B] text-[#060607] text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{mode === 'login' ? 'Masuk ke Kasatune' : 'Buat Akun Baru'}</span>
              </button>
            </form>

            {/* Divider */}
            <div className="flex items-center gap-3 my-5">
              <div className="flex-1 h-px bg-white/[0.09]" />
              <span className="text-[11px] text-[#847A70]">atau</span>
              <div className="flex-1 h-px bg-white/[0.09]" />
            </div>

            {/* Google OAuth */}
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={isSubmitting || isGoogleLoading}
              className="w-full h-11 px-4 rounded-xl bg-[#0D0D0F]/90 hover:bg-[#17171B] border border-white/[0.12] text-sm font-medium text-[#F5EBDD] flex items-center justify-center gap-2.5 disabled:opacity-60 transition-colors"
            >
              {isGoogleLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#CE7F20]" aria-hidden="true" />
              ) : (
                <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.7 2.87c2.16-1.99 3.72-4.93 3.72-8.69z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.7-2.87c-1.02.68-2.32 1.09-3.58 1.09-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                </svg>
              )}
              <span>Lanjutkan dengan Google</span>
            </button>

            <p className="text-center text-xs text-[#A69B8F] mt-5">
              {mode === 'login' ? (
                <>
                  Belum punya akun?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="text-[#CE7F20] hover:text-[#E08E2B] font-semibold"
                  >
                    Daftar
                  </button>
                </>
              ) : (
                <>
                  Sudah punya akun?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="text-[#CE7F20] hover:text-[#E08E2B] font-semibold"
                  >
                    Masuk
                  </button>
                </>
              )}
            </p>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="w-full px-5 sm:px-10 lg:px-14 py-4 flex items-center justify-between text-[11px] text-[#847A70] border-t border-white/[0.05]">
        <span>Kasatune Streaming</span>
        <span>Data akun tersimpan terpisah per pengguna</span>
      </footer>
    </div>
  );
};
