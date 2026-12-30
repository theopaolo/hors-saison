// The rooms you can walk into: what stands in them, who is there, and what you read when you look at something.
// stage.js shows them, atelier.js lends its way of making nodes, texts and requests (kit). Everything kept goes to src/world/rooms.json and src/story.js.
export const ROOMS = { attente: 'Salle d’attente', allume: 'Librairie', lampe: 'Chez Effie', barrieres: 'Chez Calum', epicerie: 'Épicerie d’Hector', gravure: 'Atelier d’Agnes', tissage: 'Atelier de Murdo', baie: 'Chez Rhona', cafe: 'Café de Donnie' };
const PETS = { chat: ['Le chat', 'chat-assis'], poule: ['Le docteur Fraser', 'poule-assise'], dehors: ['Le docteur Fraser, debout', 'poule'], gordon: ['Gordon', 'goeland-pose'] };
const ROUNDS = [['october', 'Mercredi 15 octobre'], ['january', 'Mercredi 7 janvier'], ['april', 'Mercredi 1er avril']];
const LIGHTS = { mist: 'Brume', golden: 'Lumière dorée', rain: 'Pluie', dusk: 'Tombée du jour', night: 'Nuit' };
const INKS = { wall: 'Murs', dado: 'Bas des murs', pattern: 'Motif du papier peint', floor: 'Sol', roof: 'Plafond', beam: 'Poutres', frame: 'Fenêtres', door: 'Porte', cut: 'Tranche des murs' };
const MEASURES = {
  w: ['Largeur', 0.02, 6, 0.01], h: ['Hauteur', 0.01, 3, 0.01], d: ['Profondeur', 0.01, 4, 0.01], r: ['Rayon', 0.05, 1, 0.01], n: ['Nombre', 1, 16, 1], rows: ['Étagères', 1, 10, 1], cols: ['Colonnes', 1, 12, 1], gap: ['Case vide (0 : aucune)', 0, 40, 1],
  ink: ['Couleur'], inks: ['Couleurs des bandes'], full: ['Remplissage de chaque étagère, de bas en haut'],
  upright: ['À l’endroit'], open: ['Ouvert'], worn: ['Crochet du milieu usé'], stands: ['Posé debout (sinon accroché)'],
};

