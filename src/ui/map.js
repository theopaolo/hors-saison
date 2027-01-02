import roads from '../island/roads.json';
import { artUrl } from '../world/paint.js';
import { PLACES } from '../world/places.js';
import { $, el, openFrom } from './dom.js';

// The part of the island the sheet shows, in the units places and roads are written in
const VIEW = { u: 60, v: 95, w: 840, h: 530 };
const DARK = '#16323c';
const PALE = '#e9e6dc';
const PENCIL = '#ff7a4d';

// Ishbel has circled the three doors of this round
export function createMap(world, people, finds, names, journal, rooms) {
  const dialog = $('map-dialog');
  const canvas = $('map-canvas');
  const K = canvas.width / VIEW.w;
  const at = (x, z) => [(x / 5 + 480 - VIEW.u) * K, (z / 5 + 360 - VIEW.v) * K];
  const relief = Object.assign(new Image(), { src: artUrl('ui-ile') });
  const sprites = {};
  for (const name of ['carte-van', 'marcheur-face', ...finds.items.map((it) => it.art)]) sprites[name] = Object.assign(new Image(), { src: artUrl(name) });

  const line = (points) => {
    const path = new Path2D();
    for (const [x, z] of points) path.lineTo(...at(x, z));
    return path;
  };
  const lanes = roads.runs.map((run) => line(run.map((i) => [roads.x[i], roads.z[i]])));
  const trails = roads.paths.map(line);

  function draw(carPos, walkerPos) {
    const ctx = canvas.getContext('2d');
    const stamp = (name, x, z, size) => {
      const [mx, my] = at(x, z);
      const img = sprites[name];
      const iw = (size * img.naturalWidth) / img.naturalHeight;
      ctx.drawImage(img, mx - iw / 2, my - size / 2, iw, size);
    };
    ctx.drawImage(relief, 0, 0, canvas.width, canvas.height);
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.strokeStyle = PALE;
    ctx.lineWidth = 1.7 * K;
    ctx.setLineDash([0.1, 4.2 * K]);
    trails.forEach((p) => ctx.stroke(p));
    ctx.setLineDash([]);
    for (const [color, width, alpha] of [[DARK, 4.6, 0.6], [PALE, 2.1, 1]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width * K;
      ctx.globalAlpha = alpha;
      lanes.forEach((p) => ctx.stroke(p));
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = DARK;
    ctx.lineWidth = 0.8 * K;
    for (const i of roads.bays) {
      const [x, y] = at(roads.x[i], roads.z[i]);
      const r = 3.2 * K;
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r, y);
      ctx.lineTo(x, y + r);
      ctx.lineTo(x - r, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    for (const it of finds.items) if (it.found) stamp(it.art, it.position.x, it.position.z, 15 * K);

    // Two loose turns of pencil, then a stroke through once it is done
    ctx.strokeStyle = PENCIL;
    ctx.lineWidth = 1.7 * K;
    const stops = journal.stage === 'stay' ? [] : journal.stage === 'thursday'
      ? [people.find(p => p.id === 'calum')] : people;
    stops.forEach((p, i) => {
      const beach = journal.stage === 'thursday' && journal.roy.joined && journal.roy.mode === 'beach';
      const door = beach ? PLACES.find(p => p.id === 'vaches') : journal.stage === 'january' && p.id === 'iain' ? rooms.rooms.attente.door : p.position;
      const [mx, my] = at(door.x, door.z);
      ctx.beginPath();
      for (let a = 0; a < 12.2; a += 0.2) {
        const r = 1 + Math.sin(a * 1.7 + i) * 0.05 + a * 0.01;
        ctx.lineTo(mx + Math.cos(a - 2) * 15 * K * r, my + Math.sin(a - 2) * 12.5 * K * r);
      }
      ctx.stroke();
      if (!(beach ? journal.roy.pebble : journal.stage === 'thursday' ? journal.roy.joined : p.served)) return;
      ctx.beginPath();
      ctx.moveTo(mx - 13 * K, my + 11 * K);
      ctx.quadraticCurveTo(mx, my, mx + 17 * K, my - 14 * K);
      ctx.stroke();
    });

    stamp('carte-van', carPos.x, carPos.z - 60, 27 * K);
    if (walkerPos) stamp('marcheur-face', walkerPos.x + 35, walkerPos.z, 23 * K);
  }

  // Printed names are on the sheet from the start. Yours take their place, in pen.
  const tags = {};
  $('map-names').replaceChildren(
    ...PLACES.map((p) => {
      const [dx, dy, anchor] = p.tag;
      const spot = (u, v) => `left:${(((u - VIEW.u) / VIEW.w) * 100).toFixed(2)}%;top:${(((v - VIEW.v) / VIEW.h) * 100).toFixed(2)}%`;
      const dot = el('i', { className: 'dot' });
      dot.style.cssText = spot(...p.map);
      const tag = el('p', { className: `tag ${anchor}${p.water ? ' water' : ''}` }, el('span', { className: 'printed', textContent: p.printed }), el('span', { className: 'local', textContent: p.local }));
      tag.style.cssText = spot(p.map[0] + dx, p.map[1] + dy);
      return (tags[p.id] = el('div', { className: p.radius ? '' : 'nodot' }, dot, tag));
    })
  );

  // What you have learned since last time gets written in front of you, one name after the other
  function writeNames() {
    let wait = 0.75;
    for (const [id, tag] of Object.entries(tags)) {
      const isNew = names.unwritten.delete(id);
      const known = names.knows(id);
      tag.classList.toggle('known', known);
      tag.querySelector('.printed').ariaHidden = known; // only the name you can see is read out
      tag.querySelector('.local').ariaHidden = !known;
      tag.classList.toggle('writing', isNew);
      if (!isNew) continue;
      tag.style.setProperty('--wait', `${wait}s`);
      wait += 1.4;
    }
  }

  dialog.addEventListener('click', () => dialog.close());

  return {
    dialog,
    open(from, carPos, walkerPos) {
      draw(carPos, walkerPos);
      writeNames();
      openFrom(dialog, from);
      const { x, z } = walkerPos || carPos;
      // Where the map is larger than the screen, you are in the middle
      const [left, top] = at(x, z);
      dialog.scrollTo(canvas.offsetLeft + (left / canvas.width) * canvas.clientWidth - innerWidth / 2, canvas.offsetTop + (top / canvas.height) * canvas.clientHeight - innerHeight / 2);
    },
  };
}
