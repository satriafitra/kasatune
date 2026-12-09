/**
 * Demo / showcase mode.
 *
 * Turned on by `?demo=true` (or `?demo`), or by visiting `/showcase` or `/ui8-kit`.
 * It stays on for the browser tab (sessionStorage) until `?demo=false`.
 *
 * In demo mode the app never talks to the account vault, music APIs or the
 * stream resolver: every screen is filled from `demoData.ts` (fictional,
 * royalty-free content), so anyone (UI8 curators, html.to.design, screenshots)
 * can open any page without logging in.
 */

import type { AuthUser } from '../utils/authStore';

const DEMO_FLAG = 'kasatune_demo_v1';

function detectDemoMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const url = new URL(window.location.href);
    const q = url.searchParams.get('demo');
    if (q === 'false' || q === '0') {
      sessionStorage.removeItem(DEMO_FLAG);
      return false;
    }
    if (q !== null || /^\/(showcase|ui8-kit)(\/|$)/.test(url.pathname)) {
      sessionStorage.setItem(DEMO_FLAG, '1');
      return true;
    }
    return sessionStorage.getItem(DEMO_FLAG) === '1';
  } catch {
    return false;
  }
}

/** Fixed for the lifetime of the page (switching needs a reload). */
export const DEMO = detectDemoMode();

export const DEMO_USER: AuthUser = {
  id: 'demo-user',
  name: 'Alex Morgan',
  email: 'demo@kasatune.app',
  avatarUrl: 'https://images.unsplash.com/photo-1527980965255-d3b416303d12?w=200&h=200&fit=crop&q=80',
  provider: 'email',
  createdAt: 1767225600000,
};

/** Optional theme override for captures: `?theme=light` / `?theme=dark`. */
export function demoThemeOverride(): 'light' | 'dark' | null {
  if (!DEMO) return null;
  const t = new URLSearchParams(window.location.search).get('theme');
  return t === 'light' || t === 'dark' ? t : null;
}

// ---------------------------------------------------------------------------
// Silent audio: demo songs "play" (progress, lyrics sync, EQ bars) without
// streaming any real or copyrighted audio.
// ---------------------------------------------------------------------------
let silentUrl: string | null = null;

export function getSilentAudioUrl(): string {
  if (silentUrl) return silentUrl;
  const sampleRate = 4000;
  const seconds = 6 * 60;
  const dataLen = sampleRate * seconds; // 8-bit mono
  const buf = new ArrayBuffer(44 + dataLen);
  const v = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF');
  v.setUint32(4, 36 + dataLen, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate, true);
  v.setUint16(32, 1, true);
  v.setUint16(34, 8, true);
  str(36, 'data');
  v.setUint32(40, dataLen, true);
  new Uint8Array(buf, 44).fill(128); // 8-bit silence
  silentUrl = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  return silentUrl;
}
