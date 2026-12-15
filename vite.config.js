import { defineConfig } from 'vite';

// base relative : le build fonctionne sous https://<user>.github.io/<repo>/
export default defineConfig({
  base: './',
  build: { outDir: 'dist', chunkSizeWarningLimit: 2000 },
});