export function createInterieurs(kit) {
  const { h, img, T, N, field, post, toast, opinion, keep, kept, reading, days, faces, nameOf, state, choose, close } = kit;
  let stage = null;
  let lib = null; // stage.js
  let failed = '';
  let room = 'attente';
  let day = kept('piece-jour', 'october');
  let light = '';
  let above = false;
  let pinned = kept('piece-textes', true);
  const pins = h('div', { class: 'pins' });
  const label = h('output', { class: 'hover', hidden: true });
  const plain = (leaf) => (typeof leaf === 'string' ? leaf : leaf?.fr ?? '');

  /* ---------- What the last state says ---------- */
  const here = () => state().rooms[room];
  const words = (name) => state().tables.INSIDE[room].what[name] ?? []; // leaves, or null
  const round = () => days[day].round;
  const today = (it) => !it.when || it.when.includes(day);
  const read = (list, r) => (list.length === 1 ? list[0] : list[r] === undefined ? list.at(-1) : list[r]); // as in narrative.js
  const thing = (id) => here().things.find((t) => t.id === id);
  const kindOf = (it) => lib?.kinds[it.what] ?? { name: it.what, as: {} };
  const called = (it) => it.name ?? kindOf(it).name;
  const get = ({ list, id }) => (list === 'things' ? thing(id) : here()[list]?.[id]);
  const about = (name) => here().things.find((t) => t.look === name);
  const titleOf = (name) => { const it = about(name); return it ? called(it) : name.replace(/^./, (c) => c.toUpperCase()); };
  const SPANS = [['october', 'november', 'automne'], ['january', 'thursday', 'janvier'], ['april', 'stay', 'avril']];
  const whenOf = ({ when }) => (!when ? '' : SPANS.map(([a, b, both]) => (when.includes(a) && when.includes(b) ? both : [a, b].filter((d) => when.includes(d)).map((d) => days[d].short).join(', '))).filter(Boolean).join(', '));
  const picture = (it) => (it.art || kindOf(it).art ? img(it.art || kindOf(it).art) : stage ? h('img', { src: stage.portraits()[it.what], alt: '' }) : '');
  const slug = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/^(le|la|les|des|un|une) /, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'objet';
  function freshId(text) {
    const base = slug(text);
    let id = base;
    for (let n = 2; thing(id); n++) id = `${base}-${n}`;
    return id;
  }

  /* ---------- Keeping ---------- */
  // One after the other: each change is written over what the last one left
  let line = Promise.resolve();
  const inTurn = (work) => (line = line.then(work, work));
  // each: (what is there now) => what should be
  const change = (targets, each, text, done) => inTurn(async () => {
    const changes = targets.map((t) => { const was = get(t); return { list: t.list, id: t.id, was, now: each(structuredClone(was), t) }; });
    const ok = await post('room', { room, changes, label: text }, done);
    if (!ok) again();
    return ok;
  });
  const edit = (target, patch) => change([target], (was) => {
    if (target.list === 'looks' || target.list === 'inks') return patch;
    return Object.fromEntries(Object.entries({ ...was, ...patch }).filter(([, v]) => v !== undefined));
  }, get(target)?.what ? `« ${called(get(target))} »` : 'un changement dans une pièce');
  const slid = (at, by) => at.map((n, i) => Math.round((n + by[i]) * 1000) / 1000);
  function moved(targets, by) {
    // The text goes with what it is about
    const looks = targets.filter((t) => t.list === 'things').map((t) => thing(t.id).look).filter((name) => name && here().looks[name]);
    change([...targets, ...new Set(looks)].map((t) => (typeof t === 'string' ? { list: 'looks', id: t } : t)), (was, t) => (t.list === 'looks' ? slid(was, by) : { ...was, at: slid(was.at, by) }),
      targets.length > 1 ? 'un déplacement' : `la place de « ${targets[0].list === 'things' ? called(thing(targets[0].id)) : targets[0].list === 'looks' ? titleOf(targets[0].id) : nameOf(get(targets[0]).who)} »`);
  }
  // After a refusal, the stage shows what the files say
  const again = () => { stage?.select(null); show(); };

  /* ---------- The stage ---------- */
  const mine = () => { const p = kit.selected()?.piece; return p?.room === room ? p : null; };
  const pick = (target) => (target ? choose({ piece: { room, ...target } }) : close());
  async function open() {
    try {
      lib = await import('./stage.js');
      stage = await lib.createStage({
        reading,
        onpick: pick,
        ondrop: moved,
        onhover(target, x, y) {
          label.hidden = !target;
          if (!target) return;
          label.textContent = target.list === 'things' ? called(thing(target.id)) : { chat: 'Le chat' }[get(target).who] ?? nameOf(get(target).who);
          label.style.translate = `${x + 14}px ${y + 14}px`;
        },
        onframe(onScreen) {
          for (const pin of pins.children) {
            const spot = stage.spotOf({ list: 'looks', id: pin.dataset.id });
            if (!spot) continue;
            const [x, y] = onScreen(spot);
            pin.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
          }
        },
      });
      stage.canvas.setAttribute('aria-label', 'La pièce. Les flèches déplacent l’objet choisi.');
      stage.canvas.addEventListener('keydown', keys);
    } catch (error) {
      console.error(error);
      failed = `La pièce n’a pas pu être construite. ${error.message}`;
    }
    kit.render();
  }
  async function show() {
    if (!stage) return;
    try {
      await stage.show({ all: state().rooms, id: room, day, light, above });
      stage.select(mine() && !mine().add && !mine().inks ? mine() : null);
      warn();
    } catch (error) {
      console.error(error);
      toast(`La pièce n’a pas pu être construite. ${error.message}`, true);
    }
  }
  const STEPS = { ArrowLeft: [-1, 0, 0], ArrowRight: [1, 0, 0], ArrowUp: [0, 0, -1], ArrowDown: [0, 0, 1], PageUp: [0, 1, 0], PageDown: [0, -1, 0] };
  let pushed = null; // { targets, by }, kept once the keys are left alone
  let resting;
  function keys(e) {
    const target = mine();
    if (reading || !target?.list || target.list === 'inks') return;
    if (e.key === 'Delete' || e.key === 'Backspace') { if (target.list === 'things') remove(target.id); return; }
    let by = STEPS[e.key];
    if (!by || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    const it = get(target);
    const flat = target.list === 'looks' || (it.what === 'drawing' && !it.stands);
    if (flat && by[2]) by = [0, -by[2], 0]; // on a wall, up is up
    by = by.map((n) => n * (e.shiftKey ? 0.1 : 0.01));
    const targets = stage.nudge(target, by);
    pushed = { targets, by: pushed ? pushed.by.map((n, i) => n + by[i]) : by };
    clearTimeout(resting);
    resting = setTimeout(settle, 500);
  }
  function settle() {
    clearTimeout(resting);
    const p = pushed;
    pushed = null;
    if (p) moved(p.targets, p.by);
  }

  // What the game could not do any more in this room, today
  let remarks = [];
  const box = h('div', { class: 'remarks', role: 'status' });
  function warn() {
    const { people, looks } = here();
    const asked = [
      ...Object.entries(looks).filter(([name]) => read(words(name), round())).map(([name, [x, , z]]) => ({ list: 'looks', id: name, x, z, reach: 1.1, title: `lire « ${titleOf(name)} »` })),
      ...people.map((p, id) => ({ ...p, list: 'people', id })).filter((p) => !PETS[p.who] && today(p) && !gone(p)).map((p) => ({ list: 'people', id: p.id, x: p.at[0], z: p.at[2] + p.talk, reach: 1.35, title: `parler à ${nameOf(p.who)}` })),
    ];
    remarks = stage.unreached(asked);
    box.replaceChildren(...remarks.map((r) => h('p', { class: 'cond bad' }, `On ne peut plus s’approcher assez pour ${r.title}. `, h('button', { type: 'button', class: 'subject', onclick: () => pick(r) }, 'Voir'))));
  }
  const gone = (p) => { const v = state().tables.VILLAGERS.find((x) => plain(x.id) === p.who)?.rounds[round()]; return !!v && !v.greet; };

  /* ---------- The view ---------- */
  function view(id) {
    if (Object.hasOwn(ROOMS, id ?? '')) room = id;
    if (pushed) settle();
    if (!stage && !failed && !lib) open();
    const { things, people, looks } = here();
    const row = (target, pic, title, small, cls = '') => h('button', { type: 'button', class: `thing ${cls}`, data: { target: `${target.list}:${target.id}` }, onclick: () => pick(target), onpointerenter: () => stage?.select(target), onpointerleave: () => stage?.select(mine()?.list ? mine() : null) }, pic, h('span', {}, title), small && h('small', {}, small));
    const present = people.map((p, i) => [p, i]).filter(([p]) => today(p) && !gone(p));
    const [there, away] = [things.filter(today), things.filter((t) => !today(t))];
    const bar = h('div', { class: 'bar' },
      h('nav', { class: 'row', 'aria-label': 'Pièces' }, Object.entries(ROOMS).map(([key, name]) => h('a', { href: `#interieurs/${key}`, 'aria-current': key === room ? 'page' : null }, name))),
      h('select', { 'aria-label': 'Jour', onchange(e) { day = e.target.value; keep('piece-jour', day); kit.render(); } }, Object.entries(days).filter(([key]) => key !== 'ferry').map(([key, d]) => h('option', { value: key, selected: key === day }, d.short))),
      h('select', { 'aria-label': 'Temps', onchange(e) { light = e.target.value; kit.render(); } }, h('option', { value: '' }, 'Le temps du jour'), Object.entries(LIGHTS).map(([key, name]) => h('option', { value: key, selected: key === light }, name))),
      h('div', { class: 'row' }, [[false, 'Comme dans le jeu'], [true, 'D’en haut']].map(([key, name]) => h('button', { type: 'button', 'aria-pressed': String(above === key), onclick() { above = key; kit.render(); } }, name))),
      h('label', {}, h('input', { type: 'checkbox', checked: pinned, onchange(e) { pinned = e.target.checked; keep('piece-textes', pinned); kit.render(); } }), 'Montrer les textes'));

    pins.replaceChildren(...(pinned ? Object.keys(looks) : []).map((name) => {
      const pin = h('button', { type: 'button', class: `pinned${read(words(name), round()) ? '' : ' silent'}${mine()?.list === 'looks' && mine().id === name ? ' lit' : ''}`, data: { id: name }, title: titleOf(name), 'aria-label': `Texte à lire, ${titleOf(name)}` }, img('signe-main'));
      let still = true;
      pin.onpointerdown = (e) => {
        if (reading || e.button) return;
        pin.setPointerCapture(e.pointerId);
        still = true;
        stage.grab({ list: 'looks', id: name }, e);
        pin.onpointermove = (m) => { still &&= Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 4; stage.moveGrabbed(m); };
        pin.onpointerup = pin.onpointercancel = () => { pin.onpointermove = pin.onpointerup = pin.onpointercancel = null; stage.drop(); };
      };
      pin.onclick = () => still && pick({ list: 'looks', id: name });
      return pin;
    }));
    const sheet = h('div', { class: 'sheet set' }, stage ? stage.canvas : h('p', { class: failed ? 'cond bad' : 'cond' }, failed || 'La pièce se construit…'), stage && pins, label, stage && h('div', { class: 'zoom' },
      h('button', { type: 'button', 'aria-label': 'Agrandir', onclick: () => stage.zoom(1.6) }, '+'), h('button', { type: 'button', 'aria-label': 'Réduire', onclick: () => stage.zoom(1 / 1.6) }, '−')));

    const list = h('div', { class: 'list' },
      h('h2', {}, ROOMS[room]), N(`piece:${room}`, ROOMS[room]), box,
      h('h3', {}, 'À regarder', h('small', {}, days[day].short)),
      Object.keys(looks).map((name) => {
        const leaf = read(words(name), round());
        return h('section', { data: { id: name } }, h('button', { type: 'button', class: 'subject', data: { target: `looks:${name}` }, onclick: () => pick({ list: 'looks', id: name }) }, titleOf(name)), leaf ? T(leaf) : h('p', { class: 'cond' }, 'Rien à voir ce jour-là.'));
      }),
      present.length > 0 && [h('h3', {}, 'Qui est là'), present.map(([p, i]) => row({ list: 'people', id: i }, img(faces[p.who] ?? PETS[p.who][1]), PETS[p.who]?.[0] ?? nameOf(p.who)))],
      h('h3', {}, 'Objets', h('small', {}, there.length)),
      !reading && h('div', { class: 'row tools' }, h('button', { type: 'button', class: 'main', disabled: !stage, onclick: () => choose({ piece: { room, add: true } }) }, 'Ajouter un objet'), h('button', { type: 'button', disabled: !stage, onclick: () => choose({ piece: { room, inks: true } }) }, 'Couleurs de la pièce')),
      stage && there.map((it) => row({ list: 'things', id: it.id }, picture(it), called(it), whenOf(it))),
      stage && away.length > 0 && h('details', {}, h('summary', {}, `Les autres jours (${away.length})`), away.map((it) => row({ list: 'things', id: it.id }, picture(it), called(it), whenOf(it)))),
      !reading && h('p', { class: 'cond' }, 'Fais glisser un objet pour le déplacer, il emporte ce qui est posé dessus. Avec Maj, il monte et descend. La molette agrandit, les flèches déplacent d’un centimètre.'));
    queueMicrotask(() => { show(); mark(); });
    return h('div', { class: 'carte interieurs' }, bar, sheet, list);
  }
  // Which line of the list, and which pin, is the one in the panel
  let marked = '';
  function mark() {
    const p = mine();
    const key = p?.list ? `${p.list}:${p.id}` : '';
    for (const node of document.querySelectorAll('#view .list [data-target]')) {
      node.classList.toggle('chosen', node.dataset.target === key);
      if (node.dataset.target === key && key !== marked) node.scrollIntoView({ block: 'nearest' });
    }
    marked = key;
    for (const pin of pins.children) pin.classList.toggle('lit', `looks:${pin.dataset.id}` === key);
  }

  /* ---------- The panel ---------- */
  function panel(piece, shut) {
    if (piece.room !== room) return null;
    if (stage && piece.list) stage.select(piece);
    mark();
    if (piece.add) return catalogue(shut);
    if (piece.inks) return colours(shut);
    if (!get(piece)) return null;
    return { things: thingPanel, people: personPanel, looks: lookPanel }[piece.list](piece, shut);
  }
  const head = (title, small, shut, pic) => h('header', { class: 'of' }, pic, h('h2', {}, title, small && h('small', {}, small)), shut);
  const number = (name, value, [min, max, step], onlive, onkeep) => {
    const input = h('input', { type: 'number', value, min, max, step, disabled: reading });
    const checked = () => { const n = Math.min(max, Math.max(min, input.valueAsNumber)); return Number.isFinite(n) ? n : null; };
    input.oninput = () => checked() !== null && onlive?.(checked());
    input.onchange = () => { if (checked() === null) return (input.value = value); input.value = checked(); onkeep(checked()); };
    return field(name, input);
  };
  const ink = (name, value, onlive, onkeep) => field(name, h('input', { type: 'color', value, disabled: reading, 'aria-label': name, oninput: (e) => onlive(e.target.value), onchange: (e) => onkeep(e.target.value) }));
  const tick = (name, checked, onkeep, more) => h('label', {}, h('input', { type: 'checkbox', checked, disabled: reading, onchange: (e) => onkeep(e.target.checked, e.target), ...more }), name);
  const placed = (target, at, names = ['Vers la droite', 'Hauteur', 'Vers toi']) => h('div', { class: 'three' }, names.map((name, i) => number(name, Math.round(at[i] * 1000) / 1000, [i === 1 ? 0 : -5, 5, 0.01], null, (n) => {
    const by = [0, 0, 0];
    by[i] = n - at[i];
    if (by[i]) moved(stage.nudge(target, by), by);
  })));
  // The days something is there. All of them is no days at all in the file.
  function calendar(it, target) {
    const ids = Object.keys(days).filter((d) => d !== 'ferry');
    const on = new Set(it.when ?? ids);
    return h('fieldset', { class: 'days' }, h('legend', {}, 'Présent'), ids.map((d) => tick(days[d].short, on.has(d), (yes, input) => {
      if (yes) on.add(d);
      else on.delete(d);
      if (!on.size) { on.add(d); input.checked = true; return toast('Il faut au moins un jour.', true); }
      edit(target, { when: on.size === ids.length ? undefined : ids.filter((x) => on.has(x)) });
    })));
  }

  function thingPanel(target, shut) {
    const it = thing(target.id);
    const kind = kindOf(it);
    const full = { ...kind.as, ...it };
    const live = (patch) => stage.tryOn({ ...it, ...patch });
    const set = (patch) => edit(target, patch);
    const measure = (key) => {
      const [name, ...range] = MEASURES[key] ?? [key, 0, 10, 0.01];
      const value = full[key];
      if (typeof value === 'number') return number(name, value, range, (n) => live({ [key]: n }), (n) => set({ [key]: n }));
      if (typeof value === 'string') return ink(name, value, (v) => live({ [key]: v }), (v) => set({ [key]: v }));
      if (!Array.isArray(value)) return null;
      const swap = (i, v) => value.map((old, k) => (k === i ? v : old));
      if (key === 'inks') {
        return h('fieldset', { class: 'stripes' }, h('legend', {}, name), value.map((v, i) => h('input', { type: 'color', value: v, disabled: reading, 'aria-label': `Bande ${i + 1}`, oninput: (e) => live({ inks: swap(i, e.target.value) }), onchange: (e) => set({ inks: swap(i, e.target.value) }) })),
          !reading && [h('button', { type: 'button', disabled: value.length >= 11, 'aria-label': 'Ajouter une bande', onclick: () => set({ inks: [...value, value[0]] }) }, '+'), h('button', { type: 'button', disabled: value.length <= 1, 'aria-label': 'Enlever une bande', onclick: () => set({ inks: value.slice(0, -1) }) }, '−')]);
      }
      return h('fieldset', { class: 'levels' }, h('legend', {}, name), value.map((v, i) => h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: v, disabled: reading, 'aria-label': `Étagère ${i + 1}`, oninput: (e) => live({ full: swap(i, e.target.valueAsNumber) }), onchange: (e) => set({ full: swap(i, e.target.valueAsNumber) }) })).reverse());
    };
    const flags = Object.keys(kind.as).filter((key) => typeof kind.as[key] === 'boolean');
    const measures = Object.keys(kind.as).filter((key) => key !== 'art' && !flags.includes(key));
    const nodes = [
      head(called(it), it.name && it.name !== kind.name ? `${kind.name}, ${ROOMS[room].replace(/^./, (c) => c.toLowerCase())}` : ROOMS[room], shut, picture(it)),
      it.code && h('p', { class: 'cond' }, it.code),
      it.look ? h('section', {}, h('h3', {}, 'Ce qu’on lit en le regardant'), sentences(it.look), !reading && h('button', { type: 'button', class: 'subject', onclick: () => pick({ list: 'looks', id: it.look }) }, 'Changer les jours ou la place du texte')) : !reading && newLook(it),
      h('section', {},
        field('Nom dans l’atelier', h('input', { type: 'text', value: it.name ?? '', placeholder: kind.name, maxLength: 60, disabled: reading, onchange: (e) => set({ name: e.target.value.trim() || undefined }) })),
        placed(target, it.at),
        h('div', { class: 'three' }, number('Tourner', it.turn ?? 0, [-180, 360, 1], (n) => live({ turn: n }), (n) => set({ turn: n || undefined })), number('Pencher', it.tilt ?? 0, [-180, 360, 1], (n) => live({ tilt: n }), (n) => set({ tilt: n || undefined })))),
      h('section', {}, h('div', { class: 'three' }, measures.filter((k) => !Array.isArray(full[k])).map(measure)), measures.filter((k) => Array.isArray(full[k])).map(measure),
        flags.map((key) => tick(MEASURES[key][0], !!full[key], (v) => set({ [key]: v }))), it.what !== 'drawing' && it.what !== 'lamp' && tick('On ne passe pas à travers', !!it.solid, (v) => set({ solid: v || undefined })),
        it.what === 'drawing' && !reading && h('details', {}, h('summary', {}, 'Changer le dessin'), gallery('', (name) => set({ art: name, u: undefined }), it.art))),
      calendar(it, target),
      !reading && h('div', { class: 'row' }, h('button', { type: 'button', onclick: () => copy(it) }, 'Dupliquer'), !it.code && h('button', { type: 'button', onclick: () => remove(it.id) }, 'Supprimer')),
      opinion(`objet:${room}/${it.id}`),
    ];
    return nodes;
  }
  const sentences = (name) => {
    const list = words(name);
    return list.length === 1 ? T(list[0], { cond: 'toute l’année' }) : ROUNDS.map(([, title], r) => { const leaf = read(list, r); return leaf ? T(leaf, { cond: title }) : h('p', { class: 'cond nothing' }, `${title}, rien à voir.`); });
  };
  async function insert(it, done) {
    const before = kit.selected();
    kit.select({ piece: { room, list: 'things', id: it.id } });
    const ok = await inTurn(() => post('room', { room, changes: [{ list: 'things', id: it.id, now: it }], label: `« ${called(it)} » ajouté` }, done));
    if (!ok) { kit.select(before); again(); }
  }
  function copy({ id, code, look, ...it }) {
    insert({ id: freshId(called(it)), ...it, at: slid(it.at, [0.15, 0, it.what === 'drawing' && !it.stands ? 0 : 0.15]) }, 'Copie posée à côté');
  }
  function remove(id) {
    const it = thing(id);
    if (it.code) return toast(`Cet objet sert à l’histoire. ${it.code}`, true);
    kit.select(null);
    change([{ list: 'things', id }], () => undefined, `« ${called(it)} » supprimé`, it.look ? 'Supprimé. Son texte reste à sa place.' : 'Supprimé');
  }

  function personPanel(target, shut) {
    const p = get(target);
    const cat = PETS[p.who];
    return [
      head(cat ? cat[0] : nameOf(p.who), ROOMS[room], shut, img(cat ? cat[1] : faces[p.who])),
      !cat && h('p', {}, h('a', { href: `#dialogues/${p.who}` }, 'Ce qui se dit')),
      h('section', {}, placed(target, p.at), !cat && number('Distance où tu te tiens pour parler', p.talk, [0.3, 2, 0.01], null, (n) => edit(target, { talk: n }))),
      calendar(p, target),
    ];
  }

  function lookPanel(target, shut) {
    const name = target.id;
    const list = words(name);
    const it = about(name);
    const was = list.map((l) => l?.fr ?? null);
    const same = (l) => l && { fr: l.fr, en: l.en };
    const send = (texts, done) => inTurn(async () => { if (!(await post('look', { room, name, was, texts }, done))) again(); });
    const three = [0, 1, 2].map((r) => same(read(list, r)));
    return [
      head(titleOf(name), 'ce qu’on lit en regardant', shut, it ? picture(it) : img('signe-main')),
      h('section', {}, list.length === 1 ? sentences(name) : ROUNDS.map(([, title], r) => {
        const leaf = read(list, r);
        if (leaf) return h('div', { class: 'told' }, T(leaf, { cond: title }), !reading && three.filter(Boolean).length > 1 && h('button', { type: 'button', class: 'subject', onclick: () => send(three.map((t, k) => (k === r ? null : t)), 'Plus rien à voir ce jour-là') }, 'Enlever'));
        return h('details', {}, h('summary', {}, `${title}, rien à voir`), !reading && writing('Écrire', (text) => send(three.map((t, k) => (k === r ? text : t)), 'Texte ajouté')));
      })),
      !reading && h('div', { class: 'row' }, list.length === 1
        ? h('button', { type: 'button', onclick: () => send([same(list[0]), null, null]) }, 'Une phrase par mercredi')
        : h('button', { type: 'button', onclick: () => send([three.find(Boolean)]) }, 'La même toute l’année')),
      it && h('p', {}, h('button', { type: 'button', class: 'subject', onclick: () => pick({ list: 'things', id: it.id }) }, `Voir l’objet, ${called(it)}`)),
      h('section', {}, placed(target, here().looks[name], ['Vers la droite', 'Hauteur du signe', 'Vers toi']), h('small', { class: 'cond' }, 'On lit le texte en passant à moins d’un mètre du signe.')),
      !reading && h('div', { class: 'row' }, h('button', { type: 'button', onclick: () => { kit.select(null); send(null, 'Texte supprimé'); } }, 'Supprimer ce texte')),
    ];
  }
  // French and English, then a button. Under 150 signs, it is read standing up.
  function writing(text, submit) {
    const count = h('small', { class: 'count' }, '0 / 150');
    const fr = h('textarea', { rows: 2, lang: 'fr', oninput() { count.textContent = `${fr.value.length} / 150`; count.classList.toggle('bad', fr.value.length > 150); button.disabled = !fr.value.trim(); } });
    const en = h('textarea', { rows: 2, lang: 'en' });
    const button = h('button', { type: 'button', class: 'main', disabled: true, onclick: () => submit({ fr: fr.value, en: en.value }) }, text);
    return h('div', { class: 'writing' }, field(h('span', { class: 'head' }, 'Français', count), fr), field('Anglais, plus tard si tu veux', en), button);
  }
  function newLook(it) {
    return h('details', { class: 'gestures' }, h('summary', {}, 'Ajouter un texte à lire en le regardant'), writing('Ajouter le texte', (text) => inTurn(async () => {
      const base = slug(called(it)).replace(/-/g, '').replace(/^\d+/, '').slice(0, 24) || 'objet';
      let name = base;
      for (let n = 2; here().looks[name]; n++) name = `${base}${n}`;
      // In front of it, where somebody can stand
      const { d } = stage.room;
      const at = [it.at[0], Math.min(2.1, it.at[1] + 0.55), Math.min(d / 2 - 0.4, Math.max(it.at[2] + 0.5, -d / 2 + 0.75))];
      if (!(await post('look', { room, name, texts: [text], at, thing: it.id }, 'Texte ajouté, pour toute l’année'))) again();
    })));
  }

  function gallery(filter, use, current) {
    return h('div', { class: 'pictures tall' }, lib.drawings.filter((name) => name.includes(filter)).map((name) => h('button', { type: 'button', title: name, 'aria-label': name, 'aria-pressed': String(name === current), onclick: () => use(name) }, img(name))));
  }
  function catalogue(shut) {
    const { d } = stage.room;
    const settle = (it) => insert({ ...it, id: freshId(called(it)) }, 'Posé au milieu, fais-le glisser');
    return [
      head('Ajouter un objet', ROOMS[room], shut),
      h('section', {}, h('h3', {}, 'Meubles et choses'), h('div', { class: 'pictures named' }, Object.entries(lib.kinds).filter(([what]) => what !== 'drawing').map(([what, kind]) => h('button', { type: 'button', onclick: () => settle({ what, at: what === 'lamp' ? [0, 2.1, 0] : [0, 0, 0.4] }) }, picture({ what }), h('span', {}, kind.name))))),
      h('section', {}, h('h3', {}, 'Dessins'), h('p', { class: 'cond' }, 'Un tableau, une lettre ou une carte se met au mur, le reste se pose. Ça se change après.'), gallery('', (name) => {
        const wall = /^(van-(marees|carte|nocturne|vignette|photo)|cadeau-(photo|tableau|echarpe-pendue)|ui-(ile|carte|photo|croquis)|portrait-)/.test(name);
        settle({ what: 'drawing', name: name.replace(/^\w+-/, '').replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()), art: name, w: wall ? 0.4 : 0.26, at: wall ? [0, 1.6, -d / 2 + 0.05] : [0, 0, 0.4], ...(!wall && { stands: true }) });
      })),
    ];
  }
  function colours(shut) {
    const { inks } = here();
    let next = 0;
    const live = (key, v) => { cancelAnimationFrame(next); next = requestAnimationFrame(() => stage.tryInks({ ...inks, [key]: v })); };
    return [head('Couleurs de la pièce', ROOMS[room], shut), h('section', {}, h('div', { class: 'three' }, Object.entries(inks).map(([key, v]) => ink(INKS[key] ?? key, v, (c) => live(key, c), (c) => { cancelAnimationFrame(next); edit({ list: 'inks', id: key }, c); }))))];
  }

  return { view, panel };
}
