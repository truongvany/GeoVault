import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
  },
  build: {
    chunkSizeWarningLimit: 900,
    rolldownOptions: {
      output: {
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            {
              name: 'react-vendor',
              test: /node_modules[\\/](react|react-dom|scheduler|zustand|use-sync-external-store)[\\/]/,
              priority: 40,
            },
            {
              name: 'motion',
              test: /node_modules[\\/](motion|motion-dom|motion-utils|framer-motion)[\\/]/,
              priority: 30,
            },
            {
              name: 'three',
              test: /node_modules[\\/](three|three-stdlib)[\\/]/,
              priority: 20,
            },
            {
              name: 'r3f',
              test: /node_modules[\\/](@react-three[\\/]|postprocessing|n8ao|troika-|maath|meshoptimizer|suspend-react|its-fine|camera-controls|react-reconciler|tunnel-rat|stats-gl|detect-gpu|hls\.js|three-mesh-bvh)/,
              priority: 10,
            },
          ],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
