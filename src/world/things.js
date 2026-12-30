import * as THREE from 'three';
import { box, paler, piece, quads } from './builders.js';
import * as f from './furniture.js';
import { IRON, PLAIN, STONE, WOOD } from './worn.js';

// Everything that can stand in a room, by the name it has in rooms.json. The atelier offers this same list.
// name: for the atelier. as: its measures and inks when rooms.json says nothing. make: pieces around its foot, looking at you (+z).
// glow: x, y, z and size of what is lit in it. ground: it never stands on something else.
const { b, moved } = f;
const { OAK, PINE } = f;
const plain = (w, h, d, x, y, z, ink, more) => b(w, h, d, x, y, z, ink, PLAIN, more);
const pair = (list, make) => list.flatMap(make);

export const KINDS = {
  drawing: { name: 'Dessin', as: { art: 'cadeau-photo', w: 0.4, stands: false } },
  lamp: { name: 'Lampe au plafond', as: { w: 0.4 }, art: 'van-lampe', glow: ({ w }) => [0, w * -0.59, 0.02, w * 0.18] },

  table: { name: 'Table', ground: true, as: { w: 1.4, d: 0.75, h: 0.74, ink: PINE }, make: (o) => f.table(o.w, o.d, o.ink, o.h) },
  chair: { name: 'Chaise', ground: true, as: { ink: OAK }, make: (o) => f.chair(o.ink) },
  stool: { name: 'Tabouret', ground: true, as: { ink: OAK }, make: (o) => f.stool(o.ink) },
  bench: { name: 'Banc', ground: true, as: { w: 3.2, ink: '#7d6a50' }, make: (o) => f.bench(o.w, o.ink) },
  armchair: { name: 'Fauteuil', ground: true, as: { ink: f.BRICK }, make: (o) => f.armchair(o.ink) },
  shelves: { name: 'Bibliothèque vide', ground: true, as: { w: 1.4, h: 2.25, rows: 6, ink: PINE }, make: (o) => f.shelves(o.w, o.h, o.rows, { ink: o.ink, fill: () => 0 }) },
  // The same measures as the shelves they stand on. full: how much of each shelf they take, from the lowest up
  library: { name: 'Livres de bibliothèque', ground: true, as: { w: 1.4, h: 2.25, full: [0.9, 0.9, 0.9, 0.9, 0.9, 0.9] }, make: ({ w, h, full }) => full.flatMap((k, i) => (k ? f.books(-w / 2 + 0.03, w / 2 - 0.03, 0.11 + (i * (h - 0.12)) / full.length, 0.01, k) : [])) },
  books: { name: 'Rangée de livres', as: { w: 0.5 }, make: ({ w }) => f.books(-w / 2, w / 2, 0, 0, 1) },
  dresser: { name: 'Vaisselier', ground: true, as: { w: 1.4, ink: f.TEAL }, make: (o) => f.dresser(o.w, o.ink) },
  counter: { name: 'Comptoir', ground: true, as: { ink: '#3b6b6e' }, make: ({ ink }) => [
    b(1.7, 0.86, 0.62, 0, 0, 0, ink, WOOD, { dark: (_, y) => (y < 0.08 ? 0.7 : 0) }), b(1.82, 0.05, 0.74, 0, 0.86, 0, OAK), ...[-0.55, 0, 0.55].map((x) => b(0.48, 0.62, 0.02, x, 0.12, 0.315, paler(ink, 0.04))),
  ] },
  range: { name: 'Cuisinière', ground: true, as: {}, make: f.range, glow: () => [-0.25, 0.48, 0.32, 0.05] },
  stove: { name: 'Poêle', ground: true, as: { h: 2.7 }, make: (o) => f.stove(o.h), glow: () => [0, 0.5, 0.38, 0.07] },
  // It eats coins
  heater: { name: 'Chauffage à pièces', ground: true, as: {}, make: () => [plain(0.5, 0.62, 0.22, 0, 0, 0, '#cfc6b4'), ...[0, 1, 2, 3, 4].map((k) => plain(0.4, 0.03, 0.02, 0, 0.12 + k * 0.08, 0.115, '#4a3f42')), plain(0.12, 0.12, 0.08, 0.14, 0.62, 0, '#b2433a')] },
  rug: { name: 'Tapis', ground: true, as: { w: 1.6, d: 1, inks: ['#7b6d4e', '#cdb98f', '#535537', '#cdb98f', '#7b6d4e'] }, make: (o) => f.rug(o.w, o.d, o.inks) },
  step: { name: 'Marche', ground: true, as: { w: 0.75, h: 0.13, d: 1.3, ink: '#9b958f' }, make: (o) => [b(o.w, o.h, o.d, 0, 0, 0, o.ink, STONE, { warm: 0.62 })] },

  crate: { name: 'Caisse', as: { w: 0.7, h: 0.5, d: 0.9, ink: '#7a6248' }, make: ({ w, h, d, ink }) => [b(w, h - 0.05, d, 0, 0, 0, ink), b(w + 0.02, 0.05, d + 0.02, 0, h - 0.05, 0, paler(ink, 0.16))] },
  tray: { name: 'Caisse ouverte', as: { w: 0.62, h: 0.24, d: 0.5, ink: '#a08357' }, make: ({ w, h, d, ink }) => [b(w, 0.02, d, 0, 0, 0, '#6b5642'), ...pair([-1, 1], (s) => [b(w, h, 0.025, 0, 0, (s * d) / 2, ink), b(0.025, h, d, (s * w) / 2, 0, 0, ink)])] },
  carton: { name: 'Carton', as: { w: 0.55, h: 0.4, d: 0.42, open: false }, make: (o) => f.carton(o.w, o.h, o.d, o.open) },
  basket: { name: 'Panier', as: { r: 0.24, ink: '#a08357' }, make: (o) => f.basket(o.r, o.ink) },
  peats: { name: 'Tourbe', as: { n: 8 }, make: (o) => f.peats(o.n) },
  dogbed: { name: 'Panier du chien', ground: true, as: { r: 0.4, ink: '#b2433a' }, make: ({ r, ink }) => [...f.basket(r, '#c2a56a'), piece(new THREE.SphereGeometry(r * 0.9, 10, 5, 0, 7, 0, 1.2).scale(1, 0.3, 1).translate(0, 0.1, 0), PLAIN, ink)] },
  coat: { name: 'Vieux manteau', ground: true, as: { ink: '#59603f' }, make: ({ ink }) => [piece(new THREE.SphereGeometry(0.5, 11, 6, 0, 7, 0, 1.5).scale(1, 0.24, 0.72).rotateY(0.3), PLAIN, ink), piece(new THREE.SphereGeometry(0.3, 10, 5, 0, 7, 0, 1.5).scale(1, 0.2, 0.7).translate(-0.4, 0, 0.18), PLAIN, paler(ink, 0.1))] },

  plank: { name: 'Planche', as: { w: 1.2, h: 0.04, d: 0.2, ink: '#7a5a40' }, make: (o) => [b(o.w, o.h, o.d, 0, 0, 0, o.ink)] },
  box: { name: 'Boîte ou cahier', as: { w: 0.3, h: 0.02, d: 0.22, ink: '#e8dfcc' }, make: (o) => [plain(o.w, o.h, o.d, 0, 0, 0, o.ink)] },
  hooks: { name: 'Patère', as: { w: 0.9, worn: false }, make: ({ w, worn }) => [b(w, 0.09, 0.025, 0, 0.02, -0.05, '#7a5a40'), ...[-1, 0, 1].map((s) => plain(0.025, 0.08, 0.08, (s * w) / 3, 0, 0, worn && !s ? '#d9c98e' : '#5f5650'))] },
  curtains: { name: 'Rideaux', as: { w: 1.75, h: 1.1, ink: '#b8574f' }, make: ({ w, h, ink }) => [...pair([-1, 1], (s) => [0, 1, 2].map((k) => plain(0.09, h, 0.02, s * (w / 2 - 0.255 + k * 0.085), 0, k * 0.012, k % 2 ? ink : paler(ink, 0.08)))), b(w, 0.03, 0.03, 0, h, 0.01, '#7a5a40')] },
  clock: { name: 'Horloge', as: {}, make: f.clock },
  buoys: { name: 'Bouées', as: {}, make: () => [...[['#b2433a', 0.45], ['#e8dfcc', 0.27], ['#2f6a70', 0.1]].map(([ink, y]) => piece(new THREE.IcosahedronGeometry(0.1, 1).translate(0, y, 0), PLAIN, ink)), plain(0.02, 0.5, 0.02, 0.02, 0.33, 0, '#c9b58c')] },
  bell: { name: 'Clochette', as: {}, make: () => [plain(0.02, 0.32, 0.02, 0, 0.1, 0, '#5f5650'), piece(new THREE.CylinderGeometry(0.03, 0.07, 0.09, 10).translate(0, 0.06, 0), PLAIN, '#c0a968')] },
  // The pocket hangs low on one side
  apron: { name: 'Tablier à fleurs', as: { ink: '#e0cdbb' }, make: ({ ink }) => [
    piece(quads([[[-0.22, 0.02, 0], [0.22, 0, 0], [0.14, 0.72, 0], [-0.14, 0.72, 0]], [[-0.12, 0.72, 0], [0.12, 0.72, 0], [0.06, 0.96, -0.01], [-0.06, 0.96, -0.01]]]), PLAIN, ink),
    ...Array.from({ length: 26 }, (_, i) => piece(new THREE.CircleGeometry(0.018, 5).translate(-0.14 + (i % 5) * 0.075 + (Math.floor(i / 5) % 2) * 0.03, 0.1 + Math.floor(i / 5) * 0.12, 0.005), PLAIN, i % 3 ? '#c4606a' : '#6f8a5a')),
    piece(quads([[[-0.04, 0.16, 0.015], [0.16, 0.14, 0.015], [0.16, 0.34, 0.015], [-0.04, 0.36, 0.015]]]), PLAIN, '#cdb7a4'),
  ] },
  tie: { name: 'Cravate', as: { ink: '#35506e' }, make: ({ ink }) => [piece(quads([[[-0.03, 0, 0], [0.03, 0, 0], [0.02, 0.64, 0], [-0.02, 0.64, 0]]]), PLAIN, ink)] },

  cup: { name: 'Tasse', as: { ink: '#e8dfcc', upright: true }, make: (o) => f.cup(0, 0, 0, o.ink, o.upright) },
  plate: { name: 'Assiette', as: { ink: '#dfe6e2' }, make: ({ ink }) => [piece(new THREE.CylinderGeometry(0.12, 0.08, 0.02, 14).translate(0, 0.01, 0), PLAIN, ink)] },
  jar: { name: 'Pot', as: { ink: '#dfe6e2' }, make: (o) => f.jar(0, 0, 0, o.ink) },
  pencil: { name: 'Crayon', as: { ink: '#da9636' }, make: ({ ink }) => [plain(0.22, 0.018, 0.018, 0, 0, 0, ink), plain(0.024, 0.018, 0.018, 0.12, 0, 0, '#ac473e')] },
  letters: { name: 'Pile de lettres', as: {}, make: () => [0, 1, 2].map((i) => plain(0.26, 0.03, 0.16, i * 0.015, i * 0.03, 0, i === 1 ? '#b49566' : '#f2e8c7')) },
  till: { name: 'Caisse enregistreuse', as: {}, make: () => [plain(0.36, 0.2, 0.32, 0, 0, 0, '#43424d'), piece(box(0.34, 0.16, 0.04).rotateX(-0.4).translate(0, 0.26, -0.08), PLAIN, '#55535f'), plain(0.05, 0.03, 0.03, 0.2, 0.1, 0.1, '#b9a46a')] },
  umbrella: { name: 'Parapluie', as: { ink: '#35506e' }, make: ({ ink }) => [piece(new THREE.ConeGeometry(0.045, 0.75, 7).rotateX(Math.PI).translate(0, 0.375, 0), PLAIN, ink)] },
  broom: { name: 'Balai', as: {}, make: () => [b(0.03, 1.3, 0.03, 0, 0, 0, '#a08357'), plain(0.05, 0.16, 0.26, 0, 0, 0, '#c2a56a')] },
  secateurs: { name: 'Sécateur', as: { ink: '#ac4432' }, make: ({ ink }) => [...[-1, 1].map((s) => piece(box(0.028, 0.022, 0.17).rotateY(0.24 * s).translate(s * 0.027, 0.011, 0.03), PLAIN, ink)), piece(box(0.046, 0.02, 0.11).translate(0, 0.013, -0.1), PLAIN, '#776f62')] },
  // Iain's, wrapped in the tea towel
  recorder: { name: 'Magnétophone', as: {}, make: () => [
    plain(0.34, 0.13, 0.13, 0, 0, 0, '#d6d2b4'), plain(0.29, 0.17, 0.14, 0, 0.05, 0.01, '#303744'), plain(0.14, 0.08, 0.01, -0.03, 0.09, 0.085, '#a3a39b'),
    ...[-0.06, 0].map((x) => piece(new THREE.CircleGeometry(0.018, 8).translate(x, 0.13, 0.094), PLAIN, '#262731')), plain(0.035, 0.02, 0.04, 0.09, 0.22, 0.04, '#c14938'),
  ] },

  goods: { name: 'Conserves et paquets', ground: true, as: { w: 1.4, h: 2.25, full: [1, 1, 1, 1, 1] }, make: (o) => f.goods(o.w, o.h, o.full.length, o.full) },
  drawers: { name: 'Tiroirs à vis', as: { cols: 6, rows: 4, ink: '#6b7f78' }, make: (o) => f.drawers(o.cols, o.rows, o.ink) },
  wicket: { name: 'Guichet de la poste', ground: true, as: { ink: '#7f2b32' }, make: (o) => f.wicket(o.ink) },
  terminal: { name: 'Vieil ordinateur', as: { ink: '#cfc8b4' }, make: (o) => f.terminal(o.ink) },
  notices: { name: 'Panneau d’annonces', as: { w: 1, h: 0.75, n: 9 }, make: (o) => f.notices(o.w, o.h, o.n) },
  slate: { name: 'Ardoise', as: { w: 0.34, h: 0.24 }, make: ({ w, h }) => [plain(w, h, 0.02, 0, 0, 0, '#2f343c'), ...[-1, 1].map((s) => b(0.02, h, 0.03, (s * w) / 2, 0, 0, OAK)), ...[0, h].map((y) => b(w + 0.02, 0.02, 0.03, 0, y - 0.01, 0, OAK)), ...[0.7, 0.48, 0.26].map((y, k) => plain(w * (0.7 - k * 0.12), 0.012, 0.004, 0, h * y, 0.012, '#d9d5cc'))] },
  parcel: { name: 'Colis', as: { w: 0.4, h: 0.28, d: 0.3 }, make: ({ w, h, d }) => [plain(w, h, d, 0, 0, 0, '#b8966a'), plain(w + 0.004, 0.014, d + 0.004, 0, h * 0.5, 0, '#e8dfcc'), plain(0.014, h + 0.004, d + 0.004, w * 0.16, 0, 0, '#e8dfcc'), plain(w * 0.4, h * 0.26, 0.004, -w * 0.14, h * 0.62, d / 2 + 0.002, '#f3ead9')] },
  eggs: { name: 'Boîte d’œufs', as: { n: 6 }, make: ({ n }) => [plain(0.3, 0.05, 0.2, 0, 0, 0, '#8f8a86'), ...Array.from({ length: n }, (_, k) => piece(new THREE.SphereGeometry(0.036, 9, 7).scale(1, 1.25, 1).translate(-0.095 + (k % 3) * 0.095, 0.07, -0.045 + Math.floor(k / 3) * 0.09), PLAIN, k % 4 ? '#d9a57c' : '#efdcc2'))] },
  jerrycan: { name: 'Bidon de pétrole', as: { ink: '#2f6a70' }, make: ({ ink }) => [plain(0.34, 0.4, 0.2, 0, 0, 0, ink), plain(0.16, 0.03, 0.04, 0.03, 0.44, 0, ink), plain(0.05, 0.06, 0.05, -0.1, 0.4, 0, '#c9a24e'), plain(0.2, 0.12, 0.004, 0, 0.14, 0.102, '#efe6d0')] },
  mender: { name: 'Établi à réparer', as: {}, make: () => [plain(0.34, 0.2, 0.2, -0.2, 0, 0, '#a9b3b0'), plain(0.24, 0.03, 0.03, -0.2, 0.2, -0.04, '#26262f'), plain(0.24, 0.03, 0.03, -0.2, 0.2, 0.05, '#26262f'), plain(0.03, 0.05, 0.03, -0.01, 0.1, 0.06, '#26262f'), plain(0.24, 0.012, 0.18, 0.18, 0, 0.02, '#3f6f5a'), ...[0, 1, 2, 3].map((k) => plain(0.03 + (k % 2) * 0.02, 0.018, 0.03, 0.11 + k * 0.048, 0.012, -0.02 + (k % 2) * 0.06, k % 2 ? '#26262f' : '#c9a24e')), b(0.2, 0.02, 0.02, 0.18, 0, 0.17, '#b2433a', PLAIN), plain(0.1, 0.012, 0.012, 0.32, 0.003, 0.17, '#a3a3a8')] },

  loom: { name: 'Métier à tisser', ground: true, as: { d: 1.7, ink: '#33594a' }, make: (o) => f.loom(o.d, o.ink) },
  batten: { name: 'Battant du métier', ground: true, as: { d: 1.7 }, make: (o) => f.batten(o.d) },
  bobbins: { name: 'Bobines au mur', as: { cols: 8, rows: 4, inks: ['#6d7f58', '#8a9a5a', '#80617f', '#a8483c', '#c98f4a', '#35506e', '#8d8a92', '#e8dfcc', '#4a4652'] }, make: (o) => f.bobbins(o.cols, o.rows, o.inks) },
  blankets: { name: 'Couvertures pliées', ground: true, as: { w: 1.5, h: 1.9, cols: 3, rows: 5, gap: 0 }, make: (o) => f.blankets(o.w, o.h, o.cols, o.rows, o.gap) },
  bicycle: { name: 'Roue de vélo', as: { r: 0.33 }, make: (o) => f.bicycle(o.r) },
  tapes: { name: 'Cassettes', as: { n: 12 }, make: ({ n }) => Array.from({ length: n }, (_, k) => plain(0.017, 0.07, 0.11, (k - n / 2) * 0.019, 0, 0, ['#e8dfcc', '#35506e', '#a8432f', '#d9ab3f', '#26262f'][(k * 7) % 5])) },
  tub: { name: 'Bac en plastique', as: { w: 0.55, h: 0.32, d: 0.4, ink: '#b2433a' }, make: ({ w, h, d, ink }) => [plain(w, h, d, 0, 0, 0, ink), plain(w + 0.05, 0.03, d + 0.05, 0, h, 0, paler(ink, 0.12)), plain(w - 0.04, 0.006, d - 0.04, 0, h + 0.028, 0, '#4a2a2c'), ...[0, 1, 2].map((k) => piece(new THREE.SphereGeometry(0.1, 10, 7).translate((k - 1) * 0.16, h + 0.05, 0), PLAIN, ['#c98f4a', '#e8dfcc', '#6d7f58'][k]))] },
  tube: { name: 'Néon', as: { w: 1.3 }, make: ({ w }) => [plain(w, 0.05, 0.09, 0, 0.03, 0, '#e4ddcd'), piece(new THREE.CylinderGeometry(0.018, 0.018, w - 0.06, 8).rotateZ(Math.PI / 2), PLAIN, '#fff6df'), ...[-1, 1].map((s) => plain(0.01, 0.3, 0.01, s * w * 0.36, 0.08, 0, '#26262f'))] },

  coats: { name: 'Pile de manteaux', ground: true, as: { h: 0.75, inks: ['#59603f', '#35506e', '#7f3d43', '#8a7a5c', '#4a525a'] }, make: (o) => f.coats(o.h, o.inks) },
  doctorbag: { name: 'Trousse d’infirmière', as: { ink: '#5b3a30' }, make: (o) => f.doctorbag(o.ink) },
  plaster: { name: 'Sparadrap', as: { w: 0.26 }, make: ({ w }) => [-0.5, 0.5].map((t) => piece(box(w, 0.045, 0.006).rotateZ(t), PLAIN, '#e8c9a8')) },

  drums: { name: 'Batterie', ground: true, as: { covered: false }, make: (o) => f.drums(o.covered) },
  fryer: { name: 'Friteuse', as: {}, make: f.fryer },
  pans: { name: 'Poêles au mur', as: { n: 4 }, make: (o) => f.pans(o.n) },
  tortillas: { name: 'Galettes de maïs', as: { n: 9 }, make: (o) => f.tortillas(o.n) },
  sauces: { name: 'Sauces', as: {}, make: f.sauces },

  press: { name: 'Presse à bras', ground: true, as: { ink: '#33333d' }, make: (o) => f.press(o.ink) },
  inking: { name: 'Table à encrer', ground: true, as: {}, make: f.inking },
  blocks: { name: 'Blocs gravés', ground: true, as: { w: 1.2, h: 1.9, rows: 6 }, make: (o) => f.blocks(o.w, o.h, o.rows) },
  offcuts: { name: 'Panier de chutes', as: { r: 0.26 }, make: (o) => f.offcuts(o.r) },
  stairs: { name: 'Escalier', ground: true, as: { w: 1.7, h: 2.4, ink: PINE }, make: (o) => f.stairs(o.w, o.h, o.ink) },
  line: { name: 'Fil à sécher', as: { w: 1.6 }, make: (o) => f.line(o.w) },
  anglepoise: { name: 'Lampe de bureau', as: { ink: '#7f2b32' }, make: (o) => f.anglepoise(o.ink), glow: () => [0.165, 0.49, 0, 0.034] },
  tools: { name: 'Burins', as: {}, make: () => [plain(0.2, 0.05, 0.09, 0, 0, 0, '#8a6545'), ...[0, 1, 2, 3, 4].flatMap((k) => [piece(new THREE.SphereGeometry(0.017, 7, 5).translate(-0.07 + k * 0.035, 0.115, 0), PLAIN, k % 2 ? '#a5703f' : '#6b3b2a'), plain(0.006, 0.06, 0.006, -0.07 + k * 0.035, 0.05, 0, '#a3a3a8')])] },

  // He faces the wall to sort his letters
  postman: { name: 'Le facteur, de dos', ground: true, as: {}, make: () => {
    const cut = (ink, z, points) => piece(new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))).translate(0, 0, z), PLAIN, ink);
    return [
      cut('#333344', 0, [[-0.18, 0], [-0.23, 0.86], [0.2, 0.84], [0.22, 0.03], [0.05, 0], [0, 0.63], [-0.04, 0.02]]),
      cut('#bd8062', 0.01, [[-0.03, 1.33], [-0.06, 1.64], [0.19, 1.63], [0.21, 1.48], [0.25, 1.41], [0.17, 1.4], [0.12, 1.3]]),
      cut('#685850', 0.02, [[-0.06, 1.38], [-0.1, 1.59], [0.17, 1.59], [0.12, 1.47], [0.05, 1.47], [0.04, 1.38]]),
      cut('#293e58', 0.03, [[-0.09, 1.51], [-0.15, 1.67], [0.04, 1.73], [0.23, 1.66], [0.2, 1.59], [0.34, 1.51]]),
      cut('#415573', 0.04, [[-0.24, 0.66], [-0.3, 1.16], [-0.23, 1.31], [-0.02, 1.4], [0.22, 1.31], [0.34, 1.1], [0.43, 0.83], [0.28, 0.78], [0.22, 0.66]]),
      cut('#263951', 0.05, [[-0.33, 0.82], [-0.31, 1.21], [-0.22, 1.29], [-0.14, 1.12], [-0.19, 0.79]]),
      cut('#73312e', 0.06, [[-0.24, 1.31], [-0.18, 1.33], [0.25, 0.78], [0.18, 0.74]]),
      plain(0.36, 0.24, 0.11, 0.17, 0.6, 0.11, '#ae4238'), plain(0.37, 0.1, 0.12, 0.17, 0.76, 0.12, '#c45441'),
    ];
  } },
};

const RAD = Math.PI / 180;
// The measures of one thing: what rooms.json says, over what its kind says
export const measures = (it) => ({ ...KINDS[it.what].as, ...it });
export const artOf = (it) => KINDS[it.what].art ?? (it.what === 'drawing' ? it.art : null);

// One thing of rooms.json, around its foot. The same id always gives the same books in the same order.
export function shape(it) {
  const kind = KINDS[it.what];
  const o = measures(it);
  f.reseed([...it.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 65521, 7));
  const art = artOf(it);
  return {
    drawn: art && f.flat(art, o.w, 0, 0, 0, { tilt: (o.tilt || 0) * RAD, u: o.u, on: o.stands ? 'floor' : 'wall' }), // it leans about its middle
    pieces: art ? [] : kind.make(o),
    glow: kind.glow?.(o),
  };
}
// Its place in the room, for an object of three
export function stand(object, it) {
  object.position.set(...it.at);
  object.rotation.set(0, (it.turn || 0) * RAD, artOf(it) ? 0 : (it.tilt || 0) * RAD);
  object.updateMatrix();
  return object;
}
