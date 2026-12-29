import { defineConfig } from 'vite';

export default defineConfig({
  base: '/Rally2X/',
  build: {
    outDir: 'dist',
    sourcemap: false,
    target: 'es2022',
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
});
