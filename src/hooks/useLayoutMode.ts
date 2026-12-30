/** Which player shape fits the window: phone (lip), tablet (spine) or desktop (deck). */
import { useSyncExternalStore } from 'react';

export type LayoutMode = 'phone' | 'tablet' | 'desktop';
const TABLET = window.matchMedia('(min-width: 768px)');
const DESKTOP = window.matchMedia('(min-width: 1024px)');

const read = (): LayoutMode => (DESKTOP.matches ? 'desktop' : TABLET.matches ? 'tablet' : 'phone');
const subscribe = (listener: () => void) => {
  TABLET.addEventListener('change', listener);
  DESKTOP.addEventListener('change', listener);
  return () => {
    TABLET.removeEventListener('change', listener);
    DESKTOP.removeEventListener('change', listener);
  };
};
export const useLayoutMode = () => useSyncExternalStore(subscribe, read);
