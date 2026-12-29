#!/usr/bin/env python3
"""Build the Stone Librande-inspired One-Page Game Design Document for Hors-saison.

Outputs:
  - output/gdd/hors-saison-one-page.html  (self-contained printable A3 landscape HTML)
  - output/pdf/Hors-saison-one-page-GDD.pdf  (single-page A3 landscape PDF)
  - output/gdd/hors-saison-one-page.png   (2x high-resolution PNG for inspection/sharing)
"""
from __future__ import annotations

import base64
import html
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "src" / "art"
FONTS = ROOT / "src" / "fonts"
ROADS_JSON = ROOT / "src" / "island" / "roads.json"

OUT_HTML = ROOT / "output" / "gdd" / "hors-saison-one-page.html"
OUT_PNG = ROOT / "output" / "gdd" / "hors-saison-one-page.png"
OUT_PDF = ROOT / "output" / "pdf" / "Hors-saison-one-page-GDD.pdf"

# Exact map projection from src/ui/map.js & src/world/island.js
VIEW_U, VIEW_V, VIEW_W, VIEW_H = 60.0, 95.0, 840.0, 530.0


def b64_uri(path: Path, mime: str) -> str:
    data = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{data}"


def world_to_svg(x: float, z: float) -> tuple[float, float]:
    return (x / 5.0 + 480.0 - VIEW_U, z / 5.0 + 360.0 - VIEW_V)


def map_to_svg(u: float, v: float) -> tuple[float, float]:
    return (u - VIEW_U, v - VIEW_V)


def fmt_pts(pts: list[tuple[float, float]], step: int = 1) -> str:
    sampled = pts[::step]
    if sampled[-1] != pts[-1]:
        sampled.append(pts[-1])
    return " ".join(f"{x:.1f},{y:.1f}" for x, y in sampled)


