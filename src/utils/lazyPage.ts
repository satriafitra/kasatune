import React from 'react';

const RELOADED_KEY = 'kasatune_chunk_reload';

/**
 * Loads a page only when it is opened. After a new deploy the old file is gone:
 * reload once to pick up the new version.
 */
export function lazyPage<P extends object>(load: () => Promise<React.ComponentType<P>>) {
  return React.lazy(async () => {
    try {
      const Page = await load();
      sessionStorage.removeItem(RELOADED_KEY);
      return { default: Page };
    } catch (err) {
      if (navigator.onLine && !sessionStorage.getItem(RELOADED_KEY)) {
        sessionStorage.setItem(RELOADED_KEY, '1');
        window.location.reload();
        return new Promise<never>(() => {});
      }
      throw err;
    }
  });
}
