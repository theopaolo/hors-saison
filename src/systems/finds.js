import { localise } from '../language.js';
import { POINTS } from '../points.js';
import * as THREE from 'three';
import { fromMap } from '../world/island.js';
import { createCutout } from '../world/paint.js';

export const FAMILIES = { rivage: 'Rivage', lande: 'Lande', gardiens: 'Gardiens' };

// given: somebody hands it to you, it does not lie about. Art comes from src/art/objet-<id>. "map" is in the units of Lossay's map.
export const FINDS = [
  { id: 'verre', family: 'rivage', name: 'Verre de mer', sand: true, map: [377, 282], text: 'Chez nous, l’épicier rachetait les bouteilles vides. C’est comme ça que je me payais le cinéma.' },
  { id: 'coquillage', family: 'rivage', name: 'Buccin', sand: true, map: [396, 280], text: 'J’en avais un pareil sur ma table de nuit. Quand je le collais à mon oreille, j’entendais mes parents dans la cuisine.' },
  { id: 'flotteur', family: 'rivage', name: 'Flotteur en verre', map: [620, 537], text: 'J’ai cru que c’était une bouteille. J’ai même cherché le message.' },
  { id: 'plume', family: 'rivage', name: 'Plume de macareux', map: [208, 315], text: 'Dans le guide de l’école, quelqu’un a ajouté "sauf quatre" à côté de "départ en août".' },
  { id: 'bruyere', family: 'lande', name: 'Bruyère blanche', map: [562, 331], text: 'Un brin de bruyère, ça tient dans une enveloppe. Le règlement de l’hôpital ne parle que des bouquets.' },
  { id: 'laine', family: 'lande', name: 'Flocon de laine', map: [529, 447], text: 'Dans la boîte à gants, il y a une moufle d’Ishbel. Je reconnais la laine qui a servi à repriser le pouce.' },
  { id: 'ammonite', family: 'lande', name: 'Ammonite', map: [486, 268], text: 'Pour les quatre de Kilmoran. Il faudra leur prêter la loupe en même temps.' },
  { id: 'chardon', family: 'lande', name: 'Chardon', map: [604, 506], text: 'Je croyais avoir retiré toutes les épines de mon mouchoir. J’ai trouvé la dernière en me mouchant.' },
  { id: 'billet', given: true, family: 'gardiens', name: 'Billet de ferry', map: [836, 404], text: 'J’avais demandé un aller-retour. La femme du bateau m’a dit qu’on verrait ça au printemps.' },
  { id: 'cle', family: 'gardiens', name: 'Clé du local', map: [207, 321], text: 'Au dos de l’étiquette, "double chez Effie". En dessous, "frapper deux fois".' },
  { id: 'compas', family: 'gardiens', name: 'Compas de poche', map: [286.01, 393.85], text: 'J’ai trouvé ce compas au pied d’une tombe sans nom. Au dos, il y a un G, et peut-être un D. L’herbe a poussé tout autour, mais le verre est bien propre.' },
  { id: 'lentille', family: 'gardiens', name: 'Éclat de lentille', map: [201, 320], text: 'Le gardien en a toute une caisse à distribuer avant de partir. Il en a mis un de côté pour Catriona.' },
];

localise({ FAMILIES, FINDS });

// The cards added in the atelier choose their own drawing
export const TO_FIND = [...FINDS.map((f) => ({ ...f, art: `objet-${f.id}` })), ...POINTS.filter((p) => p.kind === 'carte')];

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,244,205,0.95)');
  g.addColorStop(0.4, 'rgba(255,226,150,0.35)');
  g.addColorStop(1, 'rgba(255,220,140,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFinds(scene, world, settle) {
  // The nearest spot you can walk to. Things from the shore stay on the sand.
  function spot({ id, map, sand, kind }, road = 3.6) {
    const ok = (y, x, z) => y > 0.6 && world.getTerrainNormal(x, z).y > 0.82 && world.queryRoad(x, z).dist > road && !world.solids.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + 1) && (!sand || world.coverAt(x, z).sand > 0.5);
    const [x, z] = settle(...fromMap(...map), ok, 90);
    const y = world.getTerrainHeight(x, z);
    if (!ok(y, x, z)) console.warn(`Find "${id}" sits where nobody can walk`);
    if (kind) { // trodden earth around it, or the grass would hide a kettle
      world.mow(x, z, 3);
      world.bare(x, z, 2.8, 0.62);
    }
    return new THREE.Vector3(x, y, z);
  }
  const glowMat = new THREE.SpriteMaterial({ map: glowTexture(), depthWrite: false, fog: false, polygonOffset: true, polygonOffsetUnits: 4000 }); // behind the thing, not over it
  const items = TO_FIND.map((data) => {
    const mesh = createCutout(data.art, 0.8);
    const glow = new THREE.Sprite(glowMat);
    mesh.visible = glow.visible = !data.given;
    scene.add(mesh, glow);
    return { ...data, mesh, glow, found: false, position: spot(data) };
  });
  // What the atelier has put there to be looked at, with a drawing or without
  const looks = POINTS.filter((p) => p.kind === 'regard' || p.kind === 'objet').map(({ id, map, text, art, size }) => {
    const position = spot({ id, map, kind: art }, art ? 3.6 : 0);
    if (art) {
      const mesh = createCutout(art, size);
      mesh.position.copy(position);
      scene.add(mesh);
    }
    return { id, text, position, lift: art ? size + 0.5 : 1.2, reach: 3 };
  });

  function update(elapsed) {
    items.forEach((it, i) => {
      if (it.found) return;
      const lift = 0.06 + Math.sin(elapsed * 1.7 + i) * 0.03;
      it.mesh.position.set(it.position.x, it.position.y + lift, it.position.z);
      it.glow.position.set(it.position.x, it.position.y + lift + 0.35, it.position.z);
      it.glow.scale.setScalar(1.55 + Math.sin(elapsed * 2.6 + i * 1.7) * 0.2);
    });
  }

  function take(item) {
    item.found = true;
    item.mesh.visible = item.glow.visible = false;
  }

  // Back where it was, lying on the ground this time, and nobody's to pick up
  function putBack(id) {
    const { mesh, art, position } = items.find((it) => it.id === id);
    mesh.show(art);
    mesh.scale.multiplyScalar(0.45);
    mesh.position.copy(position);
    mesh.visible = true;
  }

  const nearest = (pos, radius) => items.find((it) => !it.found && !it.given && Math.hypot(pos.x - it.position.x, pos.z - it.position.z) < radius);

  return { items, looks, update, take, putBack, nearest };
}