def build_map_svg(art: dict[str, str]) -> str:
    roads = json.loads(ROADS_JSON.read_text(encoding="utf-8"))
    rx, rz = roads["x"], roads["z"]

    # Footpaths (6)
    trail_paths = []
    for path in roads["paths"]:
        pts = [world_to_svg(p[0], p[1]) for p in path]
        trail_paths.append(
            f'<polyline points="{fmt_pts(pts, 2)}" fill="none" stroke="#efe6cf" '
            f'stroke-width="1.6" stroke-dasharray="1 4.2" stroke-linecap="round" opacity="0.86"/>'
        )

    # Single-track roads (13 runs)
    road_under = []
    road_over = []
    for run in roads["runs"]:
        pts = [world_to_svg(rx[i], rz[i]) for i in run]
        pstr = fmt_pts(pts, 2)
        road_under.append(
            f'<polyline points="{pstr}" fill="none" stroke="#132c35" '
            f'stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.72"/>'
        )
        road_over.append(
            f'<polyline points="{pstr}" fill="none" stroke="#f5eedc" '
            f'stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'
        )

    # Passing places (40 diamonds)
    bays_svg = []
    for i in roads["bays"]:
        x, y = world_to_svg(rx[i], rz[i])
        r = 3.1
        bays_svg.append(
            f'<polygon points="{x:.1f},{y-r:.1f} {x+r:.1f},{y:.1f} {x:.1f},{y+r:.1f} {x-r:.1f},{y:.1f}" '
            f'fill="#fff9eb" stroke="#17414a" stroke-width="0.9"/>'
        )

    # Postman counter-clockwise chevrons along the main loop
    loop = roads["loop"]
    postman_arrows = []
    for frac in (0.09, 0.24, 0.42, 0.61, 0.78, 0.91):
        idx = int(frac * len(loop)) % len(loop)
        nxt = (idx - 4) % len(loop)
        x1, y1 = world_to_svg(rx[loop[idx]], rz[loop[idx]])
        x2, y2 = world_to_svg(rx[loop[nxt]], rz[loop[nxt]])
        ang = math.degrees(math.atan2(y2 - y1, x2 - x1))
        postman_arrows.append(
            f'<g transform="translate({x1:.1f},{y1:.1f}) rotate({ang:.1f})">'
            f'<path d="M-4,-3.2 L3.5,0 L-4,3.2" fill="none" stroke="#ffb347" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>'
            f"</g>"
        )

    # 12 Finds (3 families)
    finds = [
        ("verre", "rivage", 377, 282),
        ("coquillage", "rivage", 396, 280),
        ("flotteur", "rivage", 843, 408),
        ("plume", "rivage", 208, 315),
        ("bruyere", "lande", 562, 331),
        ("laine", "lande", 529, 447),
        ("ammonite", "lande", 486, 268),
        ("chardon", "lande", 604, 506),
        ("billet", "gardiens", 836, 404),
        ("cle", "gardiens", 207, 321),
        ("compas", "gardiens", 296, 397),
        ("lentille", "gardiens", 201, 320),
    ]
    fam_color = {"rivage": "#7ad1c8", "lande": "#d7b35e", "gardiens": "#f28e4b"}
    finds_svg = []
    for _fid, fam, u, v in finds:
        x, y = map_to_svg(u, v)
        finds_svg.append(
            f'<circle cx="{x:.1f}" cy="{y:.1f}" r="2.8" fill="{fam_color[fam]}" stroke="#132c35" stroke-width="0.9"/>'
        )

    # Sightline from Rubha an Iar (Effie/Lighthouse) to Sgeir Dhubh (le Voisin)
    lx, ly = map_to_svg(204, 317.5)
    vx, vy = map_to_svg(106, 296)
    sightline = (
        f'<line x1="{lx:.1f}" y1="{ly:.1f}" x2="{vx:.1f}" y2="{vy:.1f}" '
        f'stroke="#ffb347" stroke-width="1.9" stroke-dasharray="5 4" opacity="0.95"/>'
        f'<circle cx="{vx:.1f}" cy="{vy:.1f}" r="16" fill="url(#voisinGlow)"/>'
        f'<circle cx="{vx:.1f}" cy="{vy:.1f}" r="4.0" fill="#ffe69e" stroke="#c45a10" stroke-width="1.2"/>'
    )

    # Ishbel's hand-drawn orange pencil circles around the 3 main readers
    def pencil_ring(u: float, v: float, phase: float) -> str:
        cx, cy = map_to_svg(u, v)
        pts = []
        a = 0.0
        while a < 11.8:
            r = 1.0 + math.sin(a * 1.7 + phase) * 0.06 + a * 0.01
            pts.append((cx + math.cos(a - 2.0) * 16.0 * r, cy + math.sin(a - 2.0) * 13.5 * r))
            a += 0.25
        return (
            f'<polyline points="{fmt_pts(pts)}" fill="none" stroke="#ff7a4d" '
            f'stroke-width="1.8" stroke-linecap="round" opacity="0.95"/>'
        )

    rings = "".join([
        pencil_ring(846, 412, 0.0),  # Iain
        pencil_ring(528, 462, 1.1),  # Calum
        pencil_ring(212, 322, 2.2),  # Effie
    ])

    # 12 Dual-name places tuned with zero overlap and clean water breathing room
    # (id, u, v, official, local, box_x, box_y, bw, accent, badge, subnote)
    places = [
        ("voisin", 106, 296, "Sgeir Dhubh", "le Voisin", 14, 234, 134, "#c45a10", "☼", "Lueur 23h10–23h14 · 4→5 min"),
        ("lampe", 212, 322, "Rubha an Iar", "la Dernière Lampe", 14, 332, 148, "#97352f", "● ⌂ ★", "Effie · Phare 1889 · 4 macareux"),
        ("compagnie", 292, 392, "Chapel (ruin)", "la Compagnie tranquille", 122, 418, 166, "#97352f", "⚑", "Mari d'Effie · Lunettes · Compas DG"),
        ("vaches", 385, 290, "Tràigh Bhàn", "le Dimanche des vaches", 184, 148, 174, "#2b6b78", "⚑", "Plage Roy · Banc ×8 · Balle · Baleine 58"),
        ("arret", 478, 262, "Standing stones", "l’Arrêt de bus", 374, 88, 144, "#6d5841", "✦", "Menhirs · Ammonite · Horaire 1989"),
        ("sorti", 488, 350, "House (ruin)", "Toujours sorti", 322, 372, 126, "#6d5841", "✉", "Boîte D. Gillies · Soucoupe"),
        ("bouilloire", 566, 338, "Bealach na Gaoithe", "la Bouilloire", 464, 184, 152, "#5c6f3e", "★ ✦", "Col 318 m · Station météo · Bruyère"),
        ("mile", 700, 262, "Forestry plantation", "le Mile noir", 674, 114, 148, "#395c48", "▲", "Épicéas (600 m) · Cassette Iain"),
        ("allume", 792, 372, "Kilmoran", "C’est allumé", 686, 206, 138, "#6e4e73", "⌂", "Librairie d'Una (vide avr.)"),
        ("attente", 846, 412, "Lossay Pier", "l’Attente", 654, 378, 172, "#2b6b78", "● ⌂ ⚑", "Iain · Catriona · Ferry · Sifflet · Torche"),
        ("barrieres", 528, 462, "Glen Ardal", "Trop de barrières", 412, 468, 170, "#5c6f3e", "● ⌂ ★", "Calum & Roy · Boîte postale · Agneaux"),
        ("bureau", 606, 512, "Telephone", "le Bureau des moutons", 622, 468, 174, "#7d5a3a", "☎", "Appel continent (cinéma) · Chardon"),
    ]

    markers_svg = []
    labels_svg = []
    for pid, u, v, official, local, bx, by, bw, accent, badge, subnote in places:
        px, py = map_to_svg(u, v)
        bh = 41
        ax = min(max(px, bx + 10), bx + bw - 10)
        ay = min(max(py, by + 6), by + bh - 6)
        labels_svg.append(
            f'<line x1="{px:.1f}" y1="{py:.1f}" x2="{ax:.1f}" y2="{ay:.1f}" '
            f'stroke="#fbf0d8" stroke-width="1.4" opacity="0.9"/>'
        )
        markers_svg.append(
            f'<circle cx="{px:.1f}" cy="{py:.1f}" r="4.6" fill="{accent}" stroke="#fbf0d8" stroke-width="1.6"/>'
        )
        labels_svg.append(
            f'<g class="map-tag" data-place="{pid}">'
            f'<rect x="{bx:.1f}" y="{by:.1f}" width="{bw:.1f}" height="{bh}" rx="4" '
            f'fill="#fbf0d8" fill-opacity="0.94" stroke="{accent}" stroke-width="1.25"/>'
            f'<rect x="{bx:.1f}" y="{by:.1f}" width="4" height="{bh}" rx="1.5" fill="{accent}"/>'
            f'<text x="{bx+9:.1f}" y="{by+12.5:.1f}" font-family="Cabin, sans-serif" font-size="7.5" '
            f'font-weight="700" fill="#5e5968" letter-spacing="0.2">{html.escape(official.upper())}</text>'
            f'<text x="{bx+bw-6:.1f}" y="{by+12.5:.1f}" text-anchor="end" font-family="Cabin, sans-serif" '
            f'font-size="8.1" font-weight="700" fill="{accent}">{html.escape(badge)}</text>'
            f'<text x="{bx+9:.1f}" y="{by+28:.1f}" font-family="Reenie Beanie, cursive" font-size="18.2" '
            f'fill="#1f2530">{html.escape(local)}</text>'
            f'<text x="{bx+9:.1f}" y="{by+37.2:.1f}" font-family="Cabin, sans-serif" font-size="7.3" '
            f'fill="#4b4757">{html.escape(subnote)}</text>'
            f"</g>"
        )

    # Van stamp on the road out of Kilmoran
    vx_van, vy_van = map_to_svg(758, 364)
    van_stamp = (
        f'<image href="{art["carte-van"]}" x="{vx_van-17:.1f}" y="{vy_van-18:.1f}" width="34" height="24"/>'
    )

    # Compact legend in top-left open sea
    legend = """
    <g transform="translate(14,12)">
      <rect width="174" height="124" rx="5" fill="#102d35" fill-opacity="0.88" stroke="#85a7ad" stroke-width="0.9"/>
      <text x="9" y="15" font-family="Cabin, sans-serif" font-size="8.5" font-weight="700" fill="#fbf0d8" letter-spacing="0.8">LÉGENDE DU RÉSEAU</text>
      <line x1="9" y1="21" x2="165" y2="21" stroke="#4f7a82" stroke-width="0.7"/>
      <line x1="10" y1="32" x2="32" y2="32" stroke="#f5eedc" stroke-width="2.6" stroke-linecap="round"/>
      <text x="39" y="35" font-family="Cabin, sans-serif" font-size="8" fill="#e8e2d0">Route à 1 voie (13 tronçons)</text>
      <polygon points="16,42 19.5,45.5 16,49 12.5,45.5" fill="#fff9eb" stroke="#17414a" stroke-width="0.9"/>
      <path d="M25,42.5 L31,45.5 L25,48.5" fill="none" stroke="#ffb347" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="39" y="48.5" font-family="Cabin, sans-serif" font-size="8" fill="#e8e2d0">40 passing places · facteur ↺</text>
      <line x1="10" y1="59" x2="32" y2="59" stroke="#efe6cf" stroke-width="1.6" stroke-dasharray="1 4"/>
      <text x="39" y="62" font-family="Cabin, sans-serif" font-size="8" fill="#e8e2d0">6 sentiers pédestres</text>
      <circle cx="21" cy="73" r="6" fill="none" stroke="#ff7a4d" stroke-width="1.7"/>
      <text x="39" y="76" font-family="Cabin, sans-serif" font-size="8" fill="#e8e2d0">● 3 lecteurs encerclés (Ishbel)</text>
      <text x="10" y="90" font-family="Cabin, sans-serif" font-size="8.4" fill="#ffb347" font-weight="700">⌂ ★ ⚑</text>
      <text x="45" y="90" font-family="Cabin, sans-serif" font-size="8" fill="#e8e2d0">4 intérieurs · 3 lectures · 4 perdus</text>
      <circle cx="14" cy="103" r="3" fill="#7ad1c8"/><circle cx="23" cy="103" r="3" fill="#d7b35e"/><circle cx="32" cy="103" r="3" fill="#f28e4b"/>
      <text x="42" y="106" font-family="Cabin, sans-serif" font-size="8" fill="#e8e2d0">12 trouvailles (Riv./Land./Gard.)</text>
      <text x="9" y="118.5" font-family="Cabin, sans-serif" font-size="7.3" fill="#9fc2c8">Carte réécrite à la main dès qu'un lieu est nommé</text>
    </g>
    """

    # Compass + scale in top-right sea
    compass = """
    <g transform="translate(764,12)">
      <rect width="62" height="58" rx="4" fill="#102d35" fill-opacity="0.82" stroke="#6c9198" stroke-width="0.8"/>
      <path d="M31,12 L35,25 L31,22 L27,25 Z" fill="#fbf0d8"/>
      <path d="M31,37 L34,25 L31,28 L28,25 Z" fill="#6f9aa2"/>
      <text x="31" y="10" text-anchor="middle" font-family="Cabin, sans-serif" font-size="7.5" font-weight="700" fill="#fbf0d8">N</text>
      <line x1="11" y1="45" x2="51" y2="45" stroke="#fbf0d8" stroke-width="1.2"/>
      <line x1="11" y1="42" x2="11" y2="48" stroke="#fbf0d8" stroke-width="1.2"/>
      <line x1="51" y1="42" x2="51" y2="48" stroke="#fbf0d8" stroke-width="1.2"/>
      <text x="31" y="54.5" text-anchor="middle" font-family="Cabin, sans-serif" font-size="7.2" fill="#d9e6e8">~1 km</text>
    </g>
    """

    # Bottom-left sea callout: Dual-name transformation rule
    dual_rule = """
    <g transform="translate(14,476)">
      <rect width="234" height="42" rx="4" fill="#102d35" fill-opacity="0.88" stroke="#85a7ad" stroke-width="0.85"/>
      <text x="9" y="13.5" font-family="Cabin, sans-serif" font-size="7.8" font-weight="700" fill="#ffb347" letter-spacing="0.4">MÉCANIQUE DE CARTE · DOUBLE NOM</text>
      <text x="9" y="25.5" font-family="Cabin, sans-serif" font-size="7.6" fill="#e8e2d0">Nom officiel (visiteur) → nom local écrit à la main</text>
      <text x="9" y="36.5" font-family="Cabin, sans-serif" font-size="7.6" fill="#b7d2d6">dès qu'un habitant le prononce en conversation.</text>
    </g>
    """

    return f"""
    <svg class="island-svg" viewBox="0 0 {int(VIEW_W)} {int(VIEW_H)}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Carte système annotée de l'île de Lossay">
      <defs>
        <radialGradient id="voisinGlow">
          <stop offset="0%" stop-color="#ffe599" stop-opacity="0.95"/>
          <stop offset="45%" stop-color="#ff9933" stop-opacity="0.48"/>
          <stop offset="100%" stop-color="#ff9933" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <image href="{art["ui-ile"]}" x="0" y="0" width="{int(VIEW_W)}" height="{int(VIEW_H)}" preserveAspectRatio="none"/>
      <g class="layer-trails">{"".join(trail_paths)}</g>
      <g class="layer-roads">{"".join(road_under)}{"".join(road_over)}</g>
      <g class="layer-bays">{"".join(bays_svg)}{"".join(postman_arrows)}</g>
      <g class="layer-voisin">{sightline}</g>
      <g class="layer-finds">{"".join(finds_svg)}</g>
      <g class="layer-rings">{rings}</g>
      {van_stamp}
      <g class="layer-markers">{"".join(markers_svg)}</g>
      <g class="layer-labels">{"".join(labels_svg)}</g>
      {legend}
      {compass}
      {dual_rule}
    </svg>
    """


