# Hors-saison

*Une place dans la tournée*

Ce cahier de direction narrative et de conception du jeu, daté du 29 décembre 2026, révèle les deux fins.

> En octobre, on consulte la fiche de Calum pour savoir quoi lui apporter. En avril, on ralentit avant le virage parce qu’on sait que Roy va courir au-devant du fourgon.

Ce cahier croise les observations faites en jouant avec une lecture du code et des dialogues de la révision `bea39ad`. Les scènes proposées sont racontées au présent pour en faire sentir le rythme. Les références en fin de section renvoient au jeu tel qu’il existe.

## 01. Ce qui mérite une place dans le jeu

Le meilleur ajout à *Hors-saison* tient sur le siège passager. C’est le vieux manteau de Calum. Si on le pose là en janvier, qu’on laisse Roy s’y installer et qu’en avril il le rapporte de lui-même, le joueur aura une histoire à raconter.

### Là où les deux critiques se rejoignent

Le jeu sait déjà donner de l’importance à une chose ordinaire. Une adresse au dos d’une enveloppe nous apprend qu’Effie nous considère comme quelqu’un de chez elle. Mais le carnet va parfois trop vite. À peine a-t-on choisi la page 140 dans la sacoche qu’on y lit déjà le souvenir d’un après-midi entier passé à lire ensemble.

Le joueur ne prête que trois livres, tous en octobre. Il choisit chaque fois entre trois titres déjà sélectionnés pour la personne en face de lui. Or Ishbel a pris soin de noter qu’il faut vérifier le sort du cheval. Pourquoi le lecteur de sa fiche ne pourrait-il pas ouvrir le western à la dernière page ?

Chaque visite suit le même rythme. Une réplique amusante, une confidence, puis une réponse très juste au retour suivant. À la troisième porte, le joueur risque d’attendre la chute au lieu d’écouter la personne. Laisser une question en suspens, un prix d’agneau sans commentaire, un thé servi en silence.

### Ce que la seconde lecture apporte

Une part de l’île existe déjà derrière des portes qu’on risque de manquer. Des cadeaux peuvent apparaître avant qu’on connaisse la personne qui les offre. Et des objets sur lesquels on s’est arrêté, comme la bruyère blanche, pourraient prolonger une conversation bien après la visite.

**Première décision proposée.** Suivre Calum et Roy d’octobre à avril, avec un livre, un trajet et deux suites possibles. En parallèle, sécuriser la reprise de partie et corriger le 15 avril. La taille de la bibliothèque et le nombre de tournées dépendront de ce premier essai.

> Le lendemain de la partie, de quoi parlera-t-on en premier ? De ce que Calum nous a dit ou de ce qu’on a fait pour Roy ?

