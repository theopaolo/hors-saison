# Revue finale & Direction créative : *Hors-saison*

> **Objectif :** Synthèse analytique des revues narrative, ludique et technique du projet, arbitrages créatifs et feuille de route de production pour porter *Hors-saison* au niveau **BAFTA Games Awards**, **The Game Awards** et **Overwhelmingly Positive (95 %+)** sur Steam.

---

## 0. Thèse centrale & verdict

**Le véritable sujet de *Hors-saison* est le moment où l’on réalise qu’on est devenu quelqu’un pour les autres.**  
Au début, on a besoin d’une carte pour trouver la maison de Calum. À la fin, on ralentit avant le virage parce qu’on sait que Roy va courir vers la route.

### Ce qui est déjà au niveau BAFTA / TGA (à protéger absolument)
- **Identité plastique et mise en scène** : rendu lithographié, animation image par image à 12 i/s, reflets de fenêtres sur la route mouillée, rafales sur l’herbe et les manteaux, 14 cadres composés au fil de la route (`src/vehicle/rig.js`), intérieurs en maison de poupée (`src/world/rooms.js`).
- **Direction sonore et musicale diégétique** : moteur synchronisé au vilebrequin avec ratés à froid et « seconde qui accroche » (`src/audio/van.js`), ressac synchronisé au relief (`src/audio/place.js`), filtrage acoustique cabine/extérieur, partition adaptative qui respire avec le vent (`src/audio/music.js`).
- **Qualité de voix et mécanique de mémoire spatiale** : sobriété littéraire de `src/story.js` et remplacement progressif des noms officiels de la carte par les noms locaux (`src/world/places.js`, `src/ui/map.js`).
- **Moments purement visuels déjà réussis** : la porte d’Effie qui s’entrouvre d’une largeur de main supplémentaire à chaque visite, la lampe d’Effie qui éclaire le van dans la nuit depuis la colline, la caisse d’objets à l’arrière, les deux tasses réunies au réveil du 15 avril.

### Le fossé actuel
Dans son état actuel, le jeu susciterait des avis du type *« C’était adorable et magnifique, j’aurais aimé qu’il y en ait plus »* (82–88 % sur Steam) plutôt que *« Ce jeu a changé quelque chose en moi »* (95 %+, nominations BAFTA / TGA).  
**La raison fondamentale :** le jeu possède déjà la matière d’un classique, mais **ses meilleurs moments sont racontés au lieu d’être joués**, son métier central (bibliothécaire) reste en surface, l’île évolue trop peu avec le joueur, et des manques produit critiques (sauvegarde, fin du 15 avril, i18n anglaise, confort de lecture) fragilisent la réception grand public.

---

## 1. Analyse croisée des deux audits & arbitrages créatifs

### A. Convergences absolues (certitudes P0)
Les deux analyses — lecture intégrale du code et jeu effectif des trois tournées et des deux fins — convergent indépendamment sur **six goulots d’étranglement majeurs** :
1. **Les scènes émotionnelles pivots de janvier se passent hors-champ** (Roy, cassette d’Iain, lecture du *Marjory* chez Effie).
2. **Le métier de bibliothécaire est trop superficiel** (prêts pré-filtrés, absents après octobre, pas de feuilletage ni de circulation des livres).
3. **La fin « Garder les clés » (15 avril) est cassée** (dialogues d’adieu encore actifs, menu pause bloqué au 1er avril, manière floue de conclure) alors qu’elle recèle la plus belle scène potentielle du jeu.
4. **L’île extérieure change trop peu entre les saisons** (géographie, routines des habitants, météo praticable).
5. **La correspondance avec Ishbel est trop à sens unique** (impossible de lui répondre ou de lui envoyer une photo de la tournée).
6. **Les bloqueurs Steam sont immédiats** : zéro sauvegarde persistante, dialogues temporisés qui disparaissent trop vite, pas d’export du carnet/photos, frictions d’ergonomie.