def build_loops_svg() -> str:
    return """
    <svg class="loops-svg" viewBox="0 0 664 162" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Diagramme des trois boucles de jeu imbriquées">
      <defs>
        <marker id="arrDark" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0,1 L7,4 L0,7 Z" fill="#17414a"/>
        </marker>
        <marker id="arrMoss" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0,1 L7,4 L0,7 Z" fill="#5c6f3e"/>
        </marker>
        <marker id="arrOrange" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M0,1 L7,4 L0,7 Z" fill="#c45a10"/>
        </marker>
      </defs>

      <!-- MACRO OUTER BAND -->
      <rect x="2" y="3" width="660" height="156" rx="8" fill="#efe6cf" stroke="#17414a" stroke-width="1.2" stroke-dasharray="4 3"/>
      <text x="12" y="18.5" font-family="Cabin, sans-serif" font-size="8.2" font-weight="700" fill="#17414a" letter-spacing="0.55">MACRO · SAISONS &amp; APPARTENANCE (OCT. → AVR. · 3 À 6 JOURNÉES)</text>
      <text x="652" y="19.5" text-anchor="end" font-family="Reenie Beanie, cursive" font-size="16" fill="#97352f">Visiteur → Habitué → D'ici / Relève</text>

      <!-- BOX 1: MICRO LOOP (ROUTE) -->
      <rect x="11" y="27" width="198" height="102" rx="6" fill="#fbf6e9" stroke="#2b6b78" stroke-width="1.45"/>
      <rect x="11" y="27" width="198" height="20" rx="5" fill="#2b6b78"/>
      <text x="19" y="40.5" font-family="Cabin, sans-serif" font-size="8.7" font-weight="700" fill="#fbf0d8">1. MICRO · ROUTE &amp; HALTE</text>
      <text x="19" y="59" font-family="Cabin, sans-serif" font-size="8.3" fill="#2c2936">• Conduire ~40 km/h (2e accroche)</text>
      <text x="19" y="71.5" font-family="Cabin, sans-serif" font-size="8.3" fill="#2c2936">• Croiser facteur / moutons / vitre</text>
      <text x="19" y="84" font-family="Cabin, sans-serif" font-size="8.3" fill="#2c2936">• Descendre : regards, 12 trouvailles</text>
      <text x="19" y="96.5" font-family="Cabin, sans-serif" font-size="8.3" fill="#2c2936">• S'asseoir (×8 temps) · Photo (12/s)</text>
      <text x="110" y="118.5" text-anchor="middle" font-family="Reenie Beanie, cursive" font-size="15.2" fill="#2b6b78">Repères appris → moins de carte</text>

      <!-- BOX 2: MESO LOOP (TOURNEE) -->
      <rect x="233" y="27" width="202" height="102" rx="6" fill="#fbf6e9" stroke="#5c6f3e" stroke-width="1.45"/>
      <rect x="233" y="27" width="202" height="20" rx="5" fill="#5c6f3e"/>
      <text x="241" y="40.5" font-family="Cabin, sans-serif" font-size="8.7" font-weight="700" fill="#fbf0d8">2. MÉSO · TOURNÉE &amp; LIENS</text>
      <text x="241" y="59" font-family="Cabin, sans-serif" font-size="8.3" fill="#2c2936">• Lire fiches d'Ishbel + feuilleter rayon</text>
      <text x="241" y="71.5" font-family="Cabin, sans-serif" font-size="8.3" fill="#2c2936">• Prêter (9 livres) / Scènes de janvier</text>
      <text x="241" y="84" font-family="Cabin, sans-serif" font-size="8.3" fill="#2c2936">• Rendre 4 perdus · Entrer 4 intérieurs</text>
      <text x="241" y="96.5" font-family="Cabin, sans-serif" font-size="8.3" fill="#2c2936">• Apprendre noms locaux → carte</text>
      <text x="334" y="118.5" text-anchor="middle" font-family="Reenie Beanie, cursive" font-size="15.2" fill="#5c6f3e">Papiers glissés + 10 cadeaux gagnés</text>

      <!-- BOX 3: EVENING / VAN / MAIL -->
      <rect x="459" y="27" width="194" height="102" rx="6" fill="#fbf6e9" stroke="#97352f" stroke-width="1.45"/>
      <rect x="459" y="27" width="194" height="20" rx="5" fill="#97352f"/>
      <text x="467" y="40.5" font-family="Cabin, sans-serif" font-size="8.7" font-weight="700" fill="#fbf0d8">3. SOIR · VAN, LETTRE &amp; NUIT</text>
      <text x="467" y="59" font-family="Cabin, sans-serif" font-size="8.3" fill="#2c2936">• Ranger cadeaux (13 spots) + photo</text>
      <text x="467" y="71.5" font-family="Cabin, sans-serif" font-size="8.3" fill="#2c2936">• Bouilloire (lait?) · Lampe fenêtre</text>
      <text x="467" y="84" font-family="Cabin, sans-serif" font-size="8.3" fill="#2c2936">• Poster à Ishbel (liste/photo/bruyère)</text>
      <text x="467" y="96.5" font-family="Cabin, sans-serif" font-size="8.3" fill="#2c2936">• Dormir → prochaine saison / Fin</text>
      <text x="556" y="118.5" text-anchor="middle" font-family="Reenie Beanie, cursive" font-size="15.2" fill="#97352f">Le monde retient chaque geste</text>

      <!-- CONNECTING ARROWS -->
      <line x1="209" y1="68" x2="230" y2="68" stroke="#17414a" stroke-width="1.8" marker-end="url(#arrDark)"/>
      <line x1="435" y1="68" x2="456" y2="68" stroke="#5c6f3e" stroke-width="1.8" marker-end="url(#arrMoss)"/>

      <!-- Return feedback loop along bottom -->
      <path d="M556,129 L556,147 L110,147 L110,132" fill="none" stroke="#c45a10" stroke-width="1.75" marker-end="url(#arrOrange)"/>
      <rect x="212" y="138" width="246" height="16" rx="3" fill="#fbf0d8" stroke="#c45a10" stroke-width="0.9"/>
      <text x="335" y="148.5" text-anchor="middle" font-family="Cabin, sans-serif" font-size="7.9" font-weight="700" fill="#c45a10">
        ÉCHOS : Réponse d'Ishbel · Retours livres · Météo/Saison modifiée
      </text>
    </svg>
    """


