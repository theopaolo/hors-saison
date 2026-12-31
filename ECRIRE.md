# Écrire pour Lossay

Tous les mots du jeu sont dans `src/story.js`, sauf les noms de lieux (`src/world/places.js`), les trouvailles (`src/systems/finds.js`) et les points ajoutés sur la carte (`src/points.js`).

## Comment le fichier marche

- `ARRIVAL` contient la traversée : les trois pages de la lettre d’Ishbel, les répliques de la femme du bateau et ce qu’on lit sur la jetée. L’ordre et le rythme sont dans `src/systems/arrival.js`.
- `ROUNDS` contient les trois saisons. Chacune a sa page de carnet, un mot d’Ishbel et une lettre, prête dans la sacoche une fois les trois visites faites. Poster la lettre fait passer à la saison suivante, et `ENVELOPE` contient la phrase qui prévient avant. En hiver, la lettre vient après la journée avec Roy. On peut rester sur l’île et reprendre la lettre dans la sacoche.
- `CARDS` contient les fiches d’Ishbel. Elle n’a recopié que les prêts qui comptent. La dernière lettre ajoute `MY_CARD` dans la boîte.
- `NOTES.places` contient les mots d’Ishbel au volant, `SIGHTS` les lectures en chemin et `BEACH` les pages écrites à la plage.

## L’atelier

`npm run atelier` ouvre toute l’histoire sur une page, à l’adresse http://127.0.0.1:5280. On y voit les journées côte à côte, l’arbre des répliques de chacun, la carte avec ce qu’on y trouve, et qui parle de qui.

Un clic sur un texte permet de le changer, avec sa traduction. L’atelier écrit directement dans `src/`, à la place exacte du texte, puis relance `tools/story.mjs`. Le bouton "Annuler" défait les derniers changements tant que l’atelier reste ouvert.

Dans **Dialogues**, choisis un personnage et ouvre **Fiche personnage**. Le panneau suit le personnage quand tu passes de l’un à l’autre. Clique sur **Modifier**, puis sur **Enregistrer**. Si tu changes de personnage avant d’enregistrer, ton brouillon t’attend dans le même onglet.

Ces fiches de travail restent dans [personnages.json](tools/atelier/personnages.json), hors du jeu et de l’atelier public. Garde les idées à confirmer dans **Pistes à explorer**. La fiche de prêt tenue par Ishbel est un document du jeu et se modifie séparément.

- `notes.json` garde tes avis et tes notes. Une note suit son texte quand il change.
- `scenes.json` décrit les moments écrits dans le code, comme la cassette d’Iain ou le jeudi avec Roy : qui parle, quel jour, à quelle condition. Une nouvelle scène de ce genre s’ajoute là à la main.
- `positions.json` contient la place des gens et des objets, relevée une fois dans le jeu. Il faut la relever de nouveau si le décor bouge.

## Les points de la carte

Dans **Carte**, le bouton "Ajouter un point" pose un point au milieu de la vue. Clique sur la carte pour le placer, donne-lui un nom et un texte, puis choisis ce que c’est :

- **Pensée** : le texte vient au-dessus de ta tête quand tu marches, une seule fois. Elle peut attendre un endroit, un temps, une saison, un animal tout proche, ou le moment où tu t’arrêtes. Sans endroit, elle peut venir partout sur l’île.
- **Point d’intérêt** : rien de nouveau dans le décor. On s’approche, on regarde, et le texte s’affiche.
- **Objet** : la même chose avec un dessin posé là, à la hauteur que tu choisis.
- **Carte** : un dessin à ramasser, qui devient une carte dans le carnet.

"Mettre dans le jeu" écrit le point dans `src/points.js`. "Garder comme piste" le range dans `tools/atelier/pistes.json`, que le jeu ne lit pas. Les pistes ont un contour en pointillé sur la carte. On peut changer d’avis dans les deux sens, et changer un objet en carte ou en pensée sans rien réécrire. Un texte tient en 150 signes.

Le jeu laisse 14 secondes de silence entre deux pensées, et 80 secondes avant une pensée qui peut venir partout. Ces durées sont en haut de `src/systems/thoughts.js`.

**Dessins** montre toutes les images du jeu. Un clic sur l’une d’elles dit où elle sert et permet de la poser sur la carte. Un nouveau dessin placé dans `src/art` y apparaît au chargement suivant.

## Les intérieurs

L’onglet **Intérieurs** montre les neuf pièces telles que le jeu les construit : la salle d’attente, la librairie, chez Effie, chez Calum, l’épicerie d’Hector, l’atelier de gravure d’Agnes, l’atelier de tissage de Murdo, chez Rhona et le café de Donnie. Choisis un jour en haut pour voir ce qui change d’un mercredi à l’autre.