### B. Apports dramaturgiques décisifs (issus du test joueur)
- **Trop de politesse et d’esprit uniforme** : presque chaque réplique contient une jolie trouvaille ; sur la durée, on entend l’auteur derrière les personnages. Il manque de la **maladresse ordinaire** (une mauvaise journée, un monologue banal, une blague ratée) et surtout **une petite rupture relationnelle suivie d’une réconciliation provoquée par le joueur**, sans mélodrame ni méchant.
- **L’asymétrie du choix final** : sur l’île on a tout construit ; sur le continent on ne connaît rien. Pour que le dilemme *rester / partir* soit déchirant, **repartir doit aussi être une manière d’aimer quelqu’un**.
- **Le feuilletage littéral des livres** : la note d’Ishbel chez Calum (*« Lire les deux dernières pages avant de lui en choisir un. Il faut que le cheval rentre. »*) est le cœur ludique dormant du jeu.
- **La prévisibilité de la grille 3×3** : octobre (livre) → janvier (service) → avril (adieux) au même endroit devient mécanique ; il faut briser la symétrie par des surprises de mise en scène.
- **La puissance du silence** : klaxonner devant la chapelle pour le mari d’Effie sans marqueur ni récompense ; trouver le journal d’Effie sur le siège passager le 15 avril et prendre la route de soi-même.

### C. Angles morts révélés par l’audit du code source
Ces points, faciles à rater lors d’un run rapide, sont critiques pour la cohérence et les objectifs BAFTA / Steam :
- **Localisation anglaise (i18n) absente** : tout est codé en dur en français (`src/story.js`, `index.html`, `src/main.js`, `src/ui/pause.js`). Pour un jeu se déroulant dans les Hébrides écossaises visant les **BAFTA**, **The Game Awards** et **500+ avis Steam**, l’anglais (avec une vraie justesse écossaise/littéraire) n’est pas un bonus : c’est un prérequis.
- **Invisibilité structurelle d’Una et Catriona** : le fait même qu’un testeur attentif ayant parcouru tout le jeu puisse ne pas mentionner Una ni Catriona confirme le diagnostic du code : elles ne sont jamais pointées par la carte ni par Ishbel, et leurs portes n’affichent de marqueur qu’à moins de **1,6 m à pied** (`src/systems/narrative.js:324`).
- **Incohérences cachées dans le code** :
  - Collision exacte entre la position extérieure d’Effie (`src/world/props.js:554`) et la porte de sa cuisine (`src/world/props.js:719`) : on peut finir janvier et avril sur le seuil sans jamais entrer.
  - Cadeaux distribués à l’aveugle le matin de janvier (`src/story.js:439`, `src/systems/home.js:53`) : couverture d’Una et linaigrettes de Catriona reçues même si on ne les a jamais rencontrées ; « photo d’Iain » reçue même si on lui a prêté *Le Diesel marin* ; cadeaux jamais évoqués dans les dialogues.
  - **Sgeir Dhubh (« le Voisin »)** ne s’allume jamais dans le monde 3D extérieur — uniquement sur un shader 2D de fenêtre intérieure (`src/world/rooms.js:80`).
  - **Pellicule photo bloquée à 12 clichés pour toute la partie** (`src/ui/viewfinder.js:4`), non rechargée entre saisons.
  - **Bouilloire du van** : `steam = 20` (`src/vehicle/room.js:450`) n’est jamais lu ni rendu.
  - **Conduite** : phares uniquement automatiques (`src/vehicle/car.js:88`) donc impossibilité de répondre aux appels de phares du facteur ; aucune découverte guidée des clics en cabine, de l’escalade des murets ou de l’accélération du temps ×8 en position assise (`src/main.js:631`).
  - **Post-visite invisible** : 6 des 12 noms locaux et tout le cross-talk `sometimes` sont cachés *après* que la carte a rayé l’habitant (`src/systems/narrative.js:247`).

