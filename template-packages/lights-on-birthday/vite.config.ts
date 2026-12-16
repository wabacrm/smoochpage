import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Static, self-contained build: relative asset URLs so the package can be served from any
// isolated static origin path. No source maps, no external requests.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: 'dist', sourcemap: false, assetsInlineLimit: 0, emptyOutDir: true },
});
