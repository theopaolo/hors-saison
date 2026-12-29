// The atelier: the whole story on one page, edited in the source files of the game. Run: npm run atelier
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, normalize, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createVite } from 'vite';
import { open, Refused } from './source.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url)).replace(/\/$/, '');
const port = +(process.argv[2] ?? 5280);
const atelier = open(root);
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
// The rooms are shown by the code of the game itself, which needs Vite to be read by a browser
const GAME = /^\/(src\/|node_modules\/|@vite\/|@id\/|tools\/atelier\/stage\.js$)/;
const vite = await createVite({ root, configFile: false, logLevel: 'warn', appType: 'custom', cacheDir: `${root}/node_modules/.vite-atelier`, server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { entries: ['tools/atelier/stage.js'] } });
const OPEN = /^(tools\/atelier\/[\w-]+\.(html|css|js)|src\/(art|fonts)\/[\w-]+\.\w+|src\/island\/roads\.json)$/;

const check = () => new Promise((done) => {
  execFile('node', [`${root}/tools/story.mjs`], (error, out, err) => done((out || err.split('\n').slice(0, 8).join('\n')).trim().split('\n').filter((l) => l && l !== 'Rien à redire.')));
});
const state = async (made) => ({ ...atelier.state(), profiles: atelier.profiles(), pistes: atelier.ideas(), check: await check(), made });

createServer(async (req, res) => {
  const send = (code, body, type = 'application/json', cache = 'no-cache') => res.writeHead(code, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': cache }).end(type === 'application/json' && !Buffer.isBuffer(body) ? JSON.stringify(body) : body);
  try {
    // It writes in the project: only this page, on this machine, may ask
    const { host, origin } = req.headers;
    if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(host)) return send(403, { error: 'Adresse refusée.' });
    const { pathname, search } = new URL(req.url, `http://${host}`);
    if (req.method === 'POST') {
      if (origin !== `http://${host}` || !req.headers['content-type']?.startsWith('application/json')) return send(403, { error: 'Origine refusée.' });
      const act = /^\/api\/(edit|list|ask|move|point|room|look|note|profile|back)$/.exec(pathname)?.[1];
      if (!act) return send(404, { error: 'Geste inconnu.' });
      req.setEncoding('utf8');
      let body = '';
      for await (const part of req) if ((body += part).length > 1e5) return send(413, { error: 'Trop long.' });
      const made = atelier[act](JSON.parse(body || '{}'));
      return send(200, await state(made));
    }
    if (pathname === '/api/state') return send(200, await state());
    const file = pathname === '/' ? 'tools/atelier/index.html' : relative('/', normalize(decodeURIComponent(pathname)));
    if (GAME.test(pathname) && (search || !OPEN.test(file) || file.endsWith('stage.js'))) return vite.middlewares(req, res, () => send(404, 'Rien ici.', 'text/plain'));
    if (!OPEN.test(file)) return send(404, 'Rien ici.', 'text/plain');
    send(200, await readFile(`${root}/${file}`), TYPES[extname(file)] ?? 'application/octet-stream', file.startsWith('src/art/') ? 'max-age=300' : 'no-cache'); // the page redraws the map at every change
  } catch (error) {
    if (error.code === 'ENOENT') return send(404, 'Rien ici.', 'text/plain');
    if (!(error instanceof Refused)) console.error(error);
    send(error instanceof Refused ? 409 : 500, { error: error.message });
  }
}).listen(port, '127.0.0.1', () => console.log(`L’atelier est ouvert sur http://127.0.0.1:${port}`));
