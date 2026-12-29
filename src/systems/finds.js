import { localise } from '../language.js';
import * as THREE from 'three';
import { fromMap } from '../world/island.js';
import { createCutout } from '../world/paint.js';

export const FAMILIES = { rivage: 'Rivage', lande: 'Lande', gardiens: 'Gardiens' };

// Art comes from src/art/objet-<id>. "map" is in the units of Lossay's map.
export const FINDS = [
  { id: 'verre', family: 'rivage', name: 'Verre de mer', sand: true, map: [377, 282], text: 'Chez nous, l’épicier donnait trois pence par bouteille. Avec dix bouteilles, on se payait le cinéma.' },
  { id: 'coquillage', family: 'rivage', name: 'Buccin', sand: true, map: [396, 280], text: 'J’en avais un pareil sur ma table de nuit. Le soir, dedans, j’entendais mes parents dans la cuisine.' },
  { id: 'flotteur', family: 'rivage', name: 'Flotteur en verre', map: [843, 408], text: 'Iain m’en a demandé deux livres. C’est moi qui l’ai trouvé.' },
  { id: 'plume', family: 'rivage', name: 'Plume de macareux', map: [208, 315], text: 'Dans le guide de l’école, à côté de « départ en août », une petite main a ajouté « sauf quatre ».' },
  { id: 'bruyere', family: 'lande', name: 'Bruyère blanche', map: [562, 331], text: 'Ça tient dans une enveloppe. Le règlement de l’hôpital ne parle que des bouquets.' },
  { id: 'laine', family: 'lande', name: 'Flocon de laine', map: [529, 447], text: 'Dans la boîte à gants, une moufle d’Ishbel. Le pouce a été repris avec la même laine.' },
  { id: 'ammonite', family: 'lande', name: 'Ammonite', map: [486, 268], text: 'Pour les quatre de Kilmoran. Il faudra leur prêter la loupe en même temps.' },
  { id: 'chardon', family: 'lande', name: 'Chardon', map: [604, 506], text: 'J’ai retiré trois épines de mon mouchoir. La quatrième, je l’ai trouvée en me mouchant.' },
  { id: 'billet', family: 'gardiens', name: 'Billet de ferry', map: [836, 404], text: 'J’avais demandé un aller-retour. Au guichet, la dame m’a dit qu’on verrait ça en avril.' },
  { id: 'cle', family: 'gardiens', name: 'Clé du local', map: [207, 321], text: 'Au dos de l’étiquette, « double chez Effie ». En dessous, « frapper deux fois ».' },
  { id: 'compas', family: 'gardiens', name: 'Compas de poche', map: [296, 397], text: 'Au pied d’une tombe sans nom. Au dos du boîtier, un D peut-être, et un G, bien net.' },
  { id: 'lentille', family: 'gardiens', name: 'Éclat de lentille', map: [201, 320], text: 'Le gardien en a toute une caisse à distribuer avant le 31 mars. Il en a mis un de côté pour Catriona.' },
];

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
  const glowMat = new THREE.SpriteMaterial({ map: glowTexture(), depthWrite: false, fog: false, polygonOffset: true, polygonOffsetUnits: 4000 }); // behind the thing, not over it
  const items = FINDS.map((data) => {
    // The nearest spot you can walk to. Things from the shore stay on the sand.
    const ok = (y, x, z) => y > 0.6 && world.getTerrainNormal(x, z).y > 0.82 && world.queryRoad(x, z).dist > 3.6 && !world.solids.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + 1) && (!data.sand || world.coverAt(x, z).sand > 0.5);
    const [x, z] = settle(...fromMap(...data.map), ok, 90);
    const y = world.getTerrainHeight(x, z);
    if (!ok(y, x, z)) console.warn(`Find "${data.id}" sits where nobody can walk`);
    const mesh = createCutout(`objet-${data.id}`, 0.8);
    const glow = new THREE.Sprite(glowMat);
    scene.add(mesh, glow);
    return { ...data, mesh, glow, found: false, position: new THREE.Vector3(x, y, z) };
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

  const nearest = (pos, radius) => items.find((it) => !it.found && Math.hypot(pos.x - it.position.x, pos.z - it.position.z) < radius);

  return { items, update, take, nearest };
}

localise({ FAMILIES, FINDS });
