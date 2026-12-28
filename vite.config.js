import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // it runs from any folder of any static host
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  // main.js awaits the art at top level. One chunk: nothing can be shown without three.
  build: { target: 'es2022', chunkSizeWarningLimit: 1700 },
});