- Fais glisser un objet pour le déplacer. Ce qui est posé dessus suit, et son texte aussi. Une tasse lâchée au-dessus d’une table se pose sur la table. Avec Maj, l’objet monte et descend. Les flèches le déplacent d’un centimètre.
- "D’en haut" enlève le toit. C’est la vue la plus commode pour placer un meuble en profondeur. La molette agrandit l’image.
- Un clic sur un objet ouvre sa fiche : son nom, ses mesures, sa couleur, les jours où il est là, et si on peut passer au travers.
- "Ajouter un objet" propose les meubles du jeu et les dessins de `src/art`.
- Une moufle marque chaque texte à lire. Dans la fiche d’un objet, "Ajouter un texte à lire en le regardant" en écrit un nouveau. Un texte vaut pour toute l’année, ou change à chaque mercredi.

Chaque geste est enregistré tout de suite, et "Annuler" le défait. Si un meuble empêche d’atteindre quelqu’un ou un texte, l’atelier le signale en rouge en haut de la liste.

Les objets sont dans `src/world/rooms.json`, une ligne par objet, et les phrases dans `INSIDE`. Quelques objets servent à l’histoire, comme les lunettes d’Effie : on peut les déplacer, pas les supprimer. Les murs, les fenêtres et la lumière se changent dans `src/world/rooms.js`. Pour un nouveau genre de meuble, ajoute une entrée dans `src/world/things.js`, et l’atelier le proposera.

## L’arrière du van et la fin

- `ROOM` contient les noms des choses, ceux qui s’affichent quand on les montre.
- `GIVEN` dit qui donne quoi, et quand. `morning` attend sur le lit au réveil. Le reste arrive à la fin d’une visite.
- `ENDING.offer` est la proposition d’Ishbel, après sa dernière lettre. `stay` est la page du carnet si on garde les clés. `advice` contient les trois conseils au choix si on prend le ferry. Le conseil choisi reste sur la couverture quand elle se referme.

Une nouvelle chose à poser demande un nom dans `ROOM`, une ligne dans `GIVEN`, un dessin `cadeau-<nom>` et sa taille dans `GIFTS`, en haut de `src/vehicle/room.js`.

## Ce qu’on trouve en marchant

- `VILLAGERS` : les gens qu’on trouve à l’intérieur, Una, Catriona, Hector, Agnes, Murdo, Rhona et Donnie. Eilidh y est aussi, mais elle n’a pas encore de maison. Le jeu l’ignore tant qu’elle n’est pas dans une pièce de `src/world/rooms.json`, et l’atelier montre sa place prévue sur la carte (`homes` dans `positions.json`). Pour chaque mercredi, `greet` est la première phrase, `asks` les questions qu’on peut poser (une seule fois chacune) et `lines` le reste de la conversation. Un mercredi vide `{}` veut dire que la personne n’est pas là.
- `INSIDE` : les neuf endroits où l’on entre. Dans `what`, chaque chose a une phrase pour les trois mercredis, ou une phrase par mercredi. `null` veut dire qu’il n’y a rien à voir ce jour-là. La place de chaque texte est dans `src/world/rooms.json`, sous le même nom.
- `LOOKS` : les choses à regarder dehors, sous 150 signes, car on les lit debout. Leur place est dans `src/world/outside.js`.
- `LOST` : les objets perdus. `found` est ce que tu vois en le ramassant, `reply` ce que répond la personne quand tu le lui rends.
- `HUTS` : les trois armoires rouges à gâteaux du bord de la route. Pour chaque mercredi, `see` est ce qu’on voit en ouvrant et `cakes` les deux gâteaux au choix, avec la phrase qui suit. On en prend un par tournée. Leur place est dans `src/world/outside.js`.
- `KNOCKS` : une phrase par porte fermée jusqu’à Pâques.

## Le fourgon