def build_html() -> str:
    art_names = [
        "ui-ile", "carte-van",
        "portrait-iain", "portrait-calum", "portrait-effie", "portrait-una", "portrait-catriona",
        "chien-assis", "ui-sacoche", "ui-carte", "ui-fiches", "ui-carnet", "ui-photo",
        "chambre-cles", "objet-billet", "cadeau-lampe-allumee", "objet-bruyere", "ui-thermos",
    ]
    art = {name: b64_uri(ART / f"{name}.webp", "image/webp") for name in art_names}
    font_cabin = b64_uri(FONTS / "cabin.woff2", "font/woff2")
    font_cabin_it = b64_uri(FONTS / "cabin-italic.woff2", "font/woff2")
    font_hand = b64_uri(FONTS / "reenie-beanie.woff2", "font/woff2")

    map_svg = build_map_svg(art)
    loops_svg = build_loops_svg()

    return f"""<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Hors-saison — One-Page Game Design Document</title>
<style>
  @font-face {{
    font-family: Cabin;
    src: url("{font_cabin}") format("woff2");
    font-weight: 400 700;
    font-style: normal;
  }}
  @font-face {{
    font-family: Cabin;
    src: url("{font_cabin_it}") format("woff2");
    font-weight: 400 700;
    font-style: italic;
  }}
  @font-face {{
    font-family: "Reenie Beanie";
    src: url("{font_hand}") format("woff2");
    font-weight: 400;
  }}

  :root {{
    --sea-deep: #17414a;
    --sea: #2b6b78;
    --paper: #f8f3e4;
    --paper-card: #fdfaf1;
    --paper-warm: #efe6cf;
    --ink: #272433;
    --ink-muted: #5a5566;
    --rule: #cfc3a7;
    --rust: #97352f;
    --moss: #5c6f3e;
    --lamp: #c45a10;
    --plum: #6e4e73;
    --ochre: #7d5a3a;
    --font-sans: Cabin, "Gill Sans", system-ui, sans-serif;
    --font-hand: "Reenie Beanie", "Bradley Hand", cursive;
  }}

  *, *::before, *::after {{ box-sizing: border-box; margin: 0; padding: 0; }}

  @page {{
    size: 420mm 297mm;
    margin: 0;
  }}

  html, body {{
    background: #102a31;
    color: var(--ink);
    font-family: var(--font-sans);
    -webkit-font-smoothing: antialiased;
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
  }}

  body {{
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 18px;
    gap: 12px;
  }}

  img, svg {{ display: block; }}

  /* Floating non-print controls for screen browsing */
  .screen-bar {{
    inline-size: 1587px;
    max-inline-size: 100%;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 8px 14px;
    border-radius: 8px;
    background: rgba(16, 45, 53, 0.92);
    border: 1px solid rgba(251, 240, 216, 0.2);
    color: #f4ebd4;
    font-size: 12px;
  }}
  .screen-bar .group {{
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }}
  .screen-bar button {{
    font: 600 11.5px/1 var(--font-sans);
    color: #f4ebd4;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(251, 240, 216, 0.25);
    border-radius: 5px;
    padding: 6px 10px;
    cursor: pointer;
  }}
  .screen-bar button:hover, .screen-bar button[aria-pressed="true"] {{
    background: #c45a10;
    border-color: #ffb347;
    color: #fffaf0;
  }}

  .sheet-stage {{
    inline-size: 100%;
    display: flex;
    justify-content: center;
    overflow: auto;
  }}

  /* EXACT A3 LANDSCAPE SHEET: 420mm x 297mm = 1587.4px x 1122.5px at 96dpi */
  .sheet {{
    inline-size: 1587px;
    block-size: 1122px;
    flex: none;
    background:
      radial-gradient(circle at 82% 14%, rgba(255, 224, 168, 0.2), transparent 36%),
      linear-gradient(180deg, #faf5e7 0%, #f5eedb 100%);
    color: var(--ink);
    position: relative;
    overflow: clip;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
    display: grid;
    grid-template-columns: 1fr;
    grid-template-rows: 74px 572px 424px;
    row-gap: 10px;
    padding: 16px 18px;
  }}

  /* Subtle lithograph book-spine accent */
  .sheet::before {{
    content: "";
    position: absolute;
    inset-block: 0;
    inset-inline-start: 0;
    inline-size: 7px;
    background: linear-gradient(90deg, #5c3e2a 0%, #7d583c 65%, #d9be83 66%, #d9be83 100%);
  }}

  /* ===================== ROW 1: MASTHEAD ===================== */
  .masthead {{
    background: var(--sea-deep);
    color: #fbf0d8;
    border-radius: 7px;
    padding: 7px 14px;
    display: grid;
    grid-template-columns: 432px 1fr 280px;
    align-items: center;
    gap: 12px;
    border-bottom: 3px solid #c45a10;
  }}
  .brand {{
    display: flex;
    align-items: center;
    gap: 10px;
    min-inline-size: 0;
  }}
  .brand img {{
    inline-size: 50px;
    block-size: auto;
    flex: none;
    filter: drop-shadow(0 2px 3px rgba(0,0,0,0.35));
  }}
  .brand h1 {{
    font-size: 20px;
    line-height: 1;
    letter-spacing: 0.4px;
  }}
  .brand h1 span {{
    font-family: var(--font-hand);
    font-weight: 400;
    font-size: 20px;
    color: #f3d79e;
    margin-inline-start: 6px;
  }}
  .brand p {{
    font-size: 9.4px;
    line-height: 1.25;
    color: #cfe0e2;
    margin-block-start: 4px;
  }}

  .pillars {{
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
  }}
  .pillar {{
    background: rgba(251, 240, 216, 0.1);
    border: 1px solid rgba(251, 240, 216, 0.22);
    border-radius: 5px;
    padding: 5px 7px;
  }}
  .pillar b {{
    display: block;
    font-size: 9.6px;
    color: #ffd78a;
    line-height: 1.15;
  }}
  .pillar span {{
    display: block;
    font-size: 8.4px;
    line-height: 1.22;
    color: #dde9ea;
    margin-block-start: 1.5px;
  }}

  .scope-box {{
    display: flex;
    flex-direction: column;
    gap: 4px;
    border-inline-start: 1px solid rgba(251, 240, 216, 0.25);
    padding-inline-start: 11px;
  }}
  .scope-title {{
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    font-size: 8.7px;
    font-weight: 700;
    letter-spacing: 0.65px;
    color: #f3d79e;
  }}
  .scope-title small {{
    font-weight: 400;
    color: #a9c7cc;
    letter-spacing: 0;
  }}
  .anti-tags {{
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }}
  .anti-tags span {{
    font-size: 8.4px;
    padding: 2px 5.5px;
    border-radius: 3px;
    background: rgba(151, 53, 47, 0.38);
    border: 1px solid rgba(242, 146, 130, 0.42);
    color: #ffdfd7;
    white-space: nowrap;
  }}

  /* ===================== SHARED PANEL STYLE ===================== */
  .panel {{
    background: var(--paper-card);
    border: 1.2px solid var(--rule);
    border-radius: 7px;
    padding: 7px 9px;
    display: flex;
    flex-direction: column;
    min-inline-size: 0;
    min-block-size: 0;
    overflow: clip;
  }}
  .panel-head {{
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    padding-block-end: 4px;
    margin-block-end: 5px;
    border-block-end: 1.2px solid var(--rule);
    flex: none;
  }}
  .panel-head h2 {{
    font-size: 10.8px;
    font-weight: 700;
    letter-spacing: 0.7px;
    text-transform: uppercase;
    color: var(--sea-deep);
    white-space: nowrap;
  }}
  .panel-head h2 em {{
    font-style: normal;
    color: var(--rust);
    margin-inline-end: 4px;
  }}
  .panel-head .meta {{
    font-size: 8.6px;
    color: var(--ink-muted);
    white-space: nowrap;
  }}

  /* ===================== ROW 2: MAP + SYSTEMS ===================== */
  .row-mid {{
    display: grid;
    grid-template-columns: 852px 687px;
    gap: 12px;
    min-block-size: 0;
  }}

  .map-panel {{
    padding: 6px 8px;
  }}
  .island-svg {{
    inline-size: 100%;
    block-size: 528px;
    border-radius: 5px;
    border: 1px solid #1b4650;
    background: #1d4a54;
  }}

  /* Interactive dim modes for screen browsing */
  .sheet[data-focus="voisin"] .layer-labels .map-tag:not([data-place="voisin"]):not([data-place="lampe"]):not([data-place="attente"]),
  .sheet[data-focus="voisin"] .layer-finds {{ opacity: 0.2; }}
  .sheet[data-focus="readers"] .layer-labels .map-tag:not([data-place="attente"]):not([data-place="barrieres"]):not([data-place="lampe"]) {{ opacity: 0.22; }}

  .systems-col {{
    display: grid;
    grid-template-rows: 196px 214px 146px;
    gap: 8px;
    min-block-size: 0;
  }}

  .loops-svg {{
    inline-size: 100%;
    block-size: 156px;
  }}

  /* B2: Van 3 spaces */
  .van-grid {{
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 7px;
    flex: 1;
    min-block-size: 0;
  }}
  .subcard {{
    background: var(--paper);
    border: 1px solid var(--rule);
    border-radius: 5px;
    padding: 5.5px 7px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-inline-size: 0;
  }}
  .subcard-top {{
    display: flex;
    align-items: center;
    gap: 6px;
    border-block-end: 1px dashed var(--rule);
    padding-block-end: 3px;
  }}
  .subcard-top img {{
    inline-size: 22px;
    block-size: 22px;
    object-fit: contain;
    flex: none;
  }}
  .subcard-top h3 {{
    font-size: 9.7px;
    font-weight: 700;
    color: var(--sea-deep);
    line-height: 1.1;
  }}
  .subcard-top h3 small {{
    display: block;
    font-weight: 400;
    font-size: 7.9px;
    color: var(--ink-muted);
  }}
  .bullet-list {{
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 2.8px;
    font-size: 8.5px;
    line-height: 1.23;
    color: var(--ink);
  }}
  .bullet-list li {{
    padding-inline-start: 9px;
    position: relative;
    text-wrap: pretty;
  }}
  .bullet-list li::before {{
    content: "▪";
    position: absolute;
    inset-inline-start: 0;
    color: var(--sea);
    font-size: 8px;
  }}
  .bullet-list li b {{ color: var(--sea-deep); }}

  .card-foot {{
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 4px;
    background: #efe6cf;
    border-radius: 4px;
    padding: 3px 5.5px;
    margin-block-start: auto;
    font-size: 7.4px;
    color: var(--sea-deep);
  }}
  .card-foot img {{
    inline-size: 17px;
    block-size: 17px;
    object-fit: contain;
  }}
  .key-cap {{
    background: #fdfaf1;
    border: 1px solid #bfb296;
    border-radius: 3px;
    padding: 1px 4px;
    font-weight: 700;
    font-size: 7.1px;
    color: var(--ink);
    white-space: nowrap;
  }}
  .spot-dots {{
    display: flex;
    align-items: center;
    justify-content: space-between;
    inline-size: 100%;
    font-size: 7.2px;
    font-weight: 700;
    color: #4b4757;
  }}
  .spot-dots span {{
    display: inline-flex;
    align-items: center;
    gap: 2.5px;
  }}
  .spot-dots i {{
    display: inline-block;
    inline-size: 6px;
    block-size: 6px;
    border-radius: 50%;
    background: var(--c, var(--sea));
  }}

  /* B3: Weather, Audio, Sgeir Dhubh */
  .atmos-grid {{
    display: grid;
    grid-template-columns: 1.08fr 1fr;
    gap: 8px;
    flex: 1;
    min-block-size: 0;
  }}
  .weather-col {{
    display: flex;
    flex-direction: column;
    gap: 4.5px;
  }}
  .weather-swatches {{
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 3px;
  }}
  .swatch {{
    border-radius: 4px;
    padding: 4px 3px;
    text-align: center;
    color: #fffaf0;
    font-size: 7.8px;
    font-weight: 700;
    text-shadow: 0 1px 2px rgba(0,0,0,0.55);
    line-height: 1.15;
  }}
  .swatch small {{
    display: block;
    font-weight: 400;
    font-size: 6.9px;
    opacity: 0.92;
  }}
  .w-mist {{ background: linear-gradient(180deg, #8fabb4, #b7c6c4); color: #192f36; text-shadow: none; }}
  .w-golden {{ background: linear-gradient(180deg, #4d84a6, #d4be96); }}
  .w-rain {{ background: linear-gradient(180deg, #566773, #87969a); }}
  .w-dusk {{ background: linear-gradient(180deg, #2f4c66, #c68d70); }}
  .w-night {{ background: linear-gradient(180deg, #10283a, #2f5162); }}

  .cycle-bar {{
    background: #efe6cf;
    border-radius: 3px;
    padding: 2px 6px;
    font-size: 7.4px;
    font-weight: 700;
    color: var(--sea-deep);
    display: flex;
    justify-content: space-between;
  }}
  .mini-rule {{
    font-size: 8.2px;
    line-height: 1.24;
    color: var(--ink);
  }}
  .mini-rule b {{ color: var(--sea-deep); }}

  .voisin-box {{
    background: #17343d;
    color: #f3ead4;
    border-radius: 5px;
    padding: 5.5px 8px;
    border-inline-start: 3px solid #ffb347;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 3px;
  }}
  .voisin-box h4 {{
    font-size: 8.8px;
    color: #ffd37a;
    letter-spacing: 0.4px;
    display: flex;
    align-items: center;
    gap: 5px;
  }}
  .voisin-box h4 img {{
    inline-size: 14px;
    block-size: 14px;
    object-fit: contain;
  }}
  .voisin-box p {{
    font-size: 8.1px;
    line-height: 1.25;
    color: #dde8ea;
  }}
  .voisin-box .chain {{
    font-size: 7.8px;
    font-weight: 700;
    color: #ffcf70;
    background: rgba(255, 179, 71, 0.14);
    border-radius: 3px;
    padding: 2.5px 5.5px;
  }}

  /* ===================== ROW 3: TIMELINE + SIDEBAR ===================== */
  .row-bot {{
    display: grid;
    grid-template-columns: 1127px 412px;
    gap: 12px;
    min-block-size: 0;
  }}

  .matrix-wrap {{
    display: flex;
    flex-direction: column;
    gap: 6px;
    flex: 1;
    min-block-size: 0;
  }}

  table.timeline {{
    inline-size: 100%;
    border-collapse: collapse;
    table-layout: fixed;
    font-size: 8.35px;
    line-height: 1.21;
    flex: 1;
  }}
  table.timeline th, table.timeline td {{
    border: 1px solid #d5c9ae;
    padding: 3.8px 5.5px;
    vertical-align: top;
  }}
  table.timeline thead th {{
    background: var(--sea-deep);
    color: #fbf0d8;
    font-size: 8.5px;
    text-align: left;
    padding: 4.5px 6px;
  }}
  table.timeline thead th.opt {{
    background: #365d66;
    border-bottom: 2px dashed #f3d79e;
  }}
  table.timeline thead th.end-col {{
    background: #7e2e29;
  }}
  table.timeline thead th small {{
    display: block;
    font-weight: 400;
    font-size: 7.4px;
    color: #c9dce0;
  }}

  table.timeline tbody th {{
    background: #f2ead6;
    text-align: left;
    padding: 4px 5px;
    inline-size: 122px;
  }}
  .cast-cell {{
    display: flex;
    align-items: center;
    gap: 5px;
  }}
  .avatars {{
    display: flex;
    align-items: center;
    flex: none;
  }}
  .avatars img {{
    inline-size: 27px;
    block-size: 27px;
    border-radius: 50%;
    object-fit: cover;
    background: #fbf0d8;
    border: 1.5px solid var(--c, var(--sea));
  }}
  .avatars img.mini {{
    inline-size: 18px;
    block-size: 18px;
    margin-inline-start: -8px;
    margin-block-start: 10px;
    object-fit: contain;
    background: #fdfaf1;
  }}
  .avatars img.box-ico {{
    object-fit: contain;
    padding: 2px;
  }}
  .cast-cell strong {{
    display: block;
    font-size: 8.9px;
    color: var(--c, var(--sea-deep));
    line-height: 1.05;
  }}
  .cast-cell span {{
    display: block;
    font-size: 7.3px;
    font-weight: 400;
    color: var(--ink-muted);
    line-height: 1.15;
    margin-block-start: 1px;
  }}

  table.timeline td {{ background: #fdfaf2; }}
  table.timeline td.opt-cell {{ background: #f5f0e2; }}
  table.timeline td.end-cell {{ background: #faf2ec; }}

  .pill {{
    display: inline-block;
    font-size: 7.3px;
    font-weight: 700;
    padding: 0.5px 4px;
    border-radius: 3px;
    margin-inline-end: 2px;
    vertical-align: baseline;
  }}
  .p-book {{ background: #dce9ec; color: #17414a; }}
  .p-scene {{ background: #f8dfd5; color: #8c2f28; }}
  .p-choice {{ background: #e3ebd7; color: #3d5224; }}
  .p-gift {{ background: #f7e6c4; color: #8c4a0d; }}
  .p-echo {{ background: #eae0ee; color: #5b3b61; }}

  /* Bottom strip inside Zone C: 2 Endings + Save/A11y */
  .endings-strip {{
    display: grid;
    grid-template-columns: 1.18fr 1.02fr 0.98fr;
    gap: 7px;
    block-size: 68px;
    flex: none;
  }}
  .end-card {{
    border-radius: 5px;
    padding: 5px 7px;
    border: 1.2px solid var(--rule);
    display: flex;
    gap: 7px;
    align-items: center;
    min-inline-size: 0;
  }}
  .end-card img {{
    inline-size: 31px;
    block-size: 31px;
    object-fit: contain;
    flex: none;
  }}
  .end-card h4 {{
    font-size: 8.7px;
    font-weight: 700;
    line-height: 1.1;
    margin-block-end: 2px;
  }}
  .end-card p {{
    font-size: 7.95px;
    line-height: 1.22;
    color: var(--ink);
  }}
  .end-ferry {{ background: #edf4f5; border-color: #2b6b78; }}
  .end-ferry h4 {{ color: #17414a; }}
  .end-keys {{ background: #f8efe6; border-color: #c45a10; }}
  .end-keys h4 {{ color: #9c430b; }}
  .end-tech {{ background: #f1ece0; border-color: #9e9480; }}
  .end-tech h4 {{ color: #3d3748; }}

  /* ===================== ZONE D: VOICES + PENCIL NOTES ===================== */
  .side-col {{
    display: grid;
    grid-template-rows: 244px 170px;
    gap: 10px;
    min-block-size: 0;
  }}

  .voices-list {{
    display: grid;
    grid-template-columns: 1fr;
    gap: 3px;
    font-size: 8.25px;
    line-height: 1.18;
  }}
  .voice-row {{
    display: grid;
    grid-template-columns: 64px 1fr;
    gap: 5px;
    align-items: baseline;
    padding-block-end: 2.2px;
    border-block-end: 1px dotted #dfd5be;
  }}
  .voice-row:last-child {{ border-block-end: 0; }}
  .voice-row b {{
    font-size: 8.5px;
    color: var(--c, var(--sea-deep));
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }}
  .voice-row b::before {{
    content: "";
    inline-size: 6px;
    block-size: 6px;
    border-radius: 50%;
    background: var(--c, var(--sea-deep));
    flex: none;
  }}
  .voice-row span {{ color: var(--ink); }}

  .lost-strip {{
    background: #f5efe0;
    border: 1px solid #dfd3b6;
    border-radius: 4px;
    padding: 3px 6px;
    font-size: 7.45px;
    color: #4b4757;
    margin-block-start: 4px;
  }}
  .lost-strip b {{ color: var(--rust); }}

  .inventory-bar {{
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 3.5px;
    margin-block-start: auto;
    padding-block-start: 4px;
    border-block-start: 1px solid var(--rule);
  }}
  .inv-stat {{
    background: var(--paper-warm);
    border-radius: 4px;
    padding: 3.5px 2px;
    text-align: center;
  }}
  .inv-stat strong {{
    display: block;
    font-size: 10.6px;
    line-height: 1;
    color: var(--sea-deep);
  }}
  .inv-stat span {{
    display: block;
    font-size: 6.9px;
    color: var(--ink-muted);
    margin-block-start: 1.5px;
    line-height: 1.05;
  }}

  /* Stone Librande's signature intentional whitespace / pencil annotation area */
  .pencil-panel {{
    background:
      repeating-linear-gradient(
        180deg,
        transparent 0,
        transparent 18px,
        rgba(145, 134, 112, 0.22) 18px,
        rgba(145, 134, 112, 0.22) 19px
      ),
      #fffcf2;
    border: 1.4px dashed #9d8f74;
    position: relative;
  }}
  .pencil-head {{
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-block-end: 3px;
  }}
  .pencil-head h2 {{
    font-family: var(--font-hand);
    font-size: 21px;
    font-weight: 400;
    color: var(--rust);
    line-height: 0.9;
    text-transform: none;
    letter-spacing: 0;
  }}
  .pencil-head span {{
    font-size: 7.5px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.6px;
    color: #7d705a;
  }}
  .pencil-prompts {{
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 8px;
    line-height: 1.24;
    color: #5b5346;
    font-style: italic;
  }}
  .pencil-space {{
    flex: 1;
    min-block-size: 46px;
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    padding-block-top: 6px;
  }}
  .pencil-space .hint {{
    font-family: var(--font-hand);
    font-size: 16.5px;
    color: #a3957c;
  }}
  .code-refs {{
    font-size: 7px;
    color: #766c5c;
    border-block-start: 1px solid #ded4be;
    padding-block-start: 3px;
    display: flex;
    justify-content: space-between;
    gap: 6px;
  }}

  @media print {{
    body {{
      padding: 0;
      background: none;
    }}
    .screen-bar {{ display: none !important; }}
    .sheet-stage {{ overflow: visible; }}
    .sheet {{
      box-shadow: none;
      transform: none !important;
      margin: 0 !important;
    }}
  }}
</style>
</head>
<body>
  <div class="screen-bar" aria-label="Outils d'affichage du One-Page GDD">
    <div class="group">
      <strong>Hors-saison · One-Page GDD (A3 paysage · inspiré par Stone Librande)</strong>
    </div>
    <div class="group">
      <button type="button" data-filter="all" aria-pressed="true">Carte complète</button>
      <button type="button" data-filter="readers" aria-pressed="false">3 Lecteurs</button>
      <button type="button" data-filter="voisin" aria-pressed="false">Mystère Sgeir Dhubh</button>
      <button type="button" id="fit-btn" aria-pressed="false">Ajuster à l'écran</button>
      <button type="button" onclick="window.print()">Imprimer 1 page (A3 / 11×17)</button>
    </div>
  </div>

  <div class="sheet-stage">
    <main class="sheet" id="sheet" data-focus="all">
      <!-- ==================== ROW 1: MASTHEAD ==================== -->
      <header class="masthead">
        <div class="brand">
          <img src="{art['carte-van']}" alt="Fourgon bibliothèque ambulante de Lossay">
          <div>
            <h1>HORS-SAISON <span>Une place dans la tournée</span></h1>
            <p>Bibliothèque ambulante · Lossay (Hébrides) · Oct. 1997 – Avr. 1998 · ~2–3 h</p>
          </div>
        </div>

        <div class="pillars" aria-label="Quatre piliers de conception">
          <div class="pillar">
            <b>1. Lenteur du paysage</b>
            <span>Routes à 1 voie, moutons, pluie et 2e qui accroche rythment le trajet.</span>
          </div>
          <div class="pillar">
            <b>2. Familiarité &gt; HUD</b>
            <span>Carte réécrite à la main, fiches d'Ishbel et mémoire remplacent le GPS.</span>
          </div>
          <div class="pillar">
            <b>3. Météo = dramaturgie</b>
            <span>5 ciels, saisons visibles et longs silences portent l'arc émotionnel.</span>
          </div>
          <div class="pillar">
            <b>4. Mystère sans horreur</b>
            <span>Lueur sur Sgeir Dhubh &amp; livre de D. Gillies : doute doux, jamais résolu.</span>
          </div>
        </div>

        <div class="scope-box" aria-label="Limites et garde-fous">
          <div class="scope-title">
            <span>HORS-CHAMP (GARDE-FOUS)</span>
            <small>One-Page GDD · rév. bea39ad</small>
          </div>
          <div class="anti-tags">
            <span>✕ Chrono</span>
            <span>✕ Score / Échec</span>
            <span>✕ GPS / Marqueurs</span>
            <span>✕ Horreur</span>
            <span>✕ Phrase carte postale</span>
            <span>✕ Genre imposé</span>
          </div>
        </div>
      </header>

      <!-- ==================== ROW 2: MAP + SYSTEMS ==================== -->
      <section class="row-mid">
        <!-- ZONE A: ANNOTATED WORLD MAP -->
        <article class="panel map-panel">
          <div class="panel-head">
            <h2><em>01</em> Carte-système de Lossay · Espace, routes &amp; double mémoire</h2>
            <span class="meta">5 km × 3 km · 13 tronçons · 40 passing places · 6 sentiers · 14 cadrages auto · 12 lieux</span>
          </div>
          {map_svg}
        </article>

        <!-- ZONE B: LOOPS, VAN, WEATHER/AUDIO/MYSTERY -->
        <div class="systems-col">
          <!-- B1: CORE LOOPS -->
          <article class="panel">
            <div class="panel-head">
              <h2><em>02</em> Boucles de jeu imbriquées · De visiteur à habitant</h2>
              <span class="meta">Aucun ordre imposé entre les 3 visites d'une tournée</span>
            </div>
            {loops_svg}
          </article>

          <!-- B2: VAN 3 SPACES -->
          <article class="panel">
            <div class="panel-head">
              <h2><em>03</em> Le Fourgon · 3 espaces diégétiques &amp; prise en main</h2>
              <span class="meta">Clavier · Souris · Manette · Tactile · 1 touche d'action contextuelle</span>
            </div>
            <div class="van-grid">
              <div class="subcard">
                <div class="subcard-top">
                  <img src="{art['carte-van']}" alt="">
                  <h3>Cabine &amp; Route<small>Extérieur 14 plans ↔ Cockpit</small></h3>
                </div>
                <ul class="bullet-list">
                  <li><b>~40 km/h</b>, suspension souple, levier qui tremble en <b>2e</b>.</li>
                  <li><b>Vitre</b> ouvrable : bascule le mix sonore cocon / Atlantique.</li>
                  <li><b>Essuie-glaces</b>, <b>klaxon</b> doux (moutons + chapelle avr.), <b>appel phares</b> au facteur.</li>
                  <li><b>Cadrages dirigés</b> : 14 plans composés selon le tronçon et le sens.</li>
                </ul>
                <div class="card-foot">
                  <span class="key-cap">ZQSD / ↑↓←→</span>
                  <span class="key-cap">Action</span>
                  <span class="key-cap">Sacoche</span>
                  <span class="key-cap">Vue</span>
                </div>
              </div>

              <div class="subcard">
                <div class="subcard-top">
                  <img src="{art['ui-sacoche']}" alt="">
                  <h3>Sacoche radiale<small>Anneau autour du personnage</small></h3>
                </div>
                <ul class="bullet-list">
                  <li><b>Carte</b> (noms réécrits en direct) &amp; <b>boîte à fiches</b> d'Ishbel.</li>
                  <li><b>Rayon (9 livres)</b> : couverture, 4e, double page, fin consultable + tampon.</li>
                  <li><b>Carnet</b> (notes, slips, 12 trouvailles) &amp; <b>photo</b> (12 poses / saison).</li>
                  <li><b>Contextuel</b> : objets perdus, face B, journal d'Effie, dormir, clés/billet.</li>
                </ul>
                <div class="card-foot" aria-hidden="true">
                  <img src="{art['ui-carte']}" alt="">
                  <img src="{art['ui-fiches']}" alt="">
                  <img src="{art['ui-carnet']}" alt="">
                  <img src="{art['ui-photo']}" alt="">
                  <img src="{art['ui-thermos']}" alt="">
                  <img src="{art['objet-bruyere']}" alt="">
                </div>
              </div>

              <div class="subcard">
                <div class="subcard-top">
                  <img src="{art['cadeau-lampe-allumee']}" alt="">
                  <h3>Arrière-van<small>13 spots · 10 cadeaux · Lit</small></h3>
                </div>
                <ul class="bullet-list">
                  <li><b>Placement manuel</b> des cadeaux + photo épinglable au mur.</li>
                  <li><b>Bouilloire</b> : thé <i>avec/sans lait</i> → retenu par Calum en avril.</li>
                  <li><b>Lampe d'Effie</b> en fenêtre arrière : visible du dehors, répond au Voisin.</li>
                  <li><b>Sieste</b> (ciel suivant) vs <b>Nuit</b> (journée suivante si tournée + lettre).</li>
                </ul>
                <div class="card-foot">
                  <div class="spot-dots">
                    <span><i style="--c:#c45a10"></i>3 fen.</span>
                    <span><i style="--c:#2b6b78"></i>3 compt.</span>
                    <span><i style="--c:#5c6f3e"></i>3 ray.</span>
                    <span><i style="--c:#97352f"></i>2 murs</span>
                    <span><i style="--c:#6e4e73"></i>lit/croch.</span>
                  </div>
                </div>
              </div>
            </div>
          </article>

          <!-- B3: WEATHER, AUDIO & SGEIR DHUBH -->
          <article class="panel">
            <div class="panel-head">
              <h2><em>04</em> Météo, Paysage sonore &amp; Règle de Sgeir Dhubh</h2>
              <span class="meta">5 ciels · ×8 assis/allongé · 10 sols audio · 12 fps litho</span>
            </div>
            <div class="atmos-grid">
              <div class="weather-col">
                <div class="weather-swatches">
                  <div class="swatch w-mist">Brume<small>15 oct./8 jan.</small></div>
                  <div class="swatch w-golden">Doré<small>26 nov./Avr.</small></div>
                  <div class="swatch w-rain">Pluie<small>7 janv.</small></div>
                  <div class="swatch w-dusk">Crépusc.<small>Phares</small></div>
                  <div class="swatch w-night">Nuit<small>Lune 97</small></div>
                </div>
                <div class="cycle-bar">
                  <span>140 s → 140 s → 140 s → 140 s → nuit fixe</span>
                  <span>Assis / couché : ×8</span>
                </div>
                <p class="mini-rule"><b>Saisons lisibles sans date :</b> Oct. champignons + vitrine allumée · Janv. 4 macareux + abris · Avr. agneaux + phare auto + boutique vide.</p>
                <p class="mini-rule"><b>Audio adaptatif :</b> 5 bus, <b>10 matières de pas</b>, chapelle à convolution, silence obligatoire <b>≥ 25–45 s</b> après chaque phrase, ducking 40 % sous les voix.</p>
              </div>
              <div class="voisin-box">
                <h4><img src="{art['cadeau-lampe-allumee']}" alt="">MYSTÈRE · UNE LUMIÈRE SUR SGEIR DHUBH</h4>
                <p>Registre du phare (14 oct.) &amp; cahier de Catriona : <b>23 h 10 → 23 h 14</b>. Indice parallèle : compas <i>« D. G. »</i> + amende rayée de <b>D. Gillies</b> (<i>Le Large</i>, 6 oct. 1971) = date où Ishbel réserve le même livre.</p>
                <div class="chain">Nuit (&gt;0,92) → lueur 240 s · Lampe van face rocher (&lt;1 km) → 300 s + 2 points chez Catriona</div>
              </div>
            </div>
          </article>
        </div>
      </section>

      <!-- ==================== ROW 3: TIMELINE MATRIX + VOICES/NOTES ==================== -->
      <section class="row-bot">
        <!-- ZONE C: CHRONOLOGICAL CAUSALITY MATRIX -->
        <article class="panel">
          <div class="panel-head">
            <h2><em>05</em> Chronologie des 6 journées · Choix, scènes &amp; causalité narrative</h2>
            <span class="meta">
              <span class="pill p-book">Livre</span>
              <span class="pill p-scene">Scène interactive</span>
              <span class="pill p-choice">Choix</span>
              <span class="pill p-gift">Cadeau van</span>
              <span class="pill p-echo">Écho ultérieur</span>
            </span>
          </div>
          <div class="matrix-wrap">
            <table class="timeline">
              <thead>
                <tr>
                  <th style="inline-size:122px;">Personnage / Arc</th>
                  <th style="inline-size:188px;">15 oct. 1997<small>Brume · Visiteur · 3 prêts</small></th>
                  <th class="opt" style="inline-size:126px;">26 nov. 1997 [opt.]<small>Doré · Réservation</small></th>
                  <th style="inline-size:218px;">7 janv. 1998<small>Pluie · Habitué · 3 services</small></th>
                  <th style="inline-size:145px;">8 janv. 1998<small>Brume · Jeudi libre</small></th>
                  <th style="inline-size:184px;">1er avr. 1998<small>Doré · Adieux &amp; Billet</small></th>
                  <th class="end-col">Bifurcation<small>Ferry vs 15 avr.</small></th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>
                    <div class="cast-cell" style="--c:#2b6b78;">
                      <div class="avatars"><img src="{art['portrait-iain']}" alt="Iain"></div>
                      <div><strong>Iain, 58</strong><span>Jetée · l'Attente</span></div>
                    </div>
                  </th>
                  <td><span class="pill p-book">3 offres</span> <i>Convois / Harengs / Diesel</i>. Rend <i>Narvik</i> (billet 1974 « Dame à la lanterne »). Indique Una &amp; Catriona.</td>
                  <td class="opt-cell">Bavardage de saison sur le quai ; remarques croisées selon les prêts d'octobre.</td>
                  <td>À l'abri (salle d'attente). Retour du livre (p.63 / gd-mère / injecteur). <span class="pill p-scene">Cassette Face A</span> <span class="pill p-choice">Voyage vs Nager</span> + chaise / couper. <span class="pill p-gift">Photo</span> (sauf <i>Diesel</i>).</td>
                  <td>Au quai ; dialogue libre d'hiver sans contrainte de tournée.</td>
                  <td><span class="pill p-gift">Jumelles</span> au réveil. <span class="pill p-scene">Écoute Face B</span> (<span class="pill p-echo">chaise imitée</span> ou horaires). Billet tarif local ; « mets-toi à gauche ».</td>
                  <td class="end-cell"><b>Ferry :</b> salopette jaune, salut à gauche du quai.<br><b>Clés :</b> garde ton courrier.</td>
                </tr>

                <tr>
                  <th>
                    <div class="cast-cell" style="--c:#5c6f3e;">
                      <div class="avatars">
                        <img src="{art['portrait-calum']}" alt="Calum">
                        <img class="mini" src="{art['chien-assis']}" alt="Roy">
                      </div>
                      <div><strong>Calum &amp; Roy</strong><span>Glen Ardal</span></div>
                    </div>
                  </th>
                  <td><span class="pill p-book">3 offres</span> <i>Abilene / Canyon / Rosiers</i>. Fin du western vérifiable (le cheval rentre). Marge météo du <i>Shérif</i>.</td>
                  <td class="opt-cell">Rend son livre annoté (coin plié / calcul 2 999) pour la réservation d'Una.</td>
                  <td>Retour du livre (sécateur si <i>Rosiers</i>). Demande pour demain : <span class="pill p-choice">Voiture + manteau</span> vs <span class="pill p-choice">Plage</span>. <span class="pill p-gift">Poutre</span> · note ton lait.</td>
                  <td>Part par le 1er bateau voir Ishbel. <span class="pill p-scene">Sortie Roy</span> : roule ≥ 8 m (3 tours sur manteau) <b>ou</b> galet veiné à la plage.</td>
                  <td><span class="pill p-echo">Manteau au bruit de la 2e</span> <b>ou</b> <span class="pill p-echo">galet sur muret</span> (si vécu). Agneaux. Donne son n° après 19 h + rappel lait.</td>
                  <td class="end-cell"><b>Ferry :</b> conseil <i>« Roy s'assoit devant »</i> si trajet.<br><b>Clés :</b> ton thé prêt.</td>
                </tr>

                <tr>
                  <th>
                    <div class="cast-cell" style="--c:#97352f;">
                      <div class="avatars"><img src="{art['portrait-effie']}" alt="Effie"></div>
                      <div><strong>Effie, 88</strong><span>Rubha an Iar</span></div>
                    </div>
                  </th>
                  <td>Sur le seuil. <span class="pill p-book">3 offres</span> <i>Baleine / Phares / Cœur</i>. Rend <i>Marjory</i> (allumette p.140, feuillets collés). <span class="pill p-gift">Lampe</span>.</td>
                  <td class="opt-cell">Porte de la cuisine désormais ouverte ; objets intérieurs (crochets, sucriers).</td>
                  <td>Invite au fauteuil. Retour du livre. <span class="pill p-scene">Lecture Marjory</span> <span class="pill p-choice">Ch. 1 à deux</span> (rythme) vs <span class="pill p-choice">p.140 couteau à beurre</span>. <span class="pill p-gift">Tableau</span>.</td>
                  <td>Présente dans sa cuisine ; réplique de clé du local si trouvée.</td>
                  <td><span class="pill p-echo">Allumette p.139</span> ou <span class="pill p-echo">ton accent</span>. <span class="pill p-gift">Tasse ébréchée</span>. Journal du phare à descendre. Demande <b>klaxon chapelle</b>.</td>
                  <td class="end-cell"><b>Ferry :</b> a donné son adresse pour ta fiche.<br><b>Clés :</b> crochet du milieu + journal.</td>
                </tr>

                <tr>
                  <th>
                    <div class="cast-cell" style="--c:#6e4e73;">
                      <div class="avatars">
                        <img src="{art['portrait-una']}" alt="Una">
                        <img class="mini" src="{art['portrait-catriona']}" alt="Catriona">
                      </div>
                      <div><strong>Una &amp; Catriona</strong><span>Librairie · Salle</span></div>
                    </div>
                  </th>
                  <td><b>Una :</b> vend ses étagères (départ Leeds). <b>Catriona :</b> registre des feux &amp; Voisin.</td>
                  <td class="opt-cell"><b>Una :</b> reçoit le livre circulé de Calum (<span class="pill p-echo">coin plié</span> / notes).</td>
                  <td><b>Una :</b> cartons, chat « Divers », <span class="pill p-gift">Couverture</span>*. <b>Catriona :</b> <span class="pill p-gift">Linaigrettes</span>*, compte 3 000 si <i>Abilene</i>.</td>
                  <td>Visites facultatives ; si lampe répondue la nuit, Catriona note 2 points.</td>
                  <td><b>Una :</b> partie (boutique vide, tampon Leeds). <b>Catriona :</b> phare auto, registre hérité, note ton départ au crayon.</td>
                  <td class="end-cell"><b>Clés :</b> Catriona gomme ton nom · Ishbel reprend la boutique d'Una.</td>
                </tr>

                <tr>
                  <th>
                    <div class="cast-cell" style="--c:#7d5a3a;">
                      <div class="avatars"><img class="box-ico" src="{art['ui-fiches']}" alt="Fiches d'Ishbel"></div>
                      <div><strong>Ishbel &amp; Van</strong><span>Courrier · Fiches</span></div>
                    </div>
                  </th>
                  <td>3 timbres au fond de la boîte. <span class="pill p-scene">Lettre soir</span> : <span class="pill p-choice">Liste / Photo / Bruyère</span>. Choix du détour de novembre.</td>
                  <td class="opt-cell">Réponse d'Ishbel au courrier d'octobre. Lettre : « combien tu débrayes au col ? »</td>
                  <td>Réponse spécifique (vase pot à crayons / photo / double f). <span class="pill p-gift">Écharpe</span> au réveil. Annonce son retour le 15 avr.</td>
                  <td>Serviette de Calum + 2 biscuits. Pas de lettre. Dormir ramène au 1er avril.</td>
                  <td><b>Ma fiche</b> (<i>chez Effie</i>). Offre d'Ishbel (médecin pose son stylo) : <span class="pill p-choice">Clés</span> ou <span class="pill p-choice">Ferry</span>.</td>
                  <td class="end-cell"><b>Clés :</b> 15 avr. sans liste + 2e tasse.<br><b>Ferry :</b> fiche <i>Pour la suite</i>.</td>
                </tr>
              </tbody>
            </table>

            <!-- TWO ENDINGS + TECH -->
            <div class="endings-strip">
              <div class="end-card end-ferry">
                <img src="{art['objet-billet']}" alt="Billet de ferry">
                <div>
                  <h4>FIN A · PRENDRE LE FERRY (aboard)</h4>
                  <p>Passerelle à la jetée → écrire 1 conseil (<i>La seconde accroche</i> / <i>Chez Effie, deux coups</i> / <i>Roy s'assoit devant</i>) → plan mer + salut d'Iain → générique album (+ 2 fauteuils de cinéma si appel cabine).</p>
                </div>
              </div>
              <div class="end-card end-keys">
                <img src="{art['chambre-cles']}" alt="Clés du fourgon">
                <div>
                  <h4>FIN B · GARDER LES CLÉS (15 avr. · stay)</h4>
                  <p>Mercredi sans liste, carte vierge, tasse d'Ishbel posée hors champ près de la tienne, journal d'Effie sur le siège. Fin libre : <i>« Le billet de retour marque la page 140. »</i></p>
                </div>
              </div>
              <div class="end-card end-tech">
                <img src="{art['ui-carnet']}" alt="Carnet et sauvegarde">
                <div>
                  <h4>TECHNIQUE, SAVE &amp; CONFORT</h4>
                  <p><b>Three.js</b> WebGL · <b>FR/EN</b> · <b>IndexedDB</b> double slot <code>a/b</code> + album persistant · avance manuelle, historique, taille texte / Cabin, volumes séparés, qualité réglable.</p>
                </div>
              </div>
            </div>
          </div>
        </article>

        <!-- ZONE D: 6 VOICES + OBJECT COUNTS + STONE LIBRANDE PENCIL MARGIN -->
        <div class="side-col">
          <article class="panel">
            <div class="panel-head">
              <h2><em>06</em> Les 6 voix &amp; Inventaire</h2>
              <span class="meta">≤ 220 signes · jamais d'émotion nommée</span>
            </div>
            <div class="voices-list">
              <div class="voice-row" style="--c:#2b6b78;">
                <b>Iain</b>
                <span>Vend tout, même la pluie, et dit une phrase de trop.</span>
              </div>
              <div class="voice-row" style="--c:#5c6f3e;">
                <b>Calum</b>
                <span>Donne un chiffre pour taire les nouvelles ; émotions via Roy.</span>
              </div>
              <div class="voice-row" style="--c:#97352f;">
                <b>Effie</b>
                <span>Donne des ordres, se répète, parle de sucre près de la mer.</span>
              </div>
              <div class="voice-row" style="--c:#7d5a3a;">
                <b>Ishbel</b>
                <span>Uniquement par écrit : pratique, drôle, tendre sans y penser.</span>
              </div>
              <div class="voice-row" style="--c:#6e4e73;">
                <b>Una</b>
                <span>Compte en étagères ; plaisante là où d'autres soupireraient.</span>
              </div>
              <div class="voice-row" style="--c:#2f7470;">
                <b>Catriona</b>
                <span>10 ans, tient un registre : exacte même sur ce qu'elle ignore.</span>
              </div>
            </div>
            <div class="lost-strip">
              <b>4 objets perdus → retour en décor :</b> Sifflet (quai → Iain) · Balle (plage → Roy) · Lunettes (chapelle → nez d'Effie) · Torche (mer → Catriona la nuit).
            </div>
            <div class="inventory-bar">
              <div class="inv-stat"><strong>9</strong><span>Livres</span></div>
              <div class="inv-stat"><strong>12</strong><span>Trouvailles</span></div>
              <div class="inv-stat"><strong>4</strong><span>Perdus</span></div>
              <div class="inv-stat"><strong>10</strong><span>Cadeaux*</span></div>
              <div class="inv-stat"><strong>3+18</strong><span>Lectures</span></div>
              <div class="inv-stat"><strong>7</strong><span>Portes</span></div>
            </div>
            <p style="font-size:7px;color:var(--ink-muted);margin-block-start:2.5px;">* Couverture (Una) &amp; linaigrettes (Catriona) offertes uniquement si rencontrées avant janvier.</p>
          </article>

          <!-- STONE LIBRANDE COLLABORATIVE PENCIL SPACE -->
          <article class="panel pencil-panel">
            <div class="pencil-head">
              <h2>Notes au crayon · À annoter sur papier</h2>
              <span>Espace équipe</span>
            </div>
            <ul class="pencil-prompts">
              <li>1. Qui a-t-on voulu revoir sans qu'une fiche le demande ?</li>
              <li>2. À quel virage a-t-on rangé la carte ? Novembre mérite-t-il sa place ?</li>
              <li>3. Que raconte-t-on le lendemain — et sur la fiche laissée à la relève ?</li>
            </ul>
            <div class="pencil-space">
              <span class="hint">↗ Dessiner flèches, coupes et marges ici…</span>
              <span class="hint">« Le cheval rentre ? »</span>
            </div>
            <div class="code-refs">
              <span>Sources : CONCEPT · DIRECTION · ECRIRE · DESSINER</span>
              <span>src/story.js · journey.js · roy.js · seasons.js</span>
            </div>
          </article>
        </div>
      </section>
    </main>
  </div>

  <script>
    const sheet = document.getElementById("sheet");
    const filterButtons = [...document.querySelectorAll("[data-filter]")];
    filterButtons.forEach((btn) => {{
      btn.addEventListener("click", () => {{
        sheet.dataset.focus = btn.dataset.filter;
        filterButtons.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      }});
    }});

    const fitBtn = document.getElementById("fit-btn");
    let fitted = false;
    function applyScale() {{
      if (!fitted) {{
        sheet.style.transform = "";
        sheet.style.marginBottom = "";
        return;
      }}
      const availW = Math.max(320, window.innerWidth - 36);
      const scale = Math.min(1, availW / 1587);
      sheet.style.transformOrigin = "top center";
      sheet.style.transform = `scale(${{scale.toFixed(4)}})`;
      sheet.style.marginBottom = `${{Math.round(1122 * (scale - 1))}}px`;
    }}
    fitBtn.addEventListener("click", () => {{
      fitted = !fitted;
      fitBtn.setAttribute("aria-pressed", String(fitted));
      applyScale();
    }});
    window.addEventListener("resize", applyScale);
    if (window.innerWidth < 1620) {{
      fitted = true;
      fitBtn.setAttribute("aria-pressed", "true");
      applyScale();
    }}
  </script>
</body>
</html>
"""