[Le prêt et le service](src/systems/narrative.js#L247) / [La fiche de Calum](src/story.js#L88) / [Les voix](ECRIRE.md)

## 02. Ce que l’on garde, ce que l’on corrige

À Lossay, la carte finit par appeler le port "l’Attente". Ce changement d’écriture est un modèle pour le jeu entier. Un endroit familier prend un second sens à cause d’une personne.

### Garder le temps de regarder

Les quatorze cadrages de route font varier la taille du fourgon dans le paysage. La pluie sur la vitre, un changement de régime et les longs silences de la musique laissent au joueur le temps de repérer une lumière. Garder les dessins à poses successives, la matière imprimée et ce contraste entre la cabine et le dehors. Quand un manteau bat au vent, laissons Calum parler du prix de la laine.

On entend les ratés du moteur à froid, puis le ressac s’assourdit quand on ferme la vitre. Laisser la partition adaptative se retirer chaque fois qu’un son familier donne une information au joueur.

### Corriger le diagnostic avant de produire

**La cuisine d’Effie est déjà meublée.** Son fauteuil et ses gestes de lecture existent. On peut pourtant achever une visite dehors, car le jeu propose de parler à Effie dès qu’on est à moins de 3,4 mètres. Il faut s’approcher à moins de 1,6 mètre pour que la porte prenne le dessus.

**On voit la seconde accrocher.** Le levier hésite et tremble. Les essuie-glaces changent avec la pluie et se règlent depuis la cabine. On peut déjà klaxonner au volant et à la manette. Commencer par faire découvrir ces gestes et permettre de répondre au facteur.

**Les cadeaux ont parfois une suite.** On peut remercier Una pour sa couverture et Catriona pour ses fleurs. Ce qui manque en amont, c’est le moment où chacune décide de nous les laisser.

> Éviter de refaire ce que le jeu sait déjà faire. Une animation de salut existe pour Iain. La question décisive est de savoir si on la distingue depuis le bateau.

[Cadrages](src/vehicle/rig.js#L12) / [Cabine](src/vehicle/cabin.js#L304) / [Musique](src/audio/music.js#L1) / [Portes](src/systems/narrative.js#L324) / [Carte](src/ui/map.js#L70)

## 03. Les mercredis de Lossay

Le jeu actuel fait jouer trois mercredis. Le premier essai conserve ces dates et ajoute le lendemain promis à Calum. Une seule nouvelle tournée complète mérite ensuite d’être comparée à cette version courte.

### 15 octobre 1997. Chercher son chemin

Ishbel donne trois noms. On vérifie une fin de western, on négocie une histoire de guerre et on rencontre Effie sur le seuil. Au retour, une enveloppe attend sur le lit pour qu’on y glisse ce qu’on a envie de raconter.

### 26 novembre. Une tournée à l’essai

Une seule adresse est entourée, pour une réservation. Le livre attendu circule déjà chez quelqu’un d’autre. Chez Una, il reste la trace d’une étagère au mur. Sur le chemin du retour, on peut appeler le continent. Cette journée mérite sa place si le joueur prend une initiative que le jeu ne lui a jamais demandée.

### 7 et 8 janvier 1998. Rester plus longtemps

Le grain pousse Iain à l’abri pour sa cassette. Effie veut lire et Calum demande un service pour le lendemain. Les visites restent possibles dans n’importe quel ordre. Le jeudi matin, le vent tombe et le ferry de Calum peut partir. On a quelques heures à passer avec Roy, sans tournée à finir.

### 1er et 15 avril. Savoir où aller

Le phare vient de passer en automatique. Les prêts cèdent la place aux adieux. Seule la personne qui garde les clés joue le 15, sans liste. Celle qui part laisse une fiche à la relève.

> Couper novembre si la nouvelle visite répète octobre. Conserver alors la réservation en janvier et l’appel lors d’une halte. La tempête doit changer un trajet, sans ajouter une journée d’attente.

[Dates actuelles](src/story.js#L4) / [Le lendemain de Calum](src/story.js#L278) / [Intention du concept](CONCEPT.md#L19)

## 04. Est-ce que le cheval rentre ?

Le métier de bibliothécaire devrait apprendre au joueur à faire attention aux autres. Pour le vérifier, les neuf couvertures existantes offrent déjà assez de matière.

### Un rayon que l’on peut parcourir

À l’arrêt, on ouvre le rayon depuis la sacoche ou l’arrière du fourgon. Les dos des livres restent dans le même ordre. Pour chaque titre, préparer une couverture, quelques lignes au dos et une double page qui justifie qu’on l’ouvre. Une fiche facilement accessible rappelle les habitudes du lecteur. On peut aussi tendre un livre sans l’avoir lu.

### Trois manières de connaître Calum

**Sept hommes au canyon.** Sur la dernière page, le garçon remet le licol à son clou. À la ligne suivante, le cheval pousse la porte de la cuisine. Quand Calum rend l’exemplaire, il en a plié le coin pour la prochaine personne qui se posera la question.

**La Piste d’Abilene.** Au retour, on découvre l’addition de Calum en marge. Il manque une bête. Le joueur peut refaire le calcul et montrer la page à Catriona, qui tient elle aussi des comptes.

**Tailler ses rosiers.** Le jardinage touche un souvenir que Calum n’avait pas demandé à partager. Il écourte la visite. Quand on revient, le sécateur est sur la table. Si on reste un peu, Calum sort une deuxième tasse.

### Un livre passe de main en main

Au premier essai, faire circuler un seul exemplaire en hiver. Il garde sa page pliée ou son addition. Le tampon reste facultatif pour qui préfère enchaîner les prêts. Un titre inattendu peut ouvrir une conversation. Aucun lecteur ne rend de verdict sur le choix.

> Ouvrir le rayon pendant l’essai et se taire. Si quelqu’un cherche la fin du western de sa propre initiative, le métier commence à exister.

[Les neuf titres](src/story.js#L41) / [Les trois retours](src/story.js#L272) / [Le tablier](src/story.js#L587) / [Le tampon](src/ui/cards.js#L16)

## 05. Un jeudi avec Roy

"Tu fais quoi, toi, demain ?" Le mot important est le dernier. En l’état, le calendrier passe du mercredi 7 janvier au mercredi 1er avril. Le joueur n’a jamais eu le caillou qu’on lui demande de reconnaître.

### Mercredi soir

Quand on déplie la serviette de Calum, deux biscuits tombent. On choisit la voiture ou la plage. Si on a terminé la tournée ailleurs, le petit plan de Calum rappelle où retrouver Roy au matin. On dort là où on a garé le véhicule.

### Si on a choisi la voiture

Le manteau prend la place du passager. Roy tourne une fois, deux fois, hésite, recommence. Si on démarre, il s’appuie contre le dossier et nous regarde. On peut s’arrêter ou continuer. En vue extérieure, le museau apparaît à la fenêtre et on entend les griffes sur le siège. À chacun de choisir où s’arrêter.

### Si on a choisi la plage

Roy apporte un galet blanc traversé d’une veine sombre. Le premier lancer suffit. Si on lui en jette un autre, il passe à côté, revient vers le premier et attend. Le chien peut repartir avec son galet même si on ne lui en a lancé aucun.

### Au virage, en avril

Après le trajet en voiture, Roy file chercher le manteau au bruit de la seconde. Après la plage, le galet veiné est sur le muret. Laisser le joueur s’en apercevoir avant que Calum parle. Si la sortie a été écourtée, garder seulement ce que Roy et le joueur ont réellement partagé.

> Laisser quelqu’un reprendre la partie au milieu de la promenade. Il doit retrouver Roy là où il l’avait laissé, sans recevoir une deuxième paire de biscuits.

[Les deux promesses](src/story.js#L280) / [Roy sur l’île](src/world/animals.js) / [Le moteur](src/audio/van.js#L164)

## 06. La page d’Effie

En octobre, une allumette brûlée dépasse du *Trois-mâts Marjory*. À partir de la page 140, les feuillets sont encore attachés. Le jeu a déjà trouvé comment raconter la dernière lecture du mari d’Effie.

### Le seuil en octobre, le fauteuil en janvier

Pour la première visite, garder la porte entrouverte. Quand Effie invite à entrer en janvier, elle se retire du seuil. En s’approchant, on peut pousser la porte, puis lui parler près du fauteuil. On peut ressortir pour chercher le livre et reprendre la scène à son retour. Une seule Effie attend à la fois.

### Deux façons de passer l’après-midi

**Au premier chapitre**, la première ligne apparaît sur le papier. Quand on laisse traîner un peu la page, Effie termine la phrase. Si on tourne tout de suite, elle proteste et retrouve la ligne du doigt. La fois suivante, on peut attendre exprès.

**À la page 140**, le feuillet résiste. Effie tend la main. On lui passe le couteau à beurre puis on tient le livre ouvert pendant qu’elle coupe. Dès que la lame touche la soucoupe, on peut tourner la page. Un appui suffit, sans geste de précision ni limite de temps.

### Ce qui reste en avril

Si l’on a repris au début, l’allumette attend toujours à la page suivante, après la 139. Si Effie a ouvert les feuillets, elle peut dire que le capitaine a pris notre accent. Garder une seule de ces conclusions. Sur le chemin du retour, devant la chapelle, le joueur choisit s’il donne le petit coup de klaxon demandé.

> En octobre elle demandait de passer au pas pour le laisser dormir. En avril elle demande de lui dire au revoir. Le même tronçon de route raconte le temps passé.

[L’allumette](src/story.js#L325) / [La lecture](src/story.js#L345) / [Le fauteuil](src/world/rooms.js#L321) / [Le seuil](src/world/props.js#L558)

## 07. La première minute de la cassette

Iain sait vendre une traversée. Dès qu’il essaie de raconter une histoire à sa petite-fille, il récite les horaires du ferry. On peut faire de son embarras la première chose drôle que le joueur provoque lui-même.

### En janvier, dans la salle d’attente

La pluie frappe la vitre. On appuie sur le bouton rouge du magnétophone, puis on tire la chaise près d’Iain. Il regarde les bobines, inspire et donne une heure de départ. Si on attend, il ajoute l’heure d’arrivée. La sacoche laisse choisir une question quand on veut.

Si on lui parle de son premier voyage, il raconte le pyjama sous le pantalon. Si on lui demande quand il a su nager, il raconte la corde que sa sœur déplaçait à chaque marée. Garder le temps mort avant la confidence.

### Il faut pouvoir recommencer

Essayer une prise ratée. Iain tend la main vers la touche d’arrêt. On peut couper et lui laisser choisir quand reprendre. S’il réclame le silence, une chaise rapprochée fait l’affaire. La cassette définitive garde le rythme de la prise qu’on a conservée.

### À la prochaine écoute

En avril, le bruit de chaise revient avant la première réponse. Sur la face B, une petite chaise racle le sol à son tour. Puis la bande rembobine, juste assez pour le refaire. Attendre avant de relancer la musique.

Un déclic, deux bruits de chaise et les répliques écrites permettent d’essayer la scène sans microphone ni doublage complet. Le mouvement des bobines et les sous-titres sonores doivent rendre le rappel compréhensible sans le son.

> Si la chaise n’a pas bougé pendant la prise retenue, la petite imite autre chose. Elle annonce très sérieusement le prochain départ du ferry.

[Les deux histoires](src/story.js#L206) / [La face B](src/story.js#L229) / [La salle d’attente](src/world/rooms.js#L236)

## 08. Les trois timbres d’Ishbel

Ishbel a mis trois timbres dans la boîte alors qu’un seul suffit pour renvoyer la liste des prêts. En janvier, le carnet affirme déjà qu’on lui écrit de longues lettres. Dès la première enveloppe, laisser le joueur choisir ce qu’il a envie de confier à Ishbel.

### Avant la nuit

La liste est remplie. On peut la poster telle quelle, y glisser un tirage ou y joindre une trouvaille légère. La bruyère blanche a déjà sa raison d’être. Sur sa fiche, on lit que le règlement de l’hôpital ne parle que des bouquets.

Garder une copie du cliché dans le carnet. Si le joueur choisit une photo, la réponse d’Ishbel peut porter sur le lieu ou la saison, que le jeu connaît. Éviter de lui faire reconnaître quelqu’un qui se trouvait peut-être derrière le photographe.

### Une réponse qui lui ressemble

Après la bruyère, une phrase possible sur le dos de la liste de janvier serait "L’infirmière m’a trouvé un vase. Elle a dû vider son pot à crayons." Si on a envoyé la liste seule, Ishbel peut en corriger un détail et ajouter une nouvelle de son couloir. Elle reste présente par son écriture.

Laisser Ishbel s’inquiéter des gestes du métier. Elle redemande combien de fois on débraye en montant au col. Quand le médecin pose son stylo en avril, on comprend ce qu’elle avait commencé à compter.

### Sur le continent, quelqu’un garde les places

Le verre de mer rappelle les bouteilles consignées et le prix du cinéma. Garder derrière le pare-soleil un billet pour deux. Au Bureau des moutons, un appel facultatif sur le continent suffit à faire entendre une habitude commune.

> "J’ai pris les places du bord. Tu te lèves toujours avant la fin pour voir qui a fait la musique."

[Les timbres](src/story.js#L13) / [Le verre et la bruyère](src/systems/finds.js#L9) / [Le téléphone](src/world/places.js#L23) / [La cabine](src/vehicle/cabin.js#L181)

## 09. Les gens qu’on peut manquer

La carte barre une adresse dès que le prêt est fait. Pour le joueur qui veut bien faire, c’est un signal de départ. C’est aussi le moment où commencent les remarques sur les voisins, la météo et plusieurs noms du pays.

### Laisser une conversation déborder

Garder le trait de crayon. Pendant qu’on range le livre, laisser Iain se pencher et ajouter une remarque si elle a du sens aujourd’hui. En octobre, il peut indiquer la boutique d’Una. En janvier, la pluie le pousse dans la salle d’attente où Catriona tient son registre. Réutiliser en hiver les confidences sur les voisins. Le joueur les comprend mieux maintenant.

### Una, Catriona et le facteur

Une clochette, une planche posée dehors et la vitrine chaude invitent à entrer chez Una. La retrouver avec moins d’étagères donne un poids à son départ. En avril, la clochette enregistrée pour Leeds peut revenir sur la bande d’Iain. Si on a manqué Una, l’adresse sur la pochette donne un nom à cette absence.

Catriona pousse son cahier de quelques centimètres pour qu’on puisse s’asseoir. Le facteur, garé près de la boîte, a tamponné son courrier pour une adresse qu’il dit introuvable. Ces gestes suffisent à les présenter.

### Donner quelque chose à quelqu’un

La couverture peut quitter la vitrine sous nos yeux. Catriona peut coincer les linaigrettes dans le registre. Sans rencontre, différer le don et la réplique de remerciement, ou laisser un mot signé si le colis a voyagé avec le facteur. Après *Le Diesel marin sans peine*, essayer le schéma annoté par la fille d’Iain à la place de la photo.

> Une personne qui n’a jamais rencontré Una doit comprendre pourquoi la boutique est vide en avril. Pour qui la connaît, l’absence de la clochette suffit.

[Après le prêt](src/systems/narrative.js#L149) / [Les habitantes](src/story.js#L465) / [Les cadeaux](src/story.js#L439) / [Le réveil](src/systems/home.js#L45)

## 10. Quand le grain passe sur Lossay

En janvier, le joueur devrait pouvoir dire où il se trouve même quand la pluie efface le relief. La carte reste disponible. L’intérêt vient du plaisir de reconnaître un virage avant de la déplier.

### Proposer un détour qu’on a déjà vu

En octobre, le facteur cède le passage à l’entrée d’une petite route. Au retour, on le voit ressortir de l’autre côté. En janvier, un passage exposé devient difficile à prendre. L’autre chemin, déjà aperçu, mène à la salle d’attente éclairée. Vérifier la continuité de cet itinéraire avant de bloquer la moindre voie. Si le réseau ne s’y prête pas, déplacer le rendez-vous sous l’abri et garder la route ouverte.

À l’intérieur, trois personnes font des choses différentes à cause de la même pluie. Iain sèche son magnétophone, le facteur trie le courrier et Catriona inscrit "rien" dans son registre. C’est la scène collective qui manque au milieu du récit.

### Donner des saisons aux endroits où l’on revient

**Octobre.** Garder la brume, la lande cuivrée et les champignons. Une fenêtre au-dessus de la pile de livres reste allumée chez Una.

**Janvier.** Éclaircir l’herbe couchée, mettre les habitants à l’abri et réduire la colonie de macareux. La fiche de la plume explique déjà que quatre ont décidé de rester. Les chercher devient une plaisanterie privée.

**Avril.** Quelques agneaux près du muret, des ajoncs en fleurs et une vitrine dégarnie suffisent pour le premier passage. À la tombée du jour, le faisceau du phare ne marque plus cette petite pause qu’on aura pu observer en octobre. À la librairie, le poêle est encore tiède. Rendre la lumière irrégulière pour suggérer que quelqu’un passe avant la reprise.

> Choisir d’abord trois vues prises depuis le siège du conducteur. Si l’on retire la date, on doit pouvoir retrouver la saison et citer ce qui a changé chez quelqu’un.

[La météo](src/systems/weather.js#L67) / [La lande](src/world/flora.js#L105) / [La colonie](src/world/props.js#L499) / [La plume](src/systems/finds.js#L12) / [La boutique](src/story.js#L560)

## 11. Les gestes que le jeu peut relier

Pour choisir les petits ajouts, suivre chaque geste jusqu’à la prochaine occasion de s’en souvenir. Certains n’ont besoin que d’une seconde de plus à l’écran.

### Sur la route

Le facteur salue déjà avec ses doigts et ses phares. Un appel de phares bref peut lui répondre sans dérégler l’éclairage automatique. Quand il le remarque, il garde la main levée un peu plus longtemps. Devant le cimetière, laisser le son du klaxon retomber dans le vallon. Éviter tout signe qui confirmerait que le joueur a rempli une mission.

Au contact d’un muret, essayer un bruit sourd et un mouvement du thermos. La conduite garde sa souplesse. Reporter la boîte manuelle, la boue qui immobilise et l’ouverture répétée de barrières. Une seule barrière peut valoir la peine si Calum se trouve de l’autre côté pour la tenir au retour.

### Dans le fourgon

Le jeu décompte déjà le temps de chauffe de la bouilloire. Rendre la vapeur visible sur la vitre et laisser une pince libre pour accrocher son tirage préféré. Quand Calum demande comment on boit son thé, lui répondre en préparant la tasse. La fois suivante, il se rappelle si on prend du lait.

### Dans la poche

Rendre d’abord la balle. Calum dit de regarder ailleurs. Si on se retourne, Roy la tient dans sa gueule. Pour les autres objets, donner une piste en passant, puis laisser les lunettes sur le nez d’Effie, entendre le sifflet au quai et retrouver la torche de Catriona au crépuscule.

> Les douze trouvailles peuvent rester de simples plaisirs. Relier d’abord la bruyère à une lettre et la clé à Effie. Atténuer le halo seulement si ces objets restent repérables par une personne malvoyante.

[Les objets perdus](src/story.js#L617) / [La bouilloire](src/vehicle/room.js#L418) / [Le facteur](src/world/traffic.js#L167) / [Le klaxon](src/main.js#L152)

## 12. Une lumière sur Sgeir Dhubh

Le registre du phare signale quatre minutes de lumière. Catriona a compté la même chose. À la fenêtre, Effie laisse le milieu libre pour que sa lampe ne cache pas le rocher. Le plaisir du mystère commence quand le joueur décide de veiller à son tour.

### Faire tenir ensemble la fenêtre et le large

Le décor des fenêtres sait dessiner un point orangé. En revanche, la version étudiée ne prévoit aucun feu comparable sur le rocher vu du dehors. Donner au rocher une lueur visible en mer depuis deux lieux dont on aura vérifié la vue. La fenêtre et le rivage doivent s’accorder sur le moment où elle apparaît.

Respecter les quatre minutes du registre à l’heure de Lossay. Au banc de Morag, le temps passe déjà plus vite. Une observation de Catriona peut donner envie d’y rester. Prévoir une autre occasion si le joueur part ou si une nappe de brouillard couvre la côte.

### Répondre, ou croire qu’on a répondu

La lampe d’Effie, posée à la fenêtre arrière, éclaire déjà le fourgon vu depuis la colline. Si le joueur l’allume face au large, laisser le point durer au-delà du moment où on attendait qu’il s’éteigne. À la visite suivante, Catriona a dessiné deux lumières dans la marge. L’une est à terre.

### Garder le doute

Sur le compas, le G est net. Le D l’est beaucoup moins. Le 6 octobre 1971, on a rayé l’amende de D. Gillies pour *Le Large*. Sur sa propre fiche, Ishbel a réservé ce livre le même jour. Laisser le joueur rapprocher les deux dates sans trancher la question d’une parenté ou d’une disparition.

> Une personne qui n’a jamais guetté le rocher doit pouvoir quitter l’île en paix. Celle qui y a passé la nuit doit avoir de quoi défendre sa propre histoire.

[Le rocher](src/world/places.js#L30) / [La fenêtre](src/world/rooms.js#L77) / [Le registre](src/story.js#L399) / [Le compas](src/systems/finds.js#L19) / [Le prêt](src/story.js#L146)

## 13. Le billet de retour

Le 1er avril, le bibliobus revient à sa fonction première. Pour une fois, c’est nous qui recevons une fiche de lecteur. Effie a donné son adresse pour la remplir. Laisser le temps d’ouvrir la fiche avant de proposer les clés du bibliobus.

### Ce qui rend le départ désirable

Sur le continent, quelqu’un a gardé les deux places du bord. On peut rentrer avec un livre de Lossay, la tasse ébréchée et le numéro de Calum, à appeler après sept heures. Le chien se couche tard. Quand on choisit le ferry, on garde ces relations.

### Une dernière chose à écrire

Aujourd’hui on embarque depuis la sacoche, une fois dans la zone de la jetée. Donner aussi accès au départ depuis une passerelle visible sur le quai. Avant de monter, on glisse un conseil dans la boîte d’Ishbel. Proposer seulement des gestes qu’on a pu connaître. Si Roy n’est jamais monté devant, la seconde qui accroche ou les deux coups chez Effie feront l’affaire.

### La gauche du bateau

Déplacer la confidence d’Iain sur le côté gauche du bateau au moment où il remet le billet. Elle se perd aujourd’hui dans le bavardage facultatif. La caméra actuelle s’éloigne déjà sur l’eau sans qu’on voie le bateau. Placer au premier plan un bord de rambarde, faire vibrer le pont, puis laisser paraître sa salopette jaune à gauche du quai. Il lève la main en retard. Le fourgon reste à terre. Évaluer ce plan avant de modéliser le navire entier.

Après un silence, faire défiler les tirages de la partie pendant le générique des deux fins, avec la possibilité de les revoir. Quand il n’y a pas de photo, feuilleter les fiches et les papiers trouvés dans les livres. Si on a passé l’appel et pris le ferry, faire entendre deux fauteuils de cinéma qui se rabattent au moment où apparaît le nom du compositeur. Pour la fin du ferry, laisser sur la couverture le conseil qu’on a choisi.

> "Roy s’assoit devant."

[Ma fiche](src/story.js#L162) / [Le départ](src/systems/home.js#L72) / [Le salut](src/world/props.js#L619) / [Le plan en mer](src/render/passage.js#L73) / [La couverture](src/main.js#L266)

## 14. Le mercredi sans liste

Le 15 avril, la tasse d’Ishbel est à côté de la nôtre. Quelqu’un est passé pendant qu’on dormait. C’est une des rares scènes de ce cahier pour lesquelles je garderais toute la visite hors champ.

### Une incohérence à corriger en premier

Dans le parcours testé, le carnet passe au 15 avril. La pause indique toujours le 1er. Iain conseille encore de s’asseoir à gauche du bateau. Au réveil, le jeu ajoute une note et pose la tasse d’Ishbel, tandis que les visites et la pause consultent toujours la journée des adieux.

Donner au 15 son propre état après la nuit. La date, les présences, la carte, les dialogues, la sauvegarde et le retour au titre doivent tous suivre cette décision. Conserver les visites passées pour que les habitants se rappellent ce qu’on a fait ensemble.

### Le premier matin à soi

Sur le siège, un journal. Si on l’a déjà descendu du phare le 1er avril, c’est le numéro suivant. Sinon, le nom d’Effie est écrit au crayon sur le pli. La carte reste vierge de consignes.

À la jetée, Catriona gomme notre nom si elle l’avait inscrit dans les départs. Iain nous garde le courrier du prochain bateau. À la librairie, le poêle fume et le crayon d’Ishbel est sur le comptoir. Chez Effie, une tasse attend du bon côté.

### Laisser choisir le dernier geste

Rentrer au fourgon suffit. Quand on touche le livre sur l’oreiller, proposer "Fermer le livre" ou "Rester encore un peu". Garder le journal facultatif. On peut finir la journée sans avoir quitté le véhicule.

> "Le billet de retour marque la page 140."

[Le réveil](src/systems/home.js#L45) / [La pause](src/main.js#L383) / [Les départs](src/story.js#L533) / [Les deux tasses](src/story.js#L368)

## 15. Ne rien perdre en chemin

Une photo prise un soir de brume est difficile à refaire. Aujourd’hui, un rechargement ramène à octobre. Le carnet et ses photos disparaissent avec la partie.

### Pouvoir s’arrêter

Enregistrer après un prêt, une prise de vue, un service et un changement de journée. À la reprise, retrouver le dernier endroit sûr, les livres en circulation, les noms appris, les cadeaux, les objets rendus et la bonne branche de fin. Prévoir une copie précédente si l’écriture échoue. Signaler l’échec sans sacrifier la partie encore jouable.

Le menu distingue **Continuer**, **Recommencer** et **Feuilleter le carnet**. Pour rejouer une tournée, partir d’une copie. Conserver l’album après le générique avant de travailler sur son export en images ou en PDF. Une nouvelle pellicule à chaque saison évite d’épuiser les douze vues dès octobre.

### Pouvoir lire à son rythme

Comme les bulles disparaissent après un délai, proposer une avance manuelle et un historique des répliques entendues. Permettre d’agrandir les textes et de lire le manuscrit en Cabin. Distinguer visuellement la personne qui parle et fournir une indication écrite des sons utiles.

### Trouver les commandes

Conserver la sacoche. Proposer des raccourcis modifiables pour la carte, le carnet, les fiches, le klaxon, la photo, la vue et la descente. Montrer les commandes de cabine au premier regard et l’effet du banc quand on s’assoit. Séparer les volumes du moteur, de l’ambiance et de la musique. Tester la qualité graphique réglable sur un PC modeste et la lecture à la manette sur Steam Deck.

> Fermer le jeu pendant une promenade, rouvrir le carnet, rendre une balle, finir la partie et revenir le lendemain. Rien ne doit se perdre ni se produire deux fois.

[Les douze vues](src/ui/viewfinder.js#L4) / [Le carnet](src/ui/notebook.js#L9) / [La pause](src/ui/pause.js#L15) / [La parole](src/systems/narrative.js#L69) / [La manette](src/player/hands.js#L65)

## 16. Ce que l’on veut pouvoir défendre

Le jeu peut viser un prix de narration, une reconnaissance de sa direction et des recommandations enthousiastes. Ces ambitions demandent des preuves différentes. Aucun pourcentage d’avis ne se déduit d’une lecture du code.

### Devant un jury des BAFTA

Le [règlement des BAFTA Games Awards](https://www.bafta.org/awards/games-rules/) distingue notamment le récit de la conception du jeu. Pour le récit, montrer comment Effie passe du seuil au fauteuil, puis nous prête son adresse. Pour la conception, faire essayer le même exemplaire de western à deux moments de sa circulation. La direction artistique et le son se jugeront aussi sur ce qu’on peut lire ou entendre dans ces gestes.

### Pour The Game Awards

La catégorie [Best Game Direction](https://thegameawards.com/winners/best-game-direction) valorise la vision créative et l’invention dans la direction et la conception. Le rapprochement le plus singulier de *Hors-saison* tient à la conduite et à la lecture. On feuillette un livre pour décider à quelle porte s’arrêter. Plus tard, on connaît assez bien les habitants pour laisser une consigne à la relève.

### Pour les joueurs sur Steam

[Valve décrit le calcul des avis](https://partner.steamgames.com/doc/store/reviews) à partir des recommandations de joueurs. Viser la mention *Overwhelmingly Positive* reste une ambition. Ni la prévision de 82 à 88 % ni celle de 95 % ne repose sur des avis recueillis. Mesurer des parcours libres avant d’annoncer une durée. Montrer dans la bande-annonce le vrai rythme d’un prêt et d’un trajet, y compris les silences.

### Pour la version anglaise

Préparer les textes de l’interface, les images contenant des mots, les noms de lieux et les fiches dès la première scène. Faire relire l’anglais par une personne familière des Hébrides. Tester l’humour et la brièveté à voix haute. Le choix de l’anglais découle du public visé.

> Pour chaque langue, masquer les portraits et faire reconnaître Iain, Effie et Calum par leur manière de répondre à la même question.

[Les voix](ECRIRE.md) / [Les noms locaux](src/world/places.js#L8) / [Les textes d’écran](index.html) / [Les commandes](src/ui/pause.js#L6)

## 17. Dans quel ordre produire ?

Deux travaux peuvent commencer ensemble. L’un protège les parties déjà jouables. L’autre vérifie si le joueur s’attache davantage à Calum lorsqu’il a vraiment gardé son chien.

### D’abord, rendre la partie fiable

Corriger le 15 avril, le passage du seuil chez Effie et les cadeaux reçus sans rencontre. Prévoir la lecture manuelle, la reprise et la conservation des clichés. Faire un essai sans visite facultative, puis un autre avec toutes les visites. Dans les deux cas, on doit pouvoir fermer le jeu la veille d’un choix et retrouver la bonne scène.

### Ensuite, une histoire complète avec Calum

Construire un rayon réduit avec ses trois titres, une page consultable par livre, le retour de l’exemplaire et une promenade en voiture. Terminer par le manteau en avril et la fiche de la relève. Essayer aussi une partie sans attendre Roy et une reprise en route. Ajouter ensuite la plage pour vérifier que les deux souvenirs restent distincts.

### Quand faut-il élargir le projet ?

| Décision | Premier essai | Condition pour aller plus loin |
|---|---|---|
| Le rayon | Neuf titres, un livre qui circule | Un joueur cherche un autre titre pour une personne précise. |
| Novembre | Une réservation et une halte | La visite crée une initiative absente de la version courte. |
| La tempête | Un rendez-vous déplacé | Le détour aide à reconnaître l’île sans égarer les gens. |
| Le ferry | Rambarde, départ et salut | On ne comprend toujours pas qu’on est à bord. |

Après la lecture d’Effie et la cassette, raccorder les lettres, le phare et les deux fins. Rejouer le parcours dans les deux langues. Garder pour plus tard la sélection de tournée, l’export et les prêts à de nouveaux lecteurs.

> Si le premier essai touche peu, revoir la place laissée au joueur dans la promenade avant de dessiner neuf couvertures de plus.

[Les visites](src/story.js#L381) / [Le contrôle des parcours](tools/story.mjs#L26) / [Les fiches](src/ui/cards.js#L44) / [Le changement de jour](src/systems/narrative.js#L123)

## 18. Ce qui restera le lendemain

Faire jouer sans commentaire, puis demander le lendemain ce que la personne a envie de raconter. La première réponse a plus de valeur ici qu’une note demandée à chaud. Noter aussi les moments où elle a voulu agir et n’a pas trouvé comment.

### Trois parcours à observer

**Suivre les adresses.** Laisser une personne aller droit au but. A-t-elle compris qu’on peut entrer chez Effie, embarquer depuis la jetée et garder le carnet ? A-t-elle reçu un cadeau dont elle ne connaît pas la provenance ?

**S’attarder.** Laisser une autre personne s’arrêter à chaque curiosité. Relever les retours volontaires chez un lecteur, les livres ouverts sans consigne et les gestes que l’île semble ignorer. Vérifier qu’une pellicule épuisée ou une conversation interrompue ne bloque rien.

**Revenir.** Interrompre la partie puis la reprendre un autre jour. Comparer les deux sorties avec Roy et les deux fins. Vérifier novembre avec des personnes qui découvrent le jeu, en donnant à chacune une seule version du calendrier. Relever le temps passé à chercher une commande séparément du temps choisi pour flâner.

### Les questions à garder pour la fin

Qui as-tu eu envie de revoir ? À quel endroit as-tu su où aller sans ouvrir la carte ? Quand as-tu compris ce que tu laisserais de l’autre côté de l’eau ? Qu’aurais-tu écrit à la personne qui prendra le volant ?

### Portée de cette revue

Le début a été joué à vitesse normale. Des raccourcis de développement ont servi à parcourir les trois dates et les deux fins. La lecture du projet a ensuite intégré les intérieurs, les objets perdus et les habitants facultatifs. Les scènes proposées restent à essayer. La durée réelle, l’équilibre sonore sur matériel cible et l’accueil du public restent à mesurer.

> À la fin de la partie, laisser une fiche vierge à côté du clavier. Regarder ce que la personne prend la peine d’y écrire.

[Le projet initial](CONCEPT.md) / [Les voix et l’écriture](ECRIRE.md) / [Le dessin](DESSINER.md) / [Les crédits](CREDITS.md)
