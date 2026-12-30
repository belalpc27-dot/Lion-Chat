import tailwindcss from '@tailwindcss/vite';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

export default defineConfig(() => {
  return {
    esbuild: {
      jsx: 'automatic',
    },
    plugins: [
      tailwindcss(),
      {
        name: 'copy-pwa-and-assetlinks',
        closeBundle() {
          const publicDir = path.resolve(__dirname, 'public');
          const outDir = path.resolve(__dirname, 'dist');
          const files = [
            '.well-known/assetlinks.json',
            'manifest.json',
            'sw.js',
            'favicon.ico',
            'icon.svg',
            'apple-touch-icon.png',
            'pwa-192x192.png',
            'pwa-512x512.png',
            'pwa-maskable-512x512.png',
          ];
          for (const rel of files) {
            const src = path.join(publicDir, rel);
            const dest = path.join(outDir, rel);
            if (fs.existsSync(src)) {
              fs.mkdirSync(path.dirname(dest), { recursive: true });
              fs.copyFileSync(src, dest);
            }
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
        'lucide-react': path.resolve(__dirname, 'src/components/lucideIcons.tsx'),
      },
    },
    build: {
      target: 'es2020',
      cssTarget: 'chrome80',
      sourcemap: false,
      copyPublicDir: false,
      chunkSizeWarningLimit: 2000,
      rollupOptions: {
        external: [/^three(\/|$)/],
        onwarn(warning, warn) {
          if (warning.code === 'MODULE_LEVEL_DIRECTIVE' && warning.message.includes('"use client"')) {
            return;
          }
          warn(warning);
        },
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom'],
            'vendor-motion': ['motion'],
            'vendor-svga': ['svgaplayerweb', 'jszip'],
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