def find_chromium() -> str | None:
    candidates = [
        Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
        Path("/Applications/Helium.app/Contents/MacOS/Helium"),
        *sorted((Path.home() / ".cache" / "puppeteer" / "chrome-headless-shell").glob("**/chrome-headless-shell"), reverse=True),
        Path("/Applications/Arc.app/Contents/MacOS/Arc"),
    ]
    for path in candidates:
        if path.is_file():
            return str(path)
    return None


def render_exports() -> None:
    from playwright.sync_api import sync_playwright

    OUT_PDF.parent.mkdir(parents=True, exist_ok=True)
    exe = find_chromium()
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=exe) if exe else p.chromium.launch()
        page = browser.new_page(viewport={"width": 1640, "height": 1220}, device_scale_factor=2)
        page.goto(OUT_HTML.as_uri(), wait_until="networkidle")
        page.evaluate("document.fonts.ready")
        page.evaluate("""() => {
          const s = document.getElementById('sheet');
          s.style.transform = '';
          s.style.marginBottom = '';
        }""")
        page.locator("#sheet").screenshot(path=str(OUT_PNG))
        page.pdf(
            path=str(OUT_PDF),
            width="420mm",
            height="297mm",
            print_background=True,
            margin={"top": "0mm", "right": "0mm", "bottom": "0mm", "left": "0mm"},
            page_ranges="1",
        )
        full_pdf = page.pdf(
            width="420mm",
            height="297mm",
            print_background=True,
            margin={"top": "0mm", "right": "0mm", "bottom": "0mm", "left": "0mm"},
        )
        page_count = full_pdf.count(b"/Type /Page") - full_pdf.count(b"/Type /Pages")
        browser.close()
    print(f"HTML: {OUT_HTML} ({OUT_HTML.stat().st_size:,} bytes)")
    print(f"PNG:  {OUT_PNG} ({OUT_PNG.stat().st_size:,} bytes)")
    print(f"PDF:  {OUT_PDF} ({OUT_PDF.stat().st_size:,} bytes, natural pages={page_count})")


def main() -> None:
    OUT_HTML.parent.mkdir(parents=True, exist_ok=True)
    OUT_HTML.write_text(build_html(), encoding="utf-8")
    render_exports()


if __name__ == "__main__":
    main()
