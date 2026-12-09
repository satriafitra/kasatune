/**
 * AuthScreen Component
 * Editorial Dark Minimalist Login & Register screen aligned with Kasatune Home canvas:
 * - Unified deep obsidian canvas (#050507) + warm #FF5E2B radial ambient glows + subtle 4% SVG film grain
 * - Asymmetric borderless 2-column split:
 *   - Left: Editorial gradient headline + live smooth infinite album/artist showcase marquee (static valid local covers)
 *   - Right: Refined glassmorphism card (blur 24px, inner top highlight, animated segmented tab pill, generous inputs)
 */

import React, { useState, useEffect } from 'react';
import { DEMO, DEMO_USER } from '../demo/demoMode';
import { DEMO_ALBUMS } from '../demo/demoData';
import { motion } from 'framer-motion';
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
  /** Which tab opens first (/login or /signup). */
  initialMode?: 'login' | 'signup';
  /** Showcase mode: submitting signs in to the demo account, nothing is sent. */
  demo?: boolean;
}

interface ShowcaseAlbumCard {
  id: string;
  title: string;
  artist: string;
  coverUrl: string;
}

// Valid local showcase assets so album/artist cards always render immediately pre-login on all environments
const REAL_SHOWCASE_ALBUMS: ShowcaseAlbumCard[] = [
  {
    id: 'in-rainbows',
    title: 'In Rainbows',
    artist: 'Radiohead',
    coverUrl: '/covers/in_rainbows.jpg',
  },
  {
    id: 'aespa-hits',
    title: 'Armageddon & Hits',
    artist: 'aespa',
    coverUrl: '/covers/aespa.jpg',
  },
  {
    id: 'amnesiac',
    title: 'Amnesiac',
    artist: 'Radiohead',
    coverUrl: '/covers/amnesiac.jpg',
  },
  {
    id: 'whole-lotta-red',
    title: 'Whole Lotta Red',
    artist: 'Playboi Carti',
    coverUrl: '/covers/playboicarti.jpg',
  },
  {
    id: 'bruno-mars',
    title: '24K Magic',
    artist: 'Bruno Mars',
    coverUrl: '/covers/brunomars.jpg',
  },
];

