# Dessiner pour Lossay

Toutes les images sont dans `src/art/`. Pour remplacer un dessin par le tien, exporte un PNG à fond transparent et donne-lui le même nom. Si `iain.png` et `iain.webp` existent tous les deux, le jeu prend le PNG. Pas besoin d’effacer l’autre.

Une exception : les papiers et les cadres de l’interface sont appelés depuis `src/style.css`. Pour ceux-là, remplace le `.webp` lui-même (`cwebp -q 90 dessin.png -o src/art/ui-bulle.webp`).

## Ce que ta main changerait le plus

1. **Les portraits**, 700 × 700, buste détouré, coupé net en bas : `portrait-iain`, `portrait-calum`, `portrait-effie`, chacun avec une deuxième expression en `-2`. Effie en a deux chez elle, `portrait-effie-chez` et `portrait-effie-chez-2`, et une seule à sa porte. C’est ce qu’on regarde le plus longtemps.
2. **Les trois habitants en pied**, 512 de haut, pieds au bord inférieur : `iain`, `calum`, `effie`, avec les poses `-2` et `-3`. Iain ne se retourne pas en miroir, parce que sa mouche et sa dent manquante restent du même côté : chaque dessin `iain` a donc son jumeau `iain-gauche`, à remplacer avec lui.
3. **La couverture**, 2800 × 1666 : `ui-couverture`, à remplacer en `.webp` comme les cadres. Laisse le trou transparent, l’île vivante passe derrière. Ne peins ni faisceau ni reflets : `src/ui/cover.js` allume le phare et fait bouger l’eau. Le faisceau n’éclaire que les encres bleu-vert du ciel. Si tu déplaces le phare, l’horizon ou le trou, change aussi `LAMP`, `SEA` et `HOLE` en haut de ce fichier. Le mouton à lunettes s’appelle `titre-mouton` et ses poses `titre-mouton-…`. La mouette est celle du jeu. La marge de papier est `ui-estampe`.
4. **Les cadeaux**, dix objets : `cadeau-lampe`, `cadeau-tableau`, `cadeau-photo`… On les tient dans la main, à l’arrière du van. La pièce elle-même s’appelle `chambre-…`. Tout vient de `tools/draw/room.py`.
5. **Les neuf livres**, 484 × 560 : `livre-convois`, `livre-baleine`… Une vraie vieille couverture scannée marche aussi, si elle est à toi.
6. **Le personnage qui marche**, 259 × 512. Commence par `marcheur-dos`, on le voit presque tout le temps. Les six images de marche s’appellent `marcheur-dos-0` à `-5`. Sans autre mot, le manteau pend. Le même nom avec `-vent` a le vent vers la droite, avec `-gauche` vers la gauche, et `-2` après quand il souffle fort. De profil, `-vent` pousse le tissu dans le dos et `-avant` devant.

Les plantes sont sur une seule bande de quatre dessins côte à côte, par exemple `fougere` (1920 × 420, quatre cases de 480).

7. **Una, Catriona et Effie chez elle** : `una`, `catriona`, `effie-fauteuil`, en pied ou sur leur siège, 512 de haut. Toutes les poses d’une même personne ont le même format. Una et Catriona ont aussi deux portraits chacune. Tout vient de `tools/draw/people2.py`.
8. **Les bêtes du rivage** : `becasseau`, `huitrier`, `crabe`, `loutre`, `lapin`, `chat`. Elles regardent à droite, les pieds en bas. Les quatre objets perdus s’appellent `objet-lunettes`, `objet-balle`, `objet-sifflet` et `objet-torche`. Tout vient de `tools/draw/shore.py`.

Les nouvelles plantes sont aussi des bandes de quatre dessins : `oyat`, `pre`, `mousse`, `varech`, `champignon`. Les champignons disparaissent après octobre.

Trois autres bandes poussent dans les lochs : `prele`, les tiges qui sortent de l’eau, `myriophylle`, l’herbier du fond, et `paille`, les feuilles couchées sur l’eau, vues du dessus.

9. **Ce qu’on trouve en marchant loin** : `objet-saint-jacques`, `objet-carte-postale`, `objet-tasse` et `objet-hareng` sont sur des cartes, en 440 × 440. `objet-bouilloire`, `objet-bottes` et `objet-caisse` restent dans le paysage, posés sur le bord inférieur de l’image. Tout vient de `tools/draw/walks.py`. L’atelier permet de les placer sur la carte de l’île.

10. **Hector, Agnes, Murdo, Rhona et Donnie** ont deux portraits et leurs poses au travail (`hector-tape`, `agnes-grave`, `donnie-hache`, et `murdo` à `murdo-4` pour un tour de pédales). **Eilidh** n’a que ses deux portraits. Leurs objets sont `objet-disquette`, `objet-poule`, `objet-navette`, `objet-baladeur`, `objet-gravure`, `objet-presse`, `objet-taco`, les gâteaux (`objet-brownie`, `objet-sable`, `objet-banane`, `objet-avoine`) et `objet-coffret`. Le docteur Fraser a ses propres poses, `poule-assise`, `poule-dort`, `poule-picore`. Gordon est le goéland du jeu, avec une frite en plus (`goeland-frite`, dans `tools/draw/animals.py`). Les ardoises du café (`ardoise-cafe`, `ardoise-cafe-2`) et l’affiche du groupe sont écrites à la craie avec la police du carnet. Tout le reste vient de `tools/draw/people3.py`. Les gravures d’Agnes (`gravure-vue` et ses deux suites, le corbeau, le macareux, le mouton, le phare) viennent de `tools/draw/engraved.py`.

