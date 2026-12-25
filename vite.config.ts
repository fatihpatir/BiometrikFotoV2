import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, '.', '');
  const basePath =
    env.VITE_BASE_PATH || (command === 'build' ? '/BiometrikFotoV2/' : '/');

  return {
    base: basePath,
    build: {
      outDir: 'docs',
      emptyOutDir: true,
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        includeAssets: [
          'icons/icon.svg',
          'icons/apple-touch-icon.png',
          'icons/pwa-192x192.png',
          'icons/pwa-512x512.png',
        ],
        manifest: {
          name: 'BiometrikFoto — Biyometrik Fotoğraf Stüdyosu',
          short_name: 'BiometrikFoto',
          description:
            'Fotoğrafını çek, biyometrik fotoğrafın hazır olsun! Ücretsiz, akıllı ve çevrimdışı biyometrik fotoğraf stüdyosu.',
          theme_color: '#0f294a',
          background_color: '#f8fafc',
          display: 'standalone',
          orientation: 'portrait',
          lang: 'tr',
          start_url: basePath,
          scope: basePath,
          icons: [
            {
              src: 'icons/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
            },
            {
              src: 'icons/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
            },
            {
              src: 'icons/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: 'icons/icon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: ({ url }) =>
                url.hostname === 'cdn.jsdelivr.net' ||
                url.hostname === 'storage.googleapis.com' ||
                url.pathname.includes('/wasm/') ||
                url.pathname.includes('/models/'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'biometrikfoto-ai-assets-v1',
                expiration: {
                  maxEntries: 20,
                  maxAgeSeconds: 60 * 60 * 24 * 90, // 90 gün
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test/setup.ts'],
    },
  };
});