- `ROOF` : ce qu’on attache sur le toit. L’objet attend près de la roue quand on revient au fourgon. `name` est l’action proposée et `text` la phrase qui suit. Le flotteur vient quand on l’a ramassé, le fanion, le géranium et le moulin quand on a rendu son objet perdu à Iain, Effie ou Catriona, la chaise en janvier si on connaît Una, la poutre quand Calum en parle, et l’antenne après la réparation de la radio. Ces conditions sont dans `src/main.js`, les formes dans `src/vehicle/roof.js`.
- `RADIO` : la radio du tableau de bord. Elle s’allume toute seule après une minute et demie de route. Dans `waves`, chaque annonce a deux versions : `cut` s’arrête avant le mot important, et `full` finit la phrase une fois la radio réparée. `ask`, `reply` et `far` sont la conversation avec Hector (`far` si le fourgon est garé trop loin de l’épicerie).
- `gift` dans une question de `VILLAGERS` : la personne te donne un objet en répondant. `gift: 'disquette'` dépose la disquette d’Hector dans la caisse, sur le lit du fourgon. Un nouvel objet demande un nom dans `ROOM`, une taille dans `GIFTS` (`src/vehicle/room.js`) et un dessin `cadeau-<nom>`. Ce qu’on ramasse en promenade se range tout seul, à la place prévue dans `NOOKS`, au même endroit du code.
- `RADIO.tapes` : les cassettes. `got` s’affiche quand on la reçoit, `text` la première fois qu’elle passe. Dans `VILLAGERS`, une question qui porte `tape: 'brahms'` donne cette cassette. Une nouvelle cassette demande une entrée ici, un dessin `van-cassette-<nom>` et un son `src/sound/tape/<nom>.m4a`.

## Trois visites chez la même personne

Dans `PEOPLE`, chaque personne a ses habitudes et ses propres souvenirs. On peut passer chez les trois dans n’importe quel ordre. La fonction `visit` choisit les répliques du jour.

1. En octobre, la personne dit ses `greet` dans l’ordre. Tu lui tends un des trois livres de `offers`. Elle répond avec `on`. Le livre qu’elle te rend contient un `slip`, un papier oublié entre les pages.
2. En janvier, `winter.returns` reprend un détail du livre choisi. La personne te demande un service dans `ask`. Chaque réponse de `choices` donne lieu à une réplique, `reply`, puis à un souvenir dans le carnet, `memory`.
3. En avril, la première réplique vient du choix de janvier, dans `april`. Les adieux suivent dans `spring.goodbye`. Garde une petite chose à dire à qui s’attarde, dans les `lines` de la saison.

En octobre, `sometimes` glisse une phrase entre deux répliques habituelles, une seule fois. La condition `when` peut être `rain`, `rainOut` (il pleut et tu es dehors), `rainIn` (il pleut et tu es à l’abri), `dusk`, une personne déjà vue (`iain`, `calum`, `effie`) ou un livre laissé à quelqu’un (`coeur`, `roses`…).

Quand il pleut fort et la nuit, Iain se met à l’abri dans la salle d’attente et Calum rentre chez lui avec Roy. Leurs répliques doivent donc marcher dehors et dedans, sauf celles qui portent `rainOut` ou `rainIn`. La règle est dans `indoors`, dans `src/systems/journey.js`.

Un nom entre accolades, comme `{voisin}`, est un lieu. Il s’affiche à la main, et l’entendre l’inscrit sur la carte.

## Des questions à choisir

Après la visite, `asks` contient les questions qu’on peut poser à quelqu’un, six au plus. Chacune ne sert qu’une fois et demande un dessin (`art`), la question (`name`, 34 signes) et la réponse (`reply`). Avec `after`, une question attend que le joueur ait vu ou entendu quelque chose, par exemple le piquet dans la forêt. Les conditions sont dans `ERRANDS`, en haut de `src/systems/narrative.js`. Une question de ce genre, si on ne l’a pas posée en automne, reste disponible en hiver et au printemps. Les questions s’écrivent dans la carte de la personne, sous sa réplique, trois à la fois. Celles qui ont un `after` passent devant. À partir de deux, "Rester un peu" donne les `lines` dans l’ordre. "J’y vais" ferme toujours la conversation.

Personne ne dit deux fois la même chose. Quand quelqu’un n’a plus rien de neuf, la conversation se termine et le signe au-dessus de sa tête disparaît jusqu’à la prochaine nouveauté. `node --test tools/tests/talks.test.mjs` joue toutes les conversations du jeu et le vérifie.

Une réplique entre parenthèses est un geste : on la voit, personne ne la dit.

Un `~` au début d’une réplique montre la deuxième expression de la personne. Le signe ne s’affiche pas dans le jeu. Il s’ajoute ou s’enlève dans l’atelier, comme le reste du texte. Iain chuchote derrière sa main, Calum quitte la colline des yeux pour te regarder, Effie sourit, Una regarde ailleurs avec un livre, Catriona montre ses dents, Hector devient timide, Agnes baisse les yeux, Donnie rit. Rhona, Murdo et Eilidh ont un sourire en coin. À sa porte, avant que tu lui prêtes un livre, Effie n’a qu’une expression.

`asks` peut se trouver en octobre, dans `winter` et dans `spring`. Dans l’atelier, "Ajouter une question" se trouve sous les répliques de chaque journée. On peut aussi cliquer sur une réplique et choisir "En faire la réponse à une question".