11. **Les cassettes et la radio** du fourgon : `van-cassette-ete`, `van-cassette-brahms`, `van-cassette-selon` en 440 × 288, et `van-radio` en 440 × 300. `van-coin`, en 460 × 560, est la camionnette vue de l’arrière. Elle remplace la sacoche dans le coin de l’écran quand on est au volant. Tout vient de `tools/draw/van.py`. Au volant, vu du dehors, on voit la moitié haute de `marcheur-face`, `-quart`, `-cote`, `-quart-dos` et `-dos` : si tu redessines le personnage, il change aussi derrière la vitre. Son visage dans le rétroviseur est un dessin à part, `van-miroir`, dans `tools/draw/people.py`. De face, de trois quarts et dans le rétroviseur, il a trois expressions en plus du repos : `-cligne`, `-sourit` quand on salue ou qu’on klaxonne, et `-grimace` sur un gros cahot.

12. **L’arrivée** : `portrait-passeuse` et sa deuxième expression, `passeuse` et ses poses sur le pont (`-parle`, `-ecoute`, `-billet`), `ferry`, `chambre-valise`, `objet-atlas`, `objet-piquet` et `objet-bocal`. Tout vient de `tools/draw/arrival.py`. Le personnage avec sa valise s’appelle `marcheur-valise-…` et vient de `tools/draw/people.py`. Il n’a ni vent ni pluie, parce qu’il ne sert que sur la jetée.

## Ce qui n’est pas dessiné à plat

Les galets, les filets, les cordes, les caisses et les meubles sont en volume, taillés dans le code avec les mêmes encres. Les objets du dehors sont dans `src/world/leftovers.js`, les meubles dans `src/world/furniture.js`, ce qu’on attache sur le toit du fourgon dans `src/vehicle/roof.js`, les neuf pièces dans `src/world/rooms.js` et ce qu’elles contiennent dans `src/world/rooms.json`. Pour accrocher un de tes dessins au mur d’une pièce, ouvre l’onglet Intérieurs de l’atelier, puis "Ajouter un objet".

## Les dessins qui bougent

Les bêtes et les gens sont animés image par image, à douze dessins par seconde au plus. Chaque pose est un fichier : `mouton-broute`, `iain-salut`, `marcheur-carte`. Tu peux en remplacer une seule, à condition de garder la même taille d'image et les pieds au même endroit, sinon le personnage saute d'un dessin à l'autre.

L'ordre et la durée des poses sont écrits en clair dans le code, sous la forme `'broute 9, broute-2 2, releve 2'` : le nom de la pose, puis le nombre de douzièmes de seconde. Ils se trouvent en haut de `src/world/sheep.js`, `src/world/animals.js`, `src/world/props.js` et `src/player/footController.js`, et dans `ACTS` pour les gens de `src/world/rooms.js`.

## Pour que ça se mélange

L’image de référence est un vieux livre lithographié : quelques encres plates, des formes nettes, et un crayon gras pour les ombres.

- **Une forme, une encre.** L’ombre est une deuxième encre, plus foncée, posée par-dessus. Trois ou quatre encres suffisent pour un personnage.
- **Des plans, comme taillés au couteau.** Un plan a un bord net d’un côté et se perd en grain de l’autre. Là où une arête prend la lumière, laisse un filet clair.
- **Le grain reste dans le passage entre lumière et ombre.** Le reste de la forme est calme. Si tu hésites à ajouter une texture, ne l’ajoute pas.
- **Le contour est franc**, un peu tremblé, sans trait noir et sans bord de pinceau effiloché.
- Les ombres tirent vers le bleu-vert profond, les lumières vers l’os et l’avoine. Dessine un peu plus clair et plus vif que ce que tu veux voir, parce que le jeu assombrit.
- L’orange `#c45a10` à `#ffb347` est réservé à ce qui est allumé, et le corail sert d’accent, en petite quantité.
- Les yeux restent petits, car ce sont le nez et les mains qui jouent la scène.
- Ne dessine pas d’ombre portée, le jeu s’en occupe.

Procreate, Krita (gratuit), des papiers découpés ou un vrai crayon gras scanné à 300 dpi conviennent tous. Le plus utile à scanner est une page A4 frottée au crayon gras noir sur un papier à grain, du plus appuyé au plus léger. Elle remplacerait le grain calculé dans tous les dessins et sur toute l’île d’un seul coup.

## Les dessins faits par le code

`tools/draw/brush.py` est le crayon. Les autres scripts du dossier s’en servent pour dessiner chaque famille, et la commande est écrite en haut de chacun. Après avoir redessiné, `cd src && zsh ../tools/draw/pack.sh` allège les fichiers.
