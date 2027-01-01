import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const isAndroid = process.env.VITE_APP_TARGET === 'android';

export default defineConfig({
  base: isAndroid ? './' : '/ds-lab-408/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      disable: isAndroid,
      registerType: 'autoUpdate',
      includeAssets: [
        'icons/icon.svg',
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/icon-maskable-512.png',
      ],
      manifest: {
        id: '/ds-lab-408/',
        name: 'DS-Lab 408 · C 语言数据结构交互式可视化实验室',
        short_name: 'DS-Lab 408',
        description:
          '面向中国计算机考研 408 的 C 语言数据结构与算法离线可视化实验室，覆盖单链表、二叉树、AVL、栈与表达式、KMP、图论、经典排序、B 树与哈希表。',
        lang: 'zh-CN',
        start_url: '/ds-lab-408/',
        scope: '/ds-lab-408/',
        display: 'standalone',
        orientation: 'any',
        theme_color: '#0B0E14',
        background_color: '#0B0E14',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'icons/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        navigateFallback: '/ds-lab-408/index.html',
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/tests/**/*.test.ts'],
  },
});
