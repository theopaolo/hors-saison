import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// Their licences ask to travel with every copy of the game
const LICENCES = { 'cabin-OFL.txt': 'src/fonts/cabin-OFL.txt', 'reenie-beanie-OFL.txt': 'src/fonts/reenie-beanie-OFL.txt', 'three-MIT.txt': 'node_modules/three/LICENSE' };
const licences = {
  name: 'licences',
  generateBundle() {
    for (const [name, path] of Object.entries(LICENCES)) this.emitFile({ type: 'asset', fileName: `licences/${name}`, source: readFileSync(new URL(path, import.meta.url)) });
  },
};

export default defineConfig({
  base: './', // it runs from any folder of any static host
  plugins: [licences],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
  // main.js awaits the art at top level. The game is one chunk: nothing of it can be shown without three.
  build: { target: 'es2022', chunkSizeWarningLimit: 1700 },
});