### D. Arbitrages de direction créative (résoudre les tensions)
| Tension | Arbitrage recommandé |
|---|---|
| **3 mercredis vs. 4–5 mercredis** | Passer à **4 mercredis + l’épilogue du 15 avril** (Octobre → Fin novembre/Décembre → Janvier/Février tempête → 1er avril → 15 avril). 3 journées compressent trop l’attachement et empêchent de placer une vraie rupture + réconciliation, le départ d’Una et une tempête hivernale sans saturer une seule journée. Cible : **2 h 30 – 3 h 30**. |
| **Accepter le silence vs. incarner le mystère du Voisin** | **Ne jamais expliquer** `D. Gillies` ni `Sgeir Dhubh` par du texte. En revanche, **allumer discrètement le rocher en 3D la nuit** (4 minutes, rarement) et permettre un geste silencieux (appel de phares ou lampe d’Effie à la fenêtre) : pur silence, zéro explication, immense résonance. |
| **Aucune récompense pour le klaxon à la chapelle vs. retour sensible** | Zéro marqueur, zéro succès, zéro texte. Simplement laisser le klaxon sonner dans le vallon et éventuellement suspendre une note de musique ou lever deux corbeaux. Le geste n’appartient qu’au joueur. |
| **Ambition des scènes jouables vs. scope réaliste** | Privilégier des mises en scène **tactiles, 2D/cabine/sonores ou réutilisant les systèmes existants** (Roy assis dans la cabine + promenade sur la plage existante ; découpage de pages en gros plan illustré chez Effie ; enregistrement/lecture cassette audio ; feuilletage de livres en overlay papier) plutôt que des cinématiques 3D coûteuses. |

---

## 2. Chantier 1 — Histoire, Dramaturgie & Voix

### 2.1 Rendre jouables les moments intimes (les souvenirs doivent appartenir au joueur)
| Scène | État actuel | Expérience cible |
|---|---|---|
| **Roy et la plage (Calum)** | Choix binaire → 2 lignes au passé dans le carnet. | **En voiture :** Roy saute sur le siège passager, tourne trois fois sur le vieux manteau (si on démarre trop tôt, il perd l’équilibre et regarde avec reproche). **À la plage :** Roy trotte avec toi, rapporte *son* caillou ; tu peux le lancer, essayer de lui en jeter un autre — il revient chercher le premier. **En avril :** retrouver ce même caillou posé silencieusement sur le muret de Calum, sans forcément qu’il soit surligné par le texte. |
| **La cassette (Iain)** | Choix binaire → résumé écrit. | Appuyer sur le bouton rouge du magnétophone ; entendre le déclic, le bruit de ta chaise qui racle, le moment où Iain bafouille les horaires du ferry avant de se lancer quand tu lui poses une vraie question. **En avril :** écouter un vrai court extrait audio de la face B dans le van ou sur le quai (le grincement de chaise au début, puis un souffle ou un rire d’enfant). |
| **Le *Marjory*, page 140 (Effie)** | Choix binaire sur le seuil. | Entrer dans sa cuisine (porte et PNJ séparés). Si tu commences au chapitre 1, lire au rythme d’Effie qui finit tes phrases ; si tu vas page 140, **couper physiquement au couteau à beurre** les feuillets encore joints (glissement souris/stick lent + son de papier épais), attendre qu’elle repose le couteau avant la ligne suivante. |
| **Correspondance avec Ishbel** | Lettres à sens unique. | À la fin de chaque tournée (dans le van, avant de dormir), glisser dans l’enveloppe pour l’hôpital : **1 photo prise pendant la journée** + un court choix de ce que tu lui racontes (un habitant, une trouvaille ou un doute). À la tournée suivante, sa lettre réagit brièvement à ce choix et révèle peu à peu sa propre peur de céder le volant. |

