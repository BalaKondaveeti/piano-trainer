/// <reference types="vitest/config" />
import { defineConfig, type PluginOption } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// HTTPS=1 npm run dev:https  -> self-signed HTTPS so an iPhone/iPad on the same Wi-Fi can use the
// microphone (getUserMedia and Web MIDI need a secure context; plain http://192.168.x.x does not count).
const useHttps = process.env.HTTPS === '1';

export default defineConfig(async () => {
  const plugins: PluginOption[] = [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/*.png', 'samples/*.mp3'],
      manifest: {
        name: 'Piano Practice',
        short_name: 'Piano',
        description: 'Learn piano with falling notes, sheet music, wait mode and play-along scoring.',
        theme_color: '#0f1720',
        background_color: '#0f1720',
        display: 'standalone',
        orientation: 'any',
        start_url: './',
        scope: './',
        id: './',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,mp3,woff2}'],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        navigateFallback: 'index.html',
      },
    }),
  ];
  if (useHttps) {
    const { default: basicSsl } = await import('@vitejs/plugin-basic-ssl');
    plugins.push(basicSsl());
  }
  return {
    plugins,
    base: './',
    build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
    test: {
      globals: true,
      environment: 'node',
      include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    },
  };
});
