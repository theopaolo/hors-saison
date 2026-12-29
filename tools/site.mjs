// Gathers the tools and documents to read online into site/, laid out as in the project. Run: node tools/site.mjs
// The atelier is there to read only: its texts are the ones src/ had at that moment.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { open } from './atelier/source.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const site = `${root}site/`;
rmSync(site, { recursive: true, force: true });
for (const path of ['tools/ecoute', 'tools/atelier/atelier.js', 'tools/atelier/interieurs.js', 'tools/atelier/atelier.css', 'output', 'src/art', 'src/fonts', 'src/island/roads.json']) {
  cpSync(root + path, site + path, { recursive: true });
}
cpSync(`${root}tools/site.html`, `${site}index.html`);
const page = readFileSync(`${root}tools/atelier/index.html`, 'utf8');
writeFileSync(`${site}tools/atelier/index.html`, page.replace('<html', '<html data-lecture').replaceAll('"/', '"../../'));
writeFileSync(`${site}tools/atelier/state.json`, JSON.stringify({ ...open(root.slice(0, -1)).state(), check: [] }));
// The rooms need the code of the game, in one piece
await build({
  root, configFile: false, base: './', logLevel: 'warn',
  build: { target: 'es2022', outDir: `${site}tools/atelier`, emptyOutDir: false, copyPublicDir: false, modulePreload: false, chunkSizeWarningLimit: 1700, assetsDir: 'pieces',
    rollupOptions: { input: `${root}tools/atelier/stage.js`, preserveEntrySignatures: 'strict', output: { entryFileNames: 'stage.js' } } },
});