### 2.2 Humain, maladresse & une petite rupture suivie d’une réconciliation
- **Varier les textures de dialogue** : s’autoriser des répliques plates, têtues, répétitives ou maladroites. Qu’Effie soit un jour fermée et n’ait aucune envie de te voir ; que Calum parle trop longtemps d’une clôture ou d’un prix d’agneau sans chute spirituelle ; qu’Iain sorte une blague qui tombe à plat. L’humour existant n’en ressortira que plus juste.
- **Une petite blessure ordinaire** (ex. en tournée 2) : une gaffe anodine du joueur (mentionner un sujet délicat, prêter un livre qui ravive un souvenir trop vif, arriver tard, ou toucher à quelque chose qui appartenait à Ishbel) crée une **distance silencieuse** (porte moins ouverte, réponse courte, pas de thé). C’est au joueur, la tournée suivante, de trouver de lui-même un geste discret pour se rattraper (un livre bien choisi, un objet retrouvé, rester sans rien demander).

### 2.3 Briser la symétrie de la structure
Remplacer le schéma mécanique 3×3 (mêmes 3 personnages aux mêmes 3 endroits) par un **arc en 4 mercredis + épilogue** où les personnages bougent :
- **Tournée 1 (Octobre, brume)** : arrivée, prise en main, premiers prêts, découverte des noms locaux, rencontre amorcée avec Una et Catriona.
- **Tournée 2 (Fin novembre, vent froid / éclaircies)** : la familiarité s’installe, **petite rupture relationnelle**, début du démontage de la librairie d’Una, premier appel au continent depuis *le Bureau des moutons*.
- **Tournée 3 (Janvier/Février, grande tempête atlantique)** : **route principale coupée** (éboulement/eau) imposant un détour de mémoire ; **ruptures de routine** (Calum parti chez Ishbel, Roy seul devant la porte ; ou Effie venue jusqu’au van ; ou Iain à l’abri dans la salle d’attente) ; **les 3 moments intimes jouables** ; dernier passage chez Una avant le camion de février.
- **Tournée 4 (1er avril, lumière d’après-tempête)** : le phare est automatisé depuis la veille (plus de gardien, le journal d’Effie est resté là-haut), la librairie est vide, réconciliation/récolte silencieuse de tous tes gestes passés, choix final entre les clés et le ferry.
- **Tournée 5 — si tu gardes les clés (15 avril, sans liste)** : voir §2.6.

### 2.4 Donner une raison déchirante de repartir
Construire, par **touches minimales**, une présence aimée qui attend le protagoniste sur le continent :
- Une photographie déjà glissée derrière le pare-soleil de la cabine (le joueur peut la regarder en vue intérieure).
- **Activer la cabine téléphonique rouge (*le Bureau des moutons*, `src/world/props.js:347`)** : aujourd’hui purement décorative, elle devient le lieu d’un court rituel facultatif à chaque saison — un appel bref, coupé par les pièces de 10 pence ou le vent, à quelqu’un qui continue de réserver deux places, qui demande quand tu rentres, qui comprend que tu changes.
- Le 1er avril, le choix final devient un vrai dilemme moral et affectif : **rester par amour de Lossay, ou repartir par amour de quelqu’un d’autre**.

