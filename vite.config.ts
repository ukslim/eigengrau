import { defineConfig, type Plugin } from 'vite';

/** Counts visits to the published site. Left out of the dev server. */
const goatcounter: Plugin = {
  name: 'goatcounter',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'script', attrs: { 'data-goatcounter': 'https://ukslim.goatcounter.com/count', async: true, src: '//gc.zgo.at/count.js' }, injectTo: 'head' }],
};

export default defineConfig({
  base: './', // works from any sub-path
  plugins: [goatcounter],
  assetsInclude: ['**/*.wasm'],
  build: { target: 'es2022', chunkSizeWarningLimit: 2000, rollupOptions: { input: ['index.html', 'making-of.html'] } },
  worker: { format: 'es' },
});
