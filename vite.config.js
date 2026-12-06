import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  plugins: [react()],
  assetsInclude: ['**/*.glb'],
  // three.js only ships in the lazy Depth chunk, which is allowed to be big.
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        // The 3D games share one three.js chunk; the Ledger game and the pages never load it.
        manualChunks(id) {
          // Vite's lazy-import helper must not ride along in the three.js chunk.
          if (id.includes('vite/preload-helper') || id.includes('commonjsHelpers')) return 'react';
          if (/node_modules\/(react|react-dom|scheduler|react-router|cookie|set-cookie-parser)\//.test(id)) return 'react';
          if (/node_modules\/(three|@react-three|three-stdlib|troika-[^/]+|meshline|its-fine|zustand|suspend-react|react-use-measure|@monogrid|camera-controls|maath|stats-gl|stats\.js|detect-gpu|hls\.js|@use-gesture|tunnel-rat|meshoptimizer|draco3d)\//.test(id)) return 'three';
          return undefined;
        },
      },
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