### 2.5 Intégrer pleinement Una, Catriona, le facteur & corriger les faux-raccords
- **Amorce organique vers Una et Catriona** : ajouter une mention naturelle dès octobre (ex. une note d’Ishbel sur la vitrine jaune de Kilmoran ou le cahier de Catriona sur le quai ; clochette/lumière/silhouette visibles depuis la route ; agrandir le rayon d’amorce des portes).
- **Conditionner tous les cadeaux (`GIVEN`)** : ne jamais recevoir la couverture d’Una ni les linaigrettes de Catriona sans les avoir rencontrées ; relier chaque cadeau à une vraie phrase (ou un geste explicite de dépôt) ; adapter le cadeau d’Iain en janvier au livre réellement prêté (photo pour *Convois*/*Harengs*, schéma d’injecteur annoté pour *Moteurs*).
- **Rendre le facteur humain** : le croiser au moins une fois arrêté (ex. devant la boîte aux lettres ou le quai) avec 2 ou 3 répliques sobres qui relient les rumeurs de l’île.
- **Signaler discrètement les dialogues inédits** : quand un habitant a encore une réplique `sometimes` ou un nom de lieu à apprendre après sa visite, lui donner une posture/bulle discrète (ou intégrer les noms clés dans le fil principal) afin que le joueur ne manque pas 60 % du texte.

### 2.6 Faire des deux fins le sommet du jeu
- **Fin « Prendre le ferry » :**
  - Conserver et sublimer la transmission de la carte *Pour la suite* (ex. *« Roy s’assoit devant. »*).
  - Faire **vraiment arriver le ferry** au bout de la jetée.
  - Pendant le long plan d’éloignement en mer (`src/render/passage.js:67`), distinguer **une petite silhouette familière du côté gauche du quai** (Iain) qui lève la main, la lampe d’Effie allumée au loin sur la pointe, et le faisceau régulier du phare automatique.
  - Honorer la demande d’Effie : si le joueur klaxonne en passant devant *la Compagnie tranquille* avant d’embarquer, offrir une résonance acoustique/musicale retenue.
- **Fin « Garder les clés » (Mercredi 15 avril, sans liste) :**
  - **Corriger toutes les incohérences** : avancer réellement l’état à une 4e/5e journée dédiée (`round = stay`), mettre à jour le titre du menu pause, remplacer les adieux d’Iain, Calum, Effie et Catriona par des répliques courtes d’installation (**Catriona gomme ton nom de la colonne des départs** ; **la lumière est rallumée dans la librairie de Kilmoran** avec un mot neuf ou la présence discrète d’Ishbel qui a repris le poêle).
  - **Mise en scène de l’ouverture :** réveil dans le van, les deux tasses côte à côte, aucune liste, aucun cercle sur la carte. **Sur le siège passager : le journal d’Effie** (ou un livre à rendre). Le joueur démarre et sait de lui-même où aller.
  - **Clôture claire :** une fois le journal déposé ou la tournée libre savourée, indiquer sereinement le retour au van/à la maison ou le moment où la couverture se referme, suivi d’un **vrai générique en feuilletant son carnet et ses photos**.

---

## 3. Chantier 2 — Gameplay, Tactilité & Cohérence Systémique

### 3.1 Faire du métier de bibliothécaire le cœur ludique (niveau BAFTA Game Design)
Passer d’un menu à 3 choix prédéterminés à un **vrai geste de libraire**, simple, tactile et intuitif :
1. **Un fonds commun sur les rayons du van** (12 à 18 livres au total), consultable dans la fourgonnette ou sur le pas de la porte.
2. **Feuilleter chaque livre en 3 gestes rapides** :
   - La couverture + 4e de couverture courte (2 lignes).
   - **Une page intérieure annotée / marquée** (passage souligné au crayon, trèfle séché, liste de courses, vieux billet).
   - **Les deux dernières pages** (pour vérifier littéralement si le cheval rentre pour Calum, si le naufrage finit bien pour Effie, etc.).
3. **Savoir-faire émergent** : croiser les fiches d’Ishbel, ce qu’on a vu dans les maisons (le tablier, les rosiers, le plan de Leeds, le cahier de morse) et les conversations pour ressentir le déclic *« Ah, ça, ça va plaire à Calum »*.
4. **Circulation et mémoire des livres** : un livre rendu par un habitant revient sur tes étagères **avec sa trace** (un coin plié, une tache de diesel, une addition dans la marge). Si tu le prêtes ensuite à quelqu’un d’autre à la tournée suivante, le nouveau lecteur réagit à la trace laissée par le précédent.
5. **Élargir le lectorat** : prêter aussi à Una, Catriona, le gardien de phare (avant son départ) et le facteur, et rendre tactile le tamponnage de la fiche.

### 3.2 Enrichir la conduite sans jamais trahir la lenteur
- **Réciprocité et commandes tactiles** :
  - Permettre le **contrôle manuel des phares et l’appel de phares** (`L` / commande cabine) + un **geste de salut de la main** au volant quand on croise le facteur sur un *passing place* (il répond en conséquence).
  - Permettre d’entrouvrir la vitre et de régler les essuie-glaces aussi hors vue cockpit (ou de les rendre immédiatement découvrables).
  - Ajouter un retour sonore/physique doux aux chocs (frottement d’herbe/pierre, bruit de suspension) et une vraie résistance sur la tourbe hors-piste.
- **Connaissance de l’île qui devient utile** :
  - **Une route coupée en hiver** (inondation/éboulement) obligeant à prendre le chemin de crête ou la boucle opposée qu’on connaît désormais.
  - **Au moins une vraie barrière à moutons** sur un chemin de ferme (descendre, ouvrir, passer, refermer — un rituel écossais iconique).
  - **Comportements qui évoluent avec la familiarité** : en janvier/avril, Roy reconnaît le bruit de la seconde qui accroche et trotte vers la route avant même l’arrêt ; les habitants te font signe de loin.

### 3.3 Relier les systèmes secondaires isolés à la boucle principale
- **Appareil photo (`src/ui/viewfinder.js`)** :
  - Recharger la pellicule à chaque nouvelle saison (**12 poses par tournée**, pas 12 pour tout le jeu).
  - Permettre un léger zoom/cadrage, la possibilité d’**envoyer 1 photo par lettre à Ishbel**, d’**accrocher 1 ou 2 tirages au mur de l’arrière du van**, et d’**exporter son album photo / carnet** en fin de partie.
- **Arrière du van (`src/vehicle/room.js`, `src/systems/home.js`)** :
  - Rendre visuellement la vapeur de la bouilloire (`steam = 20` existe déjà) et offrir un petit moment de pause/thé qui réchauffe après la pluie.
  - Faire remarquer discrètement par un habitant qu’il a vu ta lampe allumée la nuit dans le van quand le joueur l’a placée à la fenêtre.
  - Permettre de poser quelques trouvailles choisies ou photos sur les étagères.
- **Objets perdus (`LOST`) & trouvailles (`FINDS`)** :
  - Remplacer le halo jaune générique des `FINDS` par des indices naturalistes (reflet, mouette, son discret) et permettre d’en glisser certains dans les lettres à Ishbel (ex. la bruyère blanche) ou d’en parler aux habitants concernés.
  - Donner des pistes diégétiques (une remarque ou des empreintes dans le sable/boue) pour les 4 objets perdus, et **un changement visible une fois rendus** (lunettes portées par Effie, balle près de Roy, sifflet autour du cou d’Iain).
- **Sgeir Dhubh en 3D** : faire apparaître la lueur chaude de 4 minutes sur le rocher en mer certaines nuits (visible depuis la côte, le phare, la plage ou le banc de Morag) ; permettre une réponse silencieuse aux phares ou à la lampe d’Effie.

### 3.4 Faire réellement évoluer l’île extérieure au fil des saisons
Ne plus limiter le changement de saison à la disparition des champignons (`src/world/flora.js:105`) :
- **Palette & flore** : automne rouille/fougères et champignons → hiver givré/herbe rase et bruyère sombre, flaques et vent plus lourd → printemps vert neuf, ajoncs jaune vif, **agneaux** dans les troupeaux de Calum.
- **Lumières & bâtiments** : la librairie d’Una s’éteint dehors en avril (plus de fumée ni vitrine allumée) puis se rallume le 15 avril quand Ishbel la reprend ; le phare change subtilement de rythme/régularité mécanique après le 31 mars et la maison du gardien s’éteint.
- **Faune & habitants** : ajuster la colonie de macareux selon la saison (cohérent avec « sauf quatre ») ; abriter Iain ou Calum (porche, salle d’attente, capuche) lors des gros grains d’hiver au lieu de les laisser figés au même mètre carré.

### 3.5 Garde-fous — Ce qu’il ne faut surtout PAS ajouter
Pour préserver l’âme du jeu :
- **Pas** de système d’argent, d’essence ou de gestion punitive.
- **Pas** de jauge d’amitié ni de score de « bonne réponse ».
- **Pas** de quêtes quotidiennes, de marqueurs GPS intrusifs ni de dizaine de nouveaux PNJ.
- **Pas** d’explication littérale des mystères (`D. Gillies`, `le Voisin`).

---

## 4. Chantier 3 — Correctifs techniques & Standards Steam / Awards

### 4.1 Bugs et incohérences avérés à corriger en priorité
| Problème | Emplacement dans le code | Correctif |
|---|---|---|
| Aucune sauvegarde persistante | `src/ui/pause.js:15` | Sauvegarde auto locale (`localStorage`/fichier Steam Cloud) par tournée + reprise instantanée + sélection de journée après fin. |
| Fin du 15 avril incohérente | `src/systems/home.js:45`, `src/systems/narrative.js:132` | Créer un vrai état `round = stay` avec titre de pause, dialogues du 15 avril, boutique rallumée, et sortie claire vers le générique. |
| Collision Effie dehors / porte cuisine | `src/world/props.js:554`, `src/world/props.js:719`, `src/systems/narrative.js:324` | Dès qu’Effie t’invite à entrer, déplacer l’interaction principale dans la cuisine (et ne plus dupliquer Effie sur le seuil). |
| Cadeaux reçus de PNJ non rencontrés | `src/story.js:439`, `src/systems/home.js:53` | Conditionner `morning` aux PNJ réellement rencontrés et lier chaque cadeau à son dialogue / livre prêté. |
| Pellicule limitée à 12 clichés pour tout le jeu | `src/ui/viewfinder.js:4` | Recharger une pellicule de 12 poses au début de chaque nouvelle tournée. |
| Vapeur de bouilloire orpheline | `src/vehicle/room.js:450` | Connecter `room.steam` à un effet visuel discret dans le van. |
| Librairie d’Una éclairée en avril après son départ | `src/world/props.js:266` | Piloter lumières extérieures et cheminée de la boutique selon la tournée (`round`). |
| Sgeir Dhubh éteint dans le monde 3D | `src/world/rooms.js:80` vs `src/world/props.js` | Ajouter la lueur intermittente sur le vrai rocher `[106, 296]` la nuit. |

### 4.2 Confort joueur, UX & Accessibilité (clé du 95 %+ Steam)
- **Dialogues** : ajouter une option **avance manuelle** (par défaut ou réglable) au lieu de la seule disparition temporisée (`src/systems/narrative.js:69`) + un **historique des échanges** consultable (pour ne jamais perdre une phrase ciselée).
- **Raccourcis PC optionnels** : conserver « tout sur `Espace` » comme cœur minimaliste, mais ajouter des raccourcis directs clavier (`M` carte, `J` carnet, `C` fiches, `H` klaxon, `P` appareil photo, `E` entrer/sortir, `V` vue cabine/extérieure, `L` phares) + remapping.
- **Découvrabilité douce** : enseigner par un micro-geste ou une note d’Ishbel (jamais par un mur de tutoriel) que :
  - les objets du tableau de bord sont cliquables en cabine ;
  - pousser un muret en pierre sèche permet de l’enjamber ;
  - s’asseoir fait défiler la météo et la lumière jusqu’au soir (permettant de voir le crépuscule, le phare, *le Voisin* et l’aurore boréale) ;
  - le quai/ferry est le lieu d’embarquement final.
- **Options Steam attendues** : volumes séparés (Musique / Voix-Ambiance / Moteur), police alternative lisible (en plus de `Reenie Beanie`), qualité graphique manuelle, mode plein écran sans bordure, **export du carnet et des photos**, support complet Steam Deck / manettes.
- **Internationalisation (i18n) & traduction anglaise** : externaliser toutes les chaînes françaises dans une couche i18n propre et produire une version anglaise (idiome écossais retenu, même niveau littéraire que le français). **Indispensable pour BAFTA, The Game Awards et le volume d’avis Steam.**

---

## 5. Matrice Ambitions × Critères de réussite

| Distinction visée | Ce qui fait basculer *Hors-saison* du « nommé honorable » au « gagnant » |
|---|---|
| **BAFTA — Narrative** | Les relations évoluent par les gestes et les objets manipulés (Roy, pages 140+, cassette, photos à Ishbel) ; personnages imparfaits avec une petite rupture/réconciliation ; vrai poids émotionnel au choix de repartir. |
| **BAFTA — Game Design** | Le prêt de livres devient une mécanique originale, tactile et immédiatement lisible (feuilleter les 2 dernières pages, annotations, circulation des livres entre habitants) sans aucune gamification artificielle. |
| **BAFTA — Artistic & Audio** | Déjà quasi au sommet ; parachevé par une vraie évolution saisonnière de l’île, le ferry, la lumière 3D de *Sgeir Dhubh* et l’audio diégétique de la cassette. |
| **TGA — Game Direction / Best Indie** | Cohérence absolue entre conduite, météo, livres, mémoire des lieux et fin de partie ; 3–4 scènes signature immédiatement reconnaissables qui font parler du jeu. |
| **Steam — Overwhelmingly Positive (95 %+)** | Sauvegarde rock-solid, 2 h 30 – 3 h 30 généreuses et denses, zéro bug sur les fins, avance manuelle des dialogues, export des photos/carnet, traduction anglaise irréprochable. |

---

## 6. Feuille de route de production priorisée

### Phase 0 — Fondations & correctifs critiques (en parallèle, dès maintenant)
1. Sauvegarde automatique persistante + reprise de tournée + sélection de journée après la fin.
2. Correctifs de cohérence : séparation porte/dialogue d’Effie, cadeaux conditionnés, pellicule rechargée par saison, vapeur de bouilloire, éclairage extérieur de la librairie en avril, lumière 3D sur *Sgeir Dhubh*.
3. Confort : option avance manuelle + historique de dialogues, raccourcis clavier optionnels, réglages audio/accessibilité, export carnet/photos.

### Phase 1 — Le cœur du gameplay (le métier de bibliothécaire)
4. Refonte du prêt de livres : rayons communs, feuilletage rapide (couverture, page annotée, **deux dernières pages**), objets oubliés entre les pages, circulation d’un livre d’un habitant à l’autre, prêts étendus à Una, Catriona, le gardien et le facteur.
5. Correspondance avec Ishbel : envoi d’une photo + d’un mot à la fin de chaque tournée, réponses adaptées au tour suivant.

### Phase 2 — Les scènes intimes jouables & la dramaturgie
6. Rendre jouables les 3 grands moments : **Roy en cabine et à la plage (son caillou)**, **la cassette d’Iain (enregistrement + face B)**, **le découpage et la lecture du *Marjory* chez Effie**.
7. Structurer l’arc en **4 mercredis + 15 avril** : injecter maladresse humaine + une petite rupture/réconciliation, casser la symétrie des placements, activer **la cabine téléphonique (*le Bureau des moutons*)** et le pare-soleil pour incarner la raison de repartir.

### Phase 3 — Une île qui vit et deux fins inoubliables
8. Évolution saisonnière extérieure (couleurs de flore, agneaux, route coupée en hiver, barrière à ouvrir, phare automatisé, abri sous la pluie) + réciprocité de conduite (phares manuels, salut au facteur, une scène avec lui).
9. Réalisation complète des deux fins : **15 avril** (journal d’Effie sur le siège, zéro liste, Catriona qui gomme le départ, librairie rallumée) et **Ferry** (bateau au quai, silhouette d’Iain à gauche, résonance au klaxon devant la chapelle, générique sur le carnet/reportage).

### Phase 4 — Ouverture internationale & validation joueurs
10. Architecture **i18n** + traduction anglaise de niveau littéraire (avec relecture britannique/écossaise).
11. **Playtests à l’aveugle** avec des joueurs qui ne connaissent pas le jeu : observer les blocages sans intervenir, puis leur demander **le lendemain** ce dont ils se souviennent spontanément — et tailler tout ce qui dilue ces souvenirs-là.