## Exemple : une phrase de plus pour Calum

Tu as laissé la baleine à Effie, et Calum l’apprend. Dans `PEOPLE`, chez Calum, il a suffi d’une ligne dans `sometimes` :

```js
{ when: 'baleine', say: 'Tu as laissé le livre sur la baleine à Effie ? Il y en a une qui s’est échouée ici. Toute l’île est descendue sur la plage et personne n’a pensé à prendre une corde.' },
```

Lance ensuite `node tools/story.mjs`. Il vérifie les parcours de chaque lecteur, la longueur des répliques, les noms de lieux et les dates des prêts. Pour entendre cette phrase, ouvre le jeu avec `npm run dev`, prête la baleine à Effie, puis reste bavarder avec Calum.

## Les voix

- **Iain** vend et embellit ses histoires. Il en dit trop et transforme les objets en argument de vente. Son humour vient de l’exagération, pas des mesures.
- **Calum** répond par des gestes pratiques et laisse Roy porter ce qu’il ne dit pas. Un chiffre peut lui servir à éviter une nouvelle, pas à remplir chaque réplique.
- **Effie** donne des ordres courts, se répète et revient au sucre ou à la mer.
- **Ishbel** écrit de façon pratique, avec un humour discret. Sa tendresse et sa peur de perdre son indépendance passent par ce qu’elle corrige, garde ou transmet, pas par des additions.
- **Una** parle de livres, de cartons et de déménagement. Elle plaisante au moment où un autre soupirerait. Les étagères sont des objets, pas une grille de calcul.
- **Catriona** a dix ans et prend ses observations au sérieux. Son registre peut être exact sans que chaque phrase devienne un relevé.
- **Hector** donne ce qui peut être copié et raconte aussi ce qui a raté. Il explique avec des objets concrets.
- **Rhona** se plaint du temps puis l’oublie au soleil. Elle regarde les mains et soigne par des gestes pratiques.
- **Murdo** montre avec ses pieds et ses mains, puis recommence. La musique et le rythme du métier portent sa voix, pas les mètres tissés.
- **Agnes** est timide et demande pardon. Sa précision peut servir un détail gravé, pas transformer chaque phrase en mesure.
- **Donnie** fait goûter avant de discuter. Gordon est un collègue, pas un faire-valoir chiffré d’ancienneté.
- **Eilidh** fait répéter et ne traduit pas. Aucun mot gaélique n’est écrit tant que personne ne l’a relu.
- **Roy** existe par ses gestes et ses choix. Ne pas lui prêter une voix humaine ni des raisonnements chiffrés.
- **Le carnet et les pensées** sont à la première personne. Ils notent ce qui a été vu ou ressenti physiquement, sans commentaire abstrait ni inventaire de détails.

## Ce qu’on évite

Personne ne dit ce qu’il ressent, et personne n’explique l’île. On peut taire ce que quelqu’un ressent, mais on dit toujours de quoi il parle : un livre, un moteur, un touriste. Une blague doit se comprendre à la première lecture, sans connaître la suite. Si une phrase pourrait finir sur une carte postale, on la remplace par un geste, un objet ou une chose vue. Les dates et les nombres ne servent que d’indice ou à montrer un changement, pas à faire étalage de précision. On n’invente pas de nom gaélique, on n’accorde rien au masculin ou au féminin quand on s’adresse à toi, et une réplique tient en 220 signes.

## Ce qu’on ne peut pas inventer à ta place

Trois lignes suffisent, en français ou en anglais. Garde les mots exacts et les détails qui ne servent à rien.

1. **Un souvenir de l’île.** Un endroit où tu as fait halte sans raison. Qu’est-ce qu’il y avait par terre, et qui est passé ?
2. **Une vraie conversation** avec quelqu’un de là-bas, au comptoir ou au bord d’une route. Note ce qui a été dit, puis le moment où la personne a changé de sujet.
3. **L’odeur d’un véhicule** où tu as passé des heures, chauffage allumé et manteau mouillé. Que reste-t-il dans la boîte à gants au bout de vingt-six ans ?
4. **Quelqu’un qui t’a raconté deux fois la même histoire.** Qu’est-ce qui avait changé la deuxième fois, et qu’est-ce que tu as répondu ? Ce sera pour Effie.
5. **Un livre que tu n’as jamais rendu**, ou qu’on ne t’a jamais rendu. Où est-il en ce moment ?
6. **Un endroit où tu n’étais pas d’ici.** À quel détail as-tu compris que les gens s’étaient habitués à toi ?
