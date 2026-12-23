import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import streamHandler from './api/stream.ts';
import authHandler from './api/auth.ts';
import musicHandler from './api/music.ts';
import crypto from 'node:crypto';
import fs from 'node:fs';

// Content hash of the catalogue: the browser caches it for good and asks again only when it changes
const libraryVersion = crypto
  .createHash('sha1')
  .update(fs.readFileSync('src/data/music_library.json'))
  .update(fs.readFileSync('src/data/friend_tracks.json'))
  .update(fs.readFileSync('api/music.ts'))
  .digest('hex')
  .slice(0, 10);

function preloadLibraryPlugin(): Plugin {
  return {
    name: 'kasatune-preload-library',
    transformIndexHtml: () => [
      {
        tag: 'link',
        attrs: { rel: 'preload', as: 'fetch', crossorigin: 'anonymous', href: `/api/music?action=library&v=${libraryVersion}` },
        injectTo: 'head',
      },
    ],
  };
}

function localApiPlugin(): Plugin {
  return {
    name: 'vite-plugin-local-api',
    configureServer(server) {
      const routes: Array<[string, (req: any, res: any) => unknown]> = [
        ['/api/stream', streamHandler],
        ['/api/auth', authHandler],
        ['/api/music', musicHandler],
      ];
      server.middlewares.use(async (req, res, next) => {
        const route = routes.find(([prefix]) => req.url?.startsWith(prefix));
        if (!route) return next();
        try {
          await route[1](req, res);
        } catch (e: any) {
          console.error(`Vite dev ${route[0]} error:`, e.message);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: e.message }));
          }
        }
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  define: { __LIBRARY_VERSION__: JSON.stringify(libraryVersion) },
  plugins: [react(), localApiPlugin(), preloadLibraryPlugin()],
  build: {
    cssTarget: 'chrome115',
  },
  server: {
    port: Number(process.env.PORT) || 5173,
    host: true,
    proxy: {
      '/api/deezer': {
        target: 'https://api.deezer.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/deezer/, ''),
      },
    },
  },
});