const AUTH_SHOWCASE_ALBUMS: ShowcaseAlbumCard[] = DEMO
  ? DEMO_ALBUMS.slice(0, 8).map((a) => ({ id: a.id, title: a.title, artist: a.artist, coverUrl: a.coverUrl }))
  : REAL_SHOWCASE_ALBUMS;

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onAuthenticated,
  initialError = null,
  initialMode = 'login',
  demo = false,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode === 'signup' ? 'register' : 'login');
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
          setErrorMsg('Google sign-in was cancelled.');
        } else {
          setErrorMsg(`Google sign-in failed (${authErr}). Please try again.`);
        }
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    } catch {}
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (demo) {
      onAuthenticated(DEMO_USER);
      return;
    }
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
    if (demo) {
      onAuthenticated(DEMO_USER);
      return;
    }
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
      setErrorMsg('Couldn’t open the Google sign-in page.');
    }
  };

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setErrorMsg(null);
  };

  const marqueeItems = [...AUTH_SHOWCASE_ALBUMS, ...AUTH_SHOWCASE_ALBUMS];

  return (
    <div className="relative h-[100dvh] w-full bg-[#050507] text-[#FAFAFA] flex flex-col justify-between overflow-y-auto overflow-x-hidden select-none custom-scrollbar">
      {/* Ambient Radial Orange Lighting behind Auth Card & Left Showcase */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden="true">
        <div
          className="absolute -top-24 right-[-6%] w-[540px] h-[540px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(255, 94, 43, 0.24) 0%, rgba(196, 62, 24, 0.10) 42%, transparent 72%)',
          }}
        />
        <div
          className="absolute bottom-[-14%] left-[-10%] w-[580px] h-[480px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(255, 122, 48, 0.17) 0%, rgba(140, 42, 22, 0.08) 46%, transparent 74%)',
          }}
        />
        {/* Subtle 4% SVG Film Grain Overlay over glows */}
        <div className="absolute inset-0 kasatune-grain !opacity-[0.04]" />
      </div>

      {/* Minimal Top Bar */}
      <motion.header
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], delay: 0.04 }}
        className="relative z-10 w-full max-w-[1280px] mx-auto px-4 sm:px-10 lg:px-14 pt-4 sm:pt-6 pb-1 sm:pb-2 flex items-center justify-between flex-shrink-0"
      >
        <div className="flex items-center gap-2.5">
          <KasatuneLogoIcon size={24} />
          <span className="text-sm font-bold tracking-tight text-[#FAFAFA]">
            Kasatune
          </span>
        </div>
        <span className="text-xs font-mono text-[#8E8E93] tabular-nums">
          {currentYear}
        </span>
      </motion.header>

      {/* Main Borderless Asymmetric Split Canvas (Mobile: Headline -> Centered Login Card -> Photo Slider) */}
      <main className="relative z-10 flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-10 lg:px-14 py-4 sm:py-6 lg:py-8 grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[auto_auto] lg:content-center items-center gap-6 sm:gap-8 lg:gap-x-12 lg:gap-y-8">
        {/* Editorial Headline (Mobile Order 1 | Desktop Top-Left) */}
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1], delay: 0.08 }}
          className="order-1 lg:order-none lg:col-start-1 lg:col-span-7 lg:row-start-1 lg:self-end space-y-2.5 sm:space-y-4 min-w-0"
        >
          <h1 className="text-[26px] sm:text-5xl lg:text-[52px] font-bold tracking-tight leading-[1.12] sm:leading-[1.1] text-[#FAFAFA] max-w-2xl">
            Listen to{' '}
            <span className="kasatune-hero-accent">
              music worldwide
            </span>{' '}
            with synced lyrics and a fast queue.
          </h1>
          <p className="text-xs sm:text-base text-white/60 leading-relaxed max-w-md">
            Save your favorite artists, track your monthly listening, and skip songs instantly with no gaps.
          </p>
        </motion.section>

        {/* Refined Glassmorphism Auth Card (Mobile Order 2 Centered Above Slider | Desktop Right Column) */}
        <motion.section
          aria-label="Account sign-in"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.58, ease: [0.22, 1, 0.36, 1], delay: 0.14 }}
          className="order-2 lg:order-none lg:col-start-8 lg:col-span-5 lg:row-start-1 lg:row-span-2 flex justify-center lg:justify-end w-full"
        >
          <div className="w-full max-w-[400px] sm:max-w-[410px] kasatune-auth-glass rounded-2xl sm:rounded-3xl p-5 sm:p-8 mx-auto lg:mx-0">
            {/* Animated Segmented Pill Tab Switcher */}
            <div
              role="tablist"
              aria-label="Sign-in mode"
              className="grid grid-cols-2 p-1 rounded-xl bg-white/[0.04] border border-white/[0.07] mb-4 sm:mb-6"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`relative py-2 sm:py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors min-h-[38px] sm:min-h-[42px] z-10 ${
                  mode === 'login' ? 'text-[#FAFAFA]' : 'text-[#8E8E93] hover:text-[#FAFAFA]'
                }`}
              >
                {mode === 'login' && (
                  <motion.span
                    layoutId="auth-tab-pill"
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-white/[0.11] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] -z-10"
                  />
                )}
                Log in
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`relative py-2 sm:py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors min-h-[38px] sm:min-h-[42px] z-10 ${
                  mode === 'register' ? 'text-[#FAFAFA]' : 'text-[#8E8E93] hover:text-[#FAFAFA]'
                }`}
              >
                {mode === 'register' && (
                  <motion.span
                    layoutId="auth-tab-pill"
                    transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-white/[0.11] border border-white/[0.08] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] -z-10"
                  />
                )}
                Sign up
              </button>
            </div>

            <div className="mb-4 sm:mb-5 space-y-0.5 sm:space-y-1">
              <h2 className="text-base sm:text-lg font-bold text-[#FAFAFA] tracking-tight">
                {mode === 'login' ? 'Log in to your account' : 'Create a new account'}
              </h2>
              <p className="text-[11px] sm:text-xs text-white/55">
                {mode === 'login'
                  ? 'Get to your artists, liked songs, and queue.'
                  : 'Keep your preferences and library in your own account.'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
              {mode === 'register' && (
                <div className="space-y-1 sm:space-y-1.5">
                  <label htmlFor="auth-name" className="block text-[11px] sm:text-xs font-medium text-white/70">
                    Name (optional)
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="What should we call you?"
                    autoComplete="name"
                    className="w-full h-10 sm:h-11 px-3.5 sm:px-4 rounded-xl bg-white/[0.03] border border-white/[0.08] focus:border-[#FF5E2B] focus:ring-2 focus:ring-[#FF5E2B]/30 text-[13px] sm:text-sm text-[#FAFAFA] placeholder-[#8E8E93]/60 focus:outline-none transition-all"
                  />
                </div>
              )}

              <div className="space-y-1 sm:space-y-1.5">
                <label htmlFor="auth-email" className="block text-[11px] sm:text-xs font-medium text-white/70">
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
                  className="w-full h-10 sm:h-11 px-3.5 sm:px-4 rounded-xl bg-white/[0.03] border border-white/[0.08] focus:border-[#FF5E2B] focus:ring-2 focus:ring-[#FF5E2B]/30 text-[13px] sm:text-sm text-[#FAFAFA] placeholder-[#8E8E93]/60 focus:outline-none transition-all"
                />
              </div>

              <div className="space-y-1 sm:space-y-1.5">
                <label htmlFor="auth-password" className="block text-[11px] sm:text-xs font-medium text-white/70">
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
                    placeholder={mode === 'register' ? 'At least 6 characters' : 'Enter your password'}
                    autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    className="w-full h-10 sm:h-11 pl-3.5 sm:pl-4 pr-11 rounded-xl bg-white/[0.03] border border-white/[0.08] focus:border-[#FF5E2B] focus:ring-2 focus:ring-[#FF5E2B]/30 text-[13px] sm:text-sm text-[#FAFAFA] placeholder-[#8E8E93]/60 focus:outline-none transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center text-[#8E8E93] hover:text-[#FAFAFA] transition-colors"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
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
                <div role="alert" className="px-3.5 py-2.5 rounded-xl bg-[#FF5E2B]/15 border border-[#FF5E2B]/40 text-xs text-[#FAFAFA] leading-relaxed">
                  {errorMsg}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || isGoogleLoading}
                className="w-full h-10 sm:h-11 px-4 rounded-xl bg-gradient-to-r from-[#FF5E2B] to-[#FF7A4F] hover:shadow-[0_0_25px_rgba(255,94,43,0.35)] active:scale-[0.98] text-[#050507] text-[13px] sm:text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-all"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{mode === 'login' ? 'Log in' : 'Sign up'}</span>
              </button>
            </form>

            <div className="flex items-center gap-3 my-3.5 sm:my-5">
              <div className="flex-1 h-px bg-white/[0.08]" />
              <span className="text-[11px] text-[#8E8E93]">or</span>
              <div className="flex-1 h-px bg-white/[0.08]" />
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={isSubmitting || isGoogleLoading}
              className="w-full h-10 sm:h-11 px-4 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] active:scale-[0.98] text-[13px] sm:text-sm font-medium text-[#FAFAFA] flex items-center justify-center gap-2.5 disabled:opacity-60 transition-all"
            >
              {isGoogleLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#FF5E2B]" aria-hidden="true" />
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
              <span>Continue with Google</span>
            </button>

            <p className="text-center text-[11px] sm:text-xs text-white/55 mt-4 sm:mt-5">
              {mode === 'login' ? (
                <>
                  Don’t have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="text-[#FF5E2B] hover:text-[#FF7A4F] font-semibold transition-colors"
                  >
                    Sign up
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="text-[#FF5E2B] hover:text-[#FF7A4F] font-semibold transition-colors"
                  >
                    Log in
                  </button>
                </>
              )}
            </p>
          </div>
        </motion.section>

        {/* Horizontal Smooth Infinite Marquee Showcase (Mobile Order 3 Below Login Card | Desktop Bottom-Left) */}
        <motion.section
          aria-label="Featured albums and artists"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
          className="order-3 lg:order-none lg:col-start-1 lg:col-span-7 lg:row-start-2 lg:self-start space-y-2.5 sm:space-y-3 min-w-0 w-full"
        >
          <div className="flex items-center gap-2.5 text-[11px] font-medium text-white/55 tracking-wide">
            <span className="inline-flex items-end gap-[2px] h-3" aria-hidden="true">
              <span className="w-[2px] h-2 bg-[#FF5E2B] rounded-full kasatune-eq-bar" />
              <span
                className="w-[2px] h-3 bg-[#FF7A4F] rounded-full kasatune-eq-bar"
                style={{ animationDelay: '0.2s' }}
              />
              <span
                className="w-[2px] h-1.5 bg-[#FF5E2B] rounded-full kasatune-eq-bar"
                style={{ animationDelay: '0.45s' }}
              />
              <span
                className="w-[2px] h-2.5 bg-[#FF7A4F] rounded-full kasatune-eq-bar"
                style={{ animationDelay: '0.1s' }}
              />
            </span>
            <span>Curated albums &amp; artists from around the world</span>
          </div>

          <div className="kasatune-marquee-mask overflow-hidden py-1 -mx-1 px-1">
            <div className="kasatune-marquee-track gap-3 sm:gap-4">
              {marqueeItems.map((album, index) => (
                <div
                  key={`${album.id}-${index}`}
                  className="group relative w-[112px] sm:w-[164px] aspect-square rounded-xl sm:rounded-2xl overflow-hidden flex-shrink-0 bg-[#101015] border border-white/[0.08] shadow-[0_14px_32px_rgba(0,0,0,0.6)] sm:shadow-[0_18px_40px_rgba(0,0,0,0.62)]"
                >
                  <img
                    src={album.coverUrl}
                    alt={`${album.title} - ${album.artist}`}
                    width={164}
                    height={164}
                    className="w-full h-full object-cover kasatune-photo"
                  />
                  {/* Thin Editorial Hover Caption */}
                  <div
                    className="kasatune-on-photo absolute inset-0 bg-gradient-to-t from-[#050507]/90 via-[#050507]/25 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-2.5 sm:p-3 text-left"
                  >
                    <p className="text-[11px] sm:text-xs font-semibold text-white truncate leading-tight">
                      {album.title}
                    </p>
                    <p className="text-[10px] sm:text-[11px] text-white/70 truncate mt-0.5">
                      {album.artist}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.section>
      </main>

      <footer className="relative z-10 w-full max-w-[1280px] mx-auto px-4 sm:px-10 lg:px-14 py-3 sm:py-5 text-[11px] text-white/45 flex-shrink-0">
        Kasatune
      </footer>
    </div>
  );
};
