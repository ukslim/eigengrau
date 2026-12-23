import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  assetsInclude: ['**/*.wasm'],
  build: { target: 'es2022', chunkSizeWarningLimit: 2000 },
  worker: { format: 'es' },
});
