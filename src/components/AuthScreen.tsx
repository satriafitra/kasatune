/**
 * AuthScreen Component
 * Editorial Dark Minimalist Login & Register screen:
 * - Unified deep obsidian canvas (#050507) with textured warm #FF6B35 ambient light + SVG film grain
 * - Pure typographic left showcase without artificial preview clutter
 * - Refined floating glass form card (.kasatune-glass) on right / centered cleanly on mobile
 */

import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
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
    <div className="relative min-h-[100dvh] w-full kasatune-unified-canvas text-[#FAFAFA] flex flex-col justify-between overflow-y-auto overflow-x-hidden select-none">
      {/* Subtle Film Grain Overlay */}
      <div className="fixed inset-0 kasatune-grain pointer-events-none z-0" aria-hidden="true" />

      {/* Minimal Top Bar */}
      <header className="relative z-10 w-full max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-14 pt-6 pb-2 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <KasatuneLogoIcon size={26} />
          <span className="text-sm font-bold tracking-tight text-[#FAFAFA]">
            Kasatune
          </span>
        </div>
        <span className="text-xs font-mono text-[#8E8E93] tabular-nums">
          {currentYear}
        </span>
      </header>

      {/* Main Full-Bleed Asymmetric Layout */}
      <main className="relative z-10 flex-1 w-full max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-14 py-8 grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-16">
        {/* Left Pure Typographic Editorial Showcase */}
        <section className="lg:col-span-6 space-y-5">
          <h1 className="text-3xl sm:text-5xl lg:text-[52px] font-bold tracking-tight leading-[1.08] text-[#FAFAFA]">
            Dengarkan musik global dengan lirik tersinkron dan antrian cepat.
          </h1>
          <p className="text-sm sm:text-base text-[#8E8E93] leading-relaxed max-w-md">
            Simpan artis favorit, pantau riwayat dengar bulanan, dan pindah lagu seketika tanpa jeda.
          </p>
        </section>

        {/* Right Refined Glass Auth Form */}
        <section
          aria-label="Autentikasi akun"
          className="lg:col-span-6 flex justify-center lg:justify-end w-full"
        >
          <div className="w-full max-w-[400px] kasatune-glass rounded-2xl p-6 sm:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
            <div role="tablist" aria-label="Mode autentikasi" className="flex items-center gap-6 border-b border-white/[0.06] mb-6">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`pb-3 text-sm font-semibold border-b-2 -mb-px transition-colors min-h-[44px] ${
                  mode === 'login'
                    ? 'border-[#FF6B35] text-[#FAFAFA]'
                    : 'border-transparent text-[#8E8E93] hover:text-[#FAFAFA]'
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
                    ? 'border-[#FF6B35] text-[#FAFAFA]'
                    : 'border-transparent text-[#8E8E93] hover:text-[#FAFAFA]'
                }`}
              >
                Daftar
              </button>
            </div>

            <div className="mb-5 space-y-1">
              <h2 className="text-lg font-bold text-[#FAFAFA] tracking-tight">
                {mode === 'login' ? 'Masuk ke akunmu' : 'Buat akun baru'}
              </h2>
              <p className="text-xs text-[#8E8E93]">
                {mode === 'login'
                  ? 'Akses koleksi artis, favorit, dan antrian kamu.'
                  : 'Simpan seluruh preferensi dan koleksimu secara terpisah.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div className="space-y-1.5">
                  <label htmlFor="auth-name" className="block text-xs font-medium text-[#8E8E93]">
                    Nama (Opsional)
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Nama panggilan"
                    autoComplete="name"
                    className="w-full h-11 px-3.5 rounded-xl bg-white/[0.04] border border-white/[0.08] focus:border-[#FF6B35] text-sm text-[#FAFAFA] placeholder-[#8E8E93]/60 focus:outline-none"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label htmlFor="auth-email" className="block text-xs font-medium text-[#8E8E93]">
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@domain.com"
                  autoComplete="email"
                  className="w-full h-11 px-3.5 rounded-xl bg-white/[0.04] border border-white/[0.08] focus:border-[#FF6B35] text-sm text-[#FAFAFA] placeholder-[#8E8E93]/60 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="auth-password" className="block text-xs font-medium text-[#8E8E93]">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'register' ? 6 : 1}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'register' ? 'Minimal 6 karakter' : 'Masukkan password'}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    className="w-full h-11 pl-3.5 pr-11 rounded-xl bg-white/[0.04] border border-white/[0.08] focus:border-[#FF6B35] text-sm text-[#FAFAFA] placeholder-[#8E8E93]/60 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-[#8E8E93] hover:text-[#FAFAFA]"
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
                <div role="alert" className="px-3.5 py-2.5 rounded-xl bg-[#FF6B35]/15 border border-[#FF6B35]/40 text-xs text-[#FAFAFA] leading-relaxed">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || isGoogleLoading}
                className="w-full h-11 rounded-xl bg-[#FF6B35] hover:bg-[#FF7A30] text-[#050507] text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{mode === 'login' ? 'Masuk' : 'Daftar'}</span>
              </button>
            </form>

            <div className="flex items-center gap-3 my-5">
              <div className="flex-1 h-px bg-white/[0.07]" />
              <span className="text-[11px] text-[#8E8E93]">atau</span>
              <div className="flex-1 h-px bg-white/[0.07]" />
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={isSubmitting || isGoogleLoading}
              className="w-full h-11 px-4 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-sm font-medium text-[#FAFAFA] flex items-center justify-center gap-2.5 disabled:opacity-60 transition-colors"
            >
              {isGoogleLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#FF6B35]" aria-hidden="true" />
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

            <p className="text-center text-xs text-[#8E8E93] mt-5">
              {mode === 'login' ? (
                <>
                  Belum punya akun?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="text-[#FF6B35] font-semibold"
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
                    className="text-[#FF6B35] font-semibold"
                  >
                    Masuk
                  </button>
                </>
              )}
            </p>
          </div>
        </section>
      </main>

      <footer className="relative z-10 w-full max-w-[1280px] mx-auto px-5 sm:px-10 lg:px-14 py-5 text-[11px] text-[#8E8E93]">
        Kasatune
      </footer>
    </div>
  );
};
