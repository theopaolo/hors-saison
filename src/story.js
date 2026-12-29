import { localise } from './language.js';
// Every word the game says out loud or on paper, apart from place names (world/places.js) and found things (systems/finds.js).
// {id} in a line is a place: reading or hearing it teaches its local name. How to add a line: ECRIRE.md. Check with: node tools/story.mjs

export const ROUNDS = [
  {
    date: '15 oct. 1997',
    title: 'Mercredi 15 octobre, première tournée',
    body: 'Sur le ferry, une femme m’a demandé si je lisais aussi à voix haute. Le moteur a couvert ma réponse. Elle a dit qu’elle préviendrait sa mère.',
    weather: 'mist',
    start: 'Un livre pour Iain à la jetée, un pour Calum, un pour Effie. Si Iain te demande, c’est la hanche gauche. Il me doit une livre.',
    letter: {
      title: 'Au fond de la boîte à fiches',
      body: 'Un timbre suffit pour m’envoyer la liste des prêts à l’hôpital. J’en ai mis trois, au cas où tu me raconterais ce qu’ils t’ont dit.\n\nIshbel\n\nP.-S. Le chien de Calum s’appelle Roy. Il répond aussi à « biscuit ».',
    },
  },
  {
    date: '7 janv. 1998',
    title: 'Mercredi 7 janvier, après les fêtes',
    body: 'Mes premières lettres à Ishbel commençaient par la liste des prêts. Pour la dernière, j’ai dû lui envoyer la liste à part.',
    weather: 'rain',
    start: 'Iain s’est mis à l’abri dans la salle d’attente. Calum est à la ferme, Effie dans sa cuisine. Prévois du temps pour le Marjory.',
    letter: {
      title: 'Une lettre d’Ishbel, le 7 janvier',
      body: 'J’ai fait tout le couloir hier, aller et retour. Au retour, j’ai doublé le chariot du thé.\n\nJe reprends le volant le 15 avril. Ta dernière tournée sera celle du 1er. J’ai dit à Iain de te réserver une place.\n\nIshbel',
    },
  },
  {
    date: '1er avr. 1998',
    title: 'Mercredi 1er avril, le dernier ferry',
    body: 'J’ai fait ma valise hier soir. Ce matin, sans réfléchir, j’ai mis une lessive en route.',
    weather: 'golden',
    start: 'Pas de livres aujourd’hui. Passe dire au revoir à Iain, Calum et Effie. Je me débrouillerai pour les clés.',
    letter: {
      title: 'Une fiche à mon nom',
      body: 'Il me manquait ton adresse pour la fiche. J’ai appelé Effie.\n\nElle a fouillé dans ses tiroirs et m’a lu le dos d’une enveloppe.\n\nJe lui ai dit que c’était son adresse à elle.\n\n« Je sais, Ishbel. »',
    },
  },
];

// What is on the shelves of the van. Covers are src/art/livre-<id>
export const BOOKS = {
  convois: { title: 'Les Convois de l’Arctique', author: 'R. Munro' },
  harengs: { title: 'Le Temps des harengs', author: 'M. Sinclair' },
  moteurs: { title: 'Le Diesel marin sans peine', author: 'collectif' },
  abilene: { title: 'La Piste d’Abilene', author: 'J. T. Colter' },
  canyon: { title: 'Sept hommes au canyon', author: 'J. T. Colter' },
  roses: { title: 'Tailler ses rosiers', author: 'V. Ashcombe' },
  baleine: { title: 'La Baleine de Stornoway', author: 'A. Morrison' },
  phares: { title: 'Gardiens de phare', author: 'E. Laing' },
  coeur: { title: 'Un cœur à Édimbourg', author: 'Dorothy Vane' },
};

// Ishbel's loan cards, in the order of the box. She only copied the loans that matter, so each list tells something.
// The van goes round every second Wednesday: tools/story.mjs knows the dates.
export const CARDS = [
  {
    id: 'ishbel',
    name: 'Ishbel Gillies, 60',
    where: 'à l’hôpital jusqu’en avril',
    hand: 'La seconde accroche. Je garde dans le carnet ce que je trouve entre les pages. Une fois, j’ai rendu une lettre à la mauvaise femme.',
    loans: [
      ['Le Large, réservé', '6 oct. 1971'],
      ['Votre hanche et vous', '22 févr. 1995'],
      ['Votre hanche et vous', '6 mars 1996'],
      ['Votre hanche et vous, chapitre 2', '5 févr. 1997'],
      ['Recruter sans se tromper', '3 sept. 1997'],
    ],
  },
  {
    id: 'iain',
    name: 'Iain Mackinnon, 58',
    place: 'attente',
    hand: 'Des batailles navales, avec les plans. Cache les crayons quand il passe. Il m’a dessiné le naufrage du Bismarck sur la toile cirée.',
    loans: [
      ['Contes et récits des îles', '6 févr. 1974'],
      ['Contes et récits des îles', '20 févr. 1974'],
      ['Le Touriste, mode d’emploi', '6 mars 1974'],
      ['Contes et récits des îles, édition augmentée', '18 janv. 1989'],
      ['Contes et récits des îles, édition augmentée', '1er févr. 1989'],
      ['Tobrouk heure par heure', '17 sept. 1997'],
      ['Narvik, avril 1940', '1er oct. 1997'],
    ],
  },
  {
    id: 'calum',
    name: 'Calum Nicolson, 64',
    place: 'barrieres',
    hand: 'Des westerns. Lire les deux dernières pages avant de lui en choisir un. Il faut que le cheval rentre.',
    loans: [
      ['Le Dernier Convoi de Laramie', '8 mars 1995'],
      ['Trente chandails sans patron', '8 mars 1995'],
      ['Un colt de trop', '22 mars 1995'],
      ['Rosiers de plein vent', '22 mars 1995'],
      ['Dresser un jeune chien', '17 avr. 1996'],
      ['La Loi à Red Fork', '1er mai 1996'],
      ['Poussière sur Tucson', '17 sept. 1997'],
      ['Le Shérif de Dry Creek', '1er oct. 1997'],
    ],
  },
  {
    id: 'effie',
    name: 'Effie MacAskill, 88',
    place: 'lampe',
    hand: 'Des histoires de mer en gros caractères. Je lui gardais le Marjory pour janvier. Elle m’a fait rouvrir la fourgonnette pour le prendre.',
    loans: [
      ['Le Trois-mâts Marjory', '12 janv. 1994'],
      ['Le Trois-mâts Marjory', '11 janv. 1995'],
      ['Les Amants de Bath, rendu par la fenêtre', '5 avr. 1995'],
      ['Le Trois-mâts Marjory', '10 janv. 1996'],
      ['Le Trois-mâts Marjory', '8 janv. 1997'],
      ['Tempêtes', '17 sept. 1997'],
      ['Le Trois-mâts Marjory', '1er oct. 1997'],
    ],
  },
  {
    id: 'una',
    name: 'Una Marsh, 51',
    place: 'allume',
    hand: 'Pas d’arrêt à la librairie ce mercredi. Una m’a demandé combien ça coûterait de nous renvoyer le plan par la poste, depuis Leeds.',
    loans: [
      ['S’installer dans une île', '11 oct. 1978'],
      ['Cinquante façons de cuire un mouton', '3 janv. 1979'],
      ['S’installer dans une île', '20 janv. 1988'],
      ['Grandes tablées', '5 déc. 1990'],
      ['Un seul couvert', '16 oct. 1996'],
      ['Leeds, plan des rues', '1er oct. 1997'],
    ],
  },
  {
    id: 'catriona',
    name: 'Catriona, 10',
    where: 'école de Kilmoran',
    hand: 'Congé pour les pommes de terre. Six livres par enfant. Les trois autres sont pour son frère. J’oublie comment il s’appelle cette année.',
    loans: [
      ['Les Étoiles à l’œil nu', '1er oct. 1997'],
      ['À quoi servent les nuages', '1er oct. 1997'],
      ['Reconnaître un bateau à ses feux', '1er oct. 1997'],
      ['Tenir un journal de bord', '1er oct. 1997'],
      ['Lire la nuit sans s’abîmer les yeux', '1er oct. 1997'],
      ['Le Morse en dix jours', '1er oct. 1997'],
      ['et trois que je n’ai pas vus passer', '1er oct. 1997'],
    ],
  },
  {
    id: 'sorti',
    name: 'D. Gillies',
    place: 'sorti',
    where: 'au carrefour',
    hand: 'J’ai fait octobre. Si on te demande encore de le passer dans les perdus, donne-leur mon numéro à l’hôpital.',
    loans: [
      ['Le Large', '3 mai 1961'],
      ['rappel', '14 juin 1961'],
      ['prolongé', '4 oct. 1961'],
      ['prolongé', '3 oct. 1962'],
      ['prolongé, amende rayée', '6 oct. 1971'],
      ['prolongé', '2 oct. 1996'],
      ['prolongé', '1er oct. 1997'],
    ],
  },
];

export const MY_CARD = {
  id: 'me',
  name: 'Ma fiche',
  where: 'chez Effie MacAskill',
  hand: 'Photo de Calum. Sur l’original, on voit un bout de ta manche. Iain a glissé un billet de retour dans le livre.',
  loans: [['Le Trois-mâts Marjory', ROUNDS[2].date]],
};

// Each October loan has a different return in January. Each January choice comes back in April.
// asks (here, in winter or in spring): what you can ask after the visit, each question once. lines: the rest, for whoever stays.
// A line in brackets is a gesture, nobody says it.
export const PEOPLE = [
  {
    id: 'iain',
    name: 'Iain',
    greet: [
      'C’est toi l’Ishbel de cet hiver ? Bienvenue à {attente}. Ici, on te garantit l’heure du départ et pour le jour on fait au mieux.',
      'Tiens, je te rends Narvik. Tu diras à Ishbel que sa pièce est à la page 112. \nAlors, tu m’as apporté quoi comme guerre navale ?',
    ],
    offers: ['convois', 'harengs', 'moteurs'],
    on: {
      convois: 'Mourmansk ! Mon père y est allé deux fois, pendant la guerre. Il n’a jamais voulu en parler. Alors, quand on me demande, j’invente.',
      harengs: 'Ma grand-mère vidait soixante harengs à la minute. Aux touristes, je dis quatre-vingts. Elle est en photo là-dedans ?',
      moteurs: 'Cache la couverture ! Si les passagers voient que j’apprends encore le moteur, personne ne prendra le billet de retour.',
    },
    slip: { title: 'Narvik, page 112', body: 'Sous la pièce d’une livre, un billet de 1974. « La Dame à la lanterne. Tour du rocher au couchant, 75 pence. » Au dos, Morag et Flora sont barrés. Seònaid est souligné deux fois.' },
    asks: [
      { art: 'chambre-livres-1', name: 'Où est la librairie ?', reply: 'Kilmoran, ici, tout le monde dit {allume}. Elle vend des livres, des timbres et, depuis mardi, des étagères aussi ! En pin massif, si ça t’intéresse.' },
      { art: 'ui-carte', name: 'Elle est grande, la forêt ?', reply: 'Un Anglais m’a mesuré {mile}. Six cents mètres, il m’a dit. Je lui ai offert le retour.' },
      { art: 'objet-torche', name: 'Il y a un fantôme, ici ?', reply: 'Un fantôme de gardien sur le rocher, d’après le nouveau guide. Il n’y a jamais eu de phare là-bas. Et puis c’était une femme. Enfin, sur mes billets.' },
      { art: 'portrait-calum', name: 'Tu connais bien Calum ?', reply: 'Les poutres de Calum viennent d’un galion de l’Armada. Pour une livre de plus, je t’emmène les voir. Il faut que je sache s’il est chez lui.' },
    ],
    lines: [
      'Alors, tu pars pas ?',
      '(Iain sifflote en regardant la mer.)',
      'Bouge le van, j’ai un bateau qui arrive bientôt.',
    ],
    sometimes: [
      { when: 'rain', say: 'Direct de Terre-Neuve, sans escale. Tends ton verre, j’en ai plein la manche.' },
      { when: 'dusk', say: 'En juillet, à cette heure-ci, je sors le bateau. Six livres pour voir la Dame à la lanterne. Les enfants la voient les premiers. Ils ne paient pas.' },
      { when: 'effie', say: 'Effie t’a parlé de ma grand-mère ? Un prénom, même ? C’est pour la prochaine édition.' },
      { when: 'coeur', say: 'Un roman d’amour pour Effie ! Ça reste entre nous. De toute façon, le prochain bateau n’est qu’à six heures.' },
      { when: 'phares', say: 'Tu as laissé les phares à Effie ? Il y a une photo de la relève, à la fin. On avait plié la page, avec Ishbel.' },
      { when: 'calum', say: 'Trois allers-retours en septembre, notre Calum. Pour ses dents, à ce qu’il dit. Trois fois la cravate.' },
    ],
    winter: {
      returns: {
        convois: 'Page 63, j’ai trouvé mon père. De dos, évidemment. J’ai fait agrandir la photo pour ma fille. Elle l’a reconnu à ses oreilles.',
        harengs: 'La troisième en partant de la gauche, c’est ma grand-mère. Ma fille a les mêmes mains. Tiens, je t’ai marqué la page.',
        moteurs: 'Tu vois la tache, là ? Ma fille et moi, le lendemain de Noël, on a démonté l’injecteur sur la table de la cuisine. Elle a voulu garder le schéma.',
      },
      ask: [
        'Ma fille m’a laissé son magnétophone. Elle voudrait une histoire pour la petite, le soir, à Glasgow.',
        'Dès que j’appuie sur le bouton rouge, je me mets à donner les horaires du ferry. Reste un peu. Pose-moi une question, comme d’habitude.',
      ],
      choices: [
        {
          art: 'objet-billet', name: 'Ton premier voyage ?',
          reply: 'Ah, la première fois ! Mon père m’avait dit qu’on dormirait à bord. J’avais déjà mon pyjama sous mon pantalon quand on a quitté la maison.',
          memory: 'Iain a mimé la façon dont il descendait l’échelle de la cabine. On l’a refait pour la cassette, cette fois avec les bruits de pieds.',
          april: 'Ma fille m’a envoyé une photo de la petite à un mariage. Tu vois ce qui dépasse, là, au poignet ? C’est son pyjama.',
        },
        {
          art: 'objet-flotteur', name: 'Tu savais nager ?',
          reply: 'À neuf ans, oui. À huit ans, j’avais pied. Ma sœur déplaçait la corde à chaque marée pour que je ne m’en aperçoive pas.',
          memory: 'Il a fallu appeler sa sœur pour savoir de quelle couleur était la corde. Au bout d’une demi-heure on a retourné la cassette.',
          april: 'Ma sœur m’a réveillé à six heures pour me dire que la petite avait fait trois brasses. À six heures cinq, tout le quai était au courant.',
        },
      ],
      lines: [
        'Tu veux écouter ? Attends, je rembobine. C’est long, la première minute, je croyais qu’il fallait attendre le déclic.',
        'Elle a quatre ans. Au téléphone elle me tend des choses.',
      ],
    },
    spring: {
      goodbye: [
        'Tu sais ce qu’elle réclame quand on lui passe la cassette ? Le tout début, là où tu tires ta chaise et où tu me demandes si ça tourne.',
        'Ton billet, je te l’ai fait au tarif des gens d’ici. Si on te demande depuis quand, dis octobre.',
      ],
      lines: [
        'Sur le bateau, mets-toi à gauche. Je serai de ce côté-là.',
        'Elle m’a répondu sur la face B. Tu veux entendre le bout où elle dit mon nom ?',
        'Elle m’a demandé quel bruit ça faisait, {mile}. J’ai passé une matinée sous les sapins avec le magnétophone.',
        'J’ai enregistré la clochette de la porte, {allume}. Pour elle, cette fois. Elle me l’a demandée de Leeds.',
      ],
    },
  },
  {
    id: 'calum',
    name: 'Calum',
    greet: [
      'Le facteur appelle le coin « {barrieres} ». Il faut dire qu’il y en a onze rien que sur ce chemin. Mon chien, lui, a trouvé comment passer sous la quatrième, alors il n’en saute que dix.',
      'Tiens, je te rends « Le Shérif de Dry Creek ». Je l’avais pris pour le chien, vu que moi, je ne lis pas. Il l’a fini cette nuit, à deux heures et quart.',
    ],
    offers: ['abilene', 'canyon', 'roses'],
    on: {
      abilene: 'Ils comptent mener trois mille bêtes jusqu’au Kansas ? Ici, on s’y mettait à deux pour rentrer trente-huit moutons. Pose le livre là, que je voie comment ils s’y prennent.',
      canyon: 'Tu as regardé si le garçon retrouve son cheval à la fin ? Ishbel vérifiait toujours avant de me laisser un western. C’est le chien qui s’inquiète.',
      roses: 'On taillait les rosiers à deux, en mars. Je tenais les branches et elle coupait. Son sécateur doit encore être dans la poche de son tablier. Tu veux bien me laisser le livre ?',
    },
    slip: { title: 'En marge du Shérif', body: '« Mardi, ouest, pluie. Jeudi, ouest, pluie. Vendredi, sec, un monsieur avec un mètre. Samedi, ouest, pluie. » Rien pendant les onze pages du duel.' },
    lines: [
      'Tu vois la maison en ruine au carrefour ? Le facteur l’appelle « {sorti} ». Quand j’ai enlevé les dernières ardoises en 68, Ishbel a voulu qu’on laisse la boîte aux lettres.',
      'En 86, Ishbel a pris un Hollandais en stop à {arret}. Ça faisait quatre heures qu’il attendait le bus. Depuis, il lui écrit tous les ans à Noël.',
      'Tu diras à Iain que les Espagnols construisaient leurs galions en chêne. S’il veut voir à quoi ressemble une poutre en pin, il peut venir voir les miennes.',
      'L’an dernier, on me payait quarante et une livres par agneau. Cette année, on m’en propose vingt-neuf. Depuis quelques nuits, quand je me lève, je trouve le chien couché en travers de la porte.',
    ],
    sometimes: [
      { when: 'rain', say: 'Il est déjà tombé douze millimètres de pluie depuis ce matin. Donne-moi le livre, je vais le mettre à l’abri sous ma veste.' },
      { when: 'dusk', say: 'Le soleil ne se couche qu’à dix-huit heures vingt, mais chez Effie, la lampe est allumée depuis trois heures de l’après-midi.' },
      { when: 'iain', say: 'Dis-moi, combien Iain t’a fait payer pour venir voir mes poutres ?' },
      { when: 'moteurs', say: 'Tu sais à quelle page il en est, Iain, dans son manuel de diesel ? C’est que je prends le bateau jeudi, moi.' },
      { when: 'effie', say: 'J’ai fait quatre voyages pour apporter douze cents mottes de tourbe à Effie. Quand je lui ai demandé si elle en avait assez, elle m’a dit que ça irait pour la semaine.' },
      { when: 'baleine', say: 'Alors, Effie a choisi « La Baleine de Stornoway » ? En 58, une baleine de dix-neuf mètres s’est échouée sur notre plage. Toute l’île est venue la voir et personne n’a pensé à prendre une corde.' },
    ],
    winter: {
      returns: {
        abilene: 'Ils arrivent à Abilene avec deux mille huit cent onze bêtes. J’ai refait le compte dans la marge et il m’en manque une. Après la traversée de la rivière, on n’entend plus parler de la génisse rousse.',
        canyon: 'Tu sais comment on apprend que le cheval est rentré ? C’est lui qui pousse la porte de la cuisine. J’ai plié le coin de la page pour le prochain qui voudra savoir.',
        roses: 'J’ai retrouvé le sécateur dans la poche du tablier, avec un bonbon à la menthe qui était resté collé au fond. J’ai lavé le tablier.',
      },
      ask: [
        'Tu crois qu’ils me laisseraient entrer à l’hôpital avec le chien ?',
        'Si je prends le premier bateau demain, j’aurai deux heures avec Ishbel. Mais le temps de faire l’aller-retour, Roy va rester onze heures tout seul. Tu as quelque chose de prévu, toi, demain ?',
      ],
      choices: [
        {
          art: 'ui-roue', name: 'Je le prends en voiture.',
          reply: 'Étale mon vieux manteau sur le siège, il montera plus volontiers. Enfin, tu auras quand même le temps de te faire un thé avant qu’il se décide.',
          memory: 'Calum est revenu en courant avec une serviette pour les pattes de Roy. En la dépliant, j’ai trouvé deux biscuits. Un pour chacun.',
          april: 'Depuis votre tour en voiture en janvier, Roy reconnaît le bruit de ta seconde qui accroche. Même si tu ne fais que passer, il file me chercher mon vieux manteau.',
        },
        {
          art: 'ui-bottes', name: 'On ira à la plage.',
          reply: 'Si Roy t’apporte un galet, c’est celui-là qu’il faut lui lancer. Tu peux en trouver dix pareils sur la plage, il verra tout de suite si tu en prends un autre.',
          memory: 'Calum m’a fait un plan de la plage pour demain. Il y a une croix à l’endroit où Roy aime qu’on s’assoie.',
          april: 'Tu reconnais le galet sur le muret, celui avec le trait noir qui fait tout le tour ? Roy est allé le chercher à la plage dimanche.',
        },
      ],
      lines: [
        'L’infirmière m’a dit que je pouvais passer voir Ishbel après deux heures. Avec les horaires du bateau, ça me laisse quarante minutes à tuer en ville.',
        'À chaque fois que je mets la bouilloire sur le feu, je me dis qu’il faut que je te demande comment tu prends ton thé. Tu mets du lait, toi ?',
      ],
    },
    spring: {
      goodbye: [
        'Je lisais un chapitre à Ishbel quand la dame du lit d’à côté a écarté le rideau pour nous écouter. Le jeudi suivant, on a fini le livre à trois.',
        'Je t’ai noté mon numéro de téléphone. Tu peux m’appeler même après sept heures, tu sais. Le chien se couche tard.',
      ],
      lines: [
        'Si tu m’appelles du continent, il faut que tu rajoutes un zéro devant le numéro. Fais voir un peu… Ah non, je te l’ai déjà mis.',
        'Je crois que je vais rester là encore un peu.',
        'En attendant qu’Ishbel se remette, j’ai demandé au facteur de me confier le courrier de « {sorti} ». Ça fait tout de même trente ans que cette maison n’a plus de toit.',
        'Le Hollandais qu’Ishbel avait pris en stop à {arret} lui a envoyé des tulipes à l’hôpital. Il lui a envoyé les bulbes avec, pour qu’elle puisse les replanter.',
      ],
    },
  },
  {
    id: 'effie',
    name: 'Effie',
    greet: [
      'Deux sucres, Ishbel ? Oh. Reste là, je vais te chercher une autre tasse. Celle-ci, c’est la sienne.',
      'Reprends le Marjory. Je l’avais déjà lu quand je l’ai pris. Fais voir les autres.',
    ],
    offers: ['baleine', 'phares', 'coeur'],
    on: {
      baleine: 'Celle de Stornoway, je ne sais pas. La nôtre, on a dû laver les rideaux trois fois. Ferme bien le sucrier.',
      phares: 'Le nôtre, ils l’ont bâti en 1889. En avril, ils mettent une machine. Qui est-ce qui va me descendre le journal ?',
      coeur: 'Une histoire d’amour ? Reprends ça. Attends. C’est écrit gros comment ? Lâche un peu, que je voie.',
    },
    slip: { title: 'Le Trois-mâts Marjory', body: 'Une allumette brûlée à la page 140. Le chapitre s’appelle « Le canot à la mer ». À partir de là, les pages ne sont pas coupées.' },
    lines: [
      'Ma mère attendait que {voisin} réponde avant de souffler la lampe. Des fois on déjeunait avec. Tu as assez de sucre ?',
      'Passe au pas devant {compagnie}. Mon mari y est depuis novembre. Il dormait si mal.',
      'Ne lave pas la tasse d’Ishbel. Elle dit qu’on sent le savon. Passe-la sous l’eau, ça suffit.',
      'Pousse-toi un peu, tu me caches le rocher. Il n’y a rien à voir. Pousse-toi quand même.',
    ],
    sometimes: [
      { when: 'rain', say: 'Enlève ton manteau. Sur le crochet du milieu. Les deux autres, je les garde libres.' },
      { when: 'dusk', say: 'Allume tes phares, Ishbel. Et demain, rapporte-moi le Marjory. Tu me le gardes, hein ?' },
      { when: 'iain', say: 'Seònaid n’a jamais mis les pieds sur ce rocher. Je ne sais pas ce qu’Iain t’a raconté. Reprends du sucre.' },
      { when: 'calum', say: 'Calum a mis une cravate pour me livrer la tourbe. Je n’ai rien dit. Passe-moi le sucre.' },
      { when: 'roses', say: 'Pour les roses, dis à Calum que c’était en mars. Vers la fin mars. Ne lui dis pas que c’est moi qui te l’ai dit.' },
    ],
    winter: {
      returns: {
        baleine: 'J’ai prêté ta baleine aux petits de l’école. Ils ont mesuré la cour avec une ficelle. Il leur manque la queue.',
        phares: 'Pour la photo de la relève, tu diras à Iain que j’ai un fer à repasser. On ne voit presque plus le pli.',
        coeur: 'Si on te demande pour Édimbourg, dis que je n’ai pas aimé. Et regarde s’il y a une suite.',
      },
      ask: [
        'J’ai ressorti le Marjory. Mon mari me le lisait tous les ans, le jour de ma fête. Il faisait les voix, même celle de la mouette.',
        'Assieds-toi de ce côté, que je t’entende. L’allumette, c’est là qu’on s’était arrêtés. Tu veux commencer où ?',
      ],
      choices: [
        {
          art: 'ui-carnet', name: 'Au premier chapitre',
          reply: '« Le port de Bristol, par un matin de mai… » Doucement, tu vas trop vite. On a tout l’après-midi.',
          memory: 'J’avais à peine entamé la première phrase qu’Effie la finissait. On a lu comme ça, à deux, jusqu’au départ du navire.',
          april: 'Page 139. J’ai remis l’allumette à la suivante. On va la laisser là pour aujourd’hui.',
        },
        {
          art: 'signe-registre', name: 'À la page 140',
          reply: 'Attends, les pages sont encore attachées. Passe-moi le couteau à beurre. Tiens le livre bien à plat.',
          memory: 'Effie a coupé les pages une à une. À chaque fois j’attendais qu’elle repose le couteau pour reprendre ma phrase.',
          april: 'J’ai essayé de finir le Marjory sans toi. Le capitaine a pris ta voix. Il a gardé ton accent aussi.',
        },
      ],
      lines: ['Encore une page. Après je te laisse partir.', 'Ton thé est à gauche. Tu allais prendre le mien.'],
    },
    spring: {
      goodbye: [
        'J’ai emballé ta tasse dans du papier journal. Ne la mets pas au fond de la valise.',
        'Celle d’Ishbel ? Elle est là, en haut. La tienne, c’est celle qui a le petit éclat. Du côté où tu ne bois pas.',
      ],
      lines: [
        'Tu me feras savoir si elle arrive entière.',
        'Laisse la porte comme ça, je vais t’accompagner des yeux.',
        'Si le bateau passe assez près, tu verras {voisin} de l’autre côté. Moi, je ne l’ai vu que d’ici.',
        'Quand tu passeras devant {compagnie}, donne un petit coup de klaxon pour mon mari. Il aimait bien qu’on lui dise au revoir.',
      ],
    },
  },
];

// The book and the favour stay with their reader, whichever way round the island you go.
export function visit(p, round) {
  if (round === 0) return {
    greet: p.greet,
    choices: p.offers.map((book) => ({ book, art: `livre-${book}`, name: BOOKS[book].title, reply: p.on[book] })),
    lines: p.lines,
  };
  if (round === 1) return {
    greet: [p.winter.returns[p.lent], ...p.winter.ask],
    choices: p.winter.choices,
    lines: p.winter.lines,
  };
  return { greet: [p.favour.april, ...p.spring.goodbye], lines: p.spring.lines };
}

// Things you can read or do on the way. Nothing asks you to.
export const SIGHTS = [
  { id: 'postbox', prompt: 'Lire la carte postale', title: 'À Monsieur le Voisin, Sgeir Dhubh', body: '« Est-ce que vous lisez encore le soir ? Je peux vous prêter ma lampe de poche. Elle marche sous l’eau. Catriona. » Le facteur a écrit « Inconnu à cette adresse », puis il l’a barré.' },
  { id: 'weather', prompt: 'Consulter les relevés', title: 'Cahier de la station', body: 'Une colonne en plus, au crayon vert, sous la lettre V. À la ligne du 14 octobre, quatre petits traits et « Papa aussi l’a vu ».' },
  { id: 'lighthouse', prompt: 'Lire le registre du phare', title: 'Registre du gardien', body: '« 14 octobre. Optique nettoyée. Voisin levé à 23 h 10, couché à 23 h 14. » La dernière ligne tracée à la règle porte la date du 31 mars. Il reste la moitié du cahier.' },
];

// Loose notes Ishbel left on the dashboard. "places" come up the first time you drive in.
export const NOTES = {
  places: {
    bouilloire: 'J’ai fait tout le tour de Stornoway pour trouver un crayon vert qui écrive sous la pluie. Catriona en voulait un pour {bouilloire}.',
    vaches: 'Pour moi, {vaches}, c’est le mercredi. Le deuxième gobelet du thermos est vissé sous le premier.',
    lampe: 'À {lampe}, je frappe deux coups. Une fois j’en ai frappé trois, comme Calum. Effie m’a demandé combien je voulais pour la tourbe.',
    bureau: 'En 71, ils m’ont demandé d’où je téléphonais. Sur mon contrat, à la rubrique « Lieu de travail », ils ont tapé « {bureau} ».',
  },
};

export const BEACH = [
  { title: 'À l’heure du thé', body: 'J’ai rempli les deux gobelets. J’ai bu dans l’un, puis dans l’autre.' },
  { title: 'Janvier, à la plage', body: 'Un fond de sable dans le deuxième gobelet. Je l’ai rincé avec un peu de thé, comme fait Effie.' },
  { title: 'Avant la traversée', body: 'Le bouchon du thermos fuit toujours. Il faudra que je le dise à Ishbel. C’est moi qui ai usé le pas de vis.' },
];

// The back of the van. Names of what is in it, said when you point at it. What people give, and when: see GIVEN.
export const ROOM = {
  lampe: 'La lampe d’Effie',
  tableau: 'La mer, par Effie',
  tasse: 'Ma tasse',
  figure: 'Une poutre de Calum',
  photo: 'La photo d’Iain',
  jumelles: 'Les jumelles d’Iain',
  couverture: 'La couverture d’Una',
  linaigrette: 'Les linaigrettes de Catriona',
  echarpe: 'L’écharpe d’Ishbel',
  'tasse-ishbel': 'La tasse d’Ishbel',
  bed: 'Dormir un peu',
  night: 'Dormir jusqu’au matin',
  front: 'Reprendre le volant',
  bulb: 'L’ampoule',
  kettle: 'La bouilloire',
  cards: 'Les fiches d’Ishbel',
  book: 'Le carnet',
  pile: 'Les livres descendus',
};

// morning: what waits on the bed when you wake up. The others give theirs at the end of a visit.
export const GIVEN = [
  { morning: [], effie: 'lampe' },
  { morning: ['couverture', 'linaigrette', 'echarpe'], effie: 'tableau', calum: 'figure', iain: 'photo' },
  { morning: ['jumelles'], effie: 'tasse' },
];

// After the last letter: the keys, or the ticket Iain left in the book
export const ENDING = {
  offer: 'Le médecin m’a demandé combien de fois j’embraye dans une tournée. J’ai compté. Il a posé son stylo. Una me laisse la boutique, avec les étagères. Les clés sont dans la boîte, si tu les veux.',
  keep: 'Garder les clés',
  go: 'Prendre le ferry',
  pier: 'Le ferry part de la jetée',
  // The keys: one more Wednesday, and nothing to do in it
  stay: { title: 'Mercredi 15 avril, sans liste', body: 'Le billet de retour marque la page 140.' },
  // The ticket: a card for whoever drives next. One of these goes on it.
  card: { id: 'suite', name: 'Pour la suite', where: 'au volant', open: true, loans: [['La fourgonnette', '1er avr. 1998']] },
  advice: [
    { art: 'ui-roue', name: 'La seconde accroche.' },
    { art: 'signe-main', name: 'Chez Effie, deux coups.' },
    { art: 'chien-assis', name: 'Roy s’assoit devant.' },
  ],
};

// People you find indoors. Three rounds each: what they say first, what you can ask (each question once), and the rest of their talk.
// A round without greet: they are not there.
export const VILLAGERS = [
  {
    id: 'una',
    name: 'Una',
    rounds: [
      {
        greet: 'Attention à la marche. Tout est à vendre ici, sauf la marche.',
        asks: [
          { art: 'chambre-livres-1', name: 'Même les étagères ?', reply: 'Pin massif, vis comprises. Les livres, les gens les empruntent à Ishbel. Une étagère, personne ne pense à la rendre.' },
          { art: 'ui-carte', name: 'Tu pars quand ?', reply: 'Quand la dernière planche sera vendue. J’ai commencé par le rayon Voyages. Ça me paraissait logique.' },
          { art: 'ui-fiches', name: 'Tu connais bien Ishbel ?', reply: 'Vingt ans que je vends des livres en face d’une dame qui les prête. On se fait concurrence le mercredi, à l’heure du thé.' },
        ],
        lines: [
          'Le poêle reste. Il était là avant moi, il a ses habitudes.',
          'Le chat n’est pas à vendre. Il n’est pas à moi non plus. Il faudrait lui demander.',
          'Tu peux prendre un livre. Prends-en un gros, j’ai une étagère à libérer pour jeudi.',
        ],
      },
      {
        greet: 'Assieds-toi sur Dickens, il est solide. La chaise est partie lundi.',
        asks: [
          { art: 'chambre-livres-2', name: 'Qui achète les étagères ?', reply: 'Personne. Calum en a commandé une. Il est revenu le lendemain avec les mesures du chien.' },
          { art: 'cadeau-couverture', name: 'Merci pour la couverture.', reply: 'Elle bouchait le courant d’air de la vitrine. J’y ai mis un atlas à la place. Ça siffle encore un peu, du côté du Pérou.' },
          { art: 'chat-assis', name: 'Et le chat ?', reply: 'Il est monté dans le carton des dictionnaires. Sur la liste du camion, je l’ai mis dans « Divers ».' },
        ],
        lines: [
          'J’ai rendu « Un seul couvert » à Ishbel. Elle a posé trois romans par-dessus, sans rien dire.',
          'Le camion prend le premier bateau de février. Il m’a demandé si c’était fragile. J’ai dit que c’était lourd.',
          'Tu entends la clochette ? Vingt ans que je lève la tête. À Leeds, il y a un interphone.',
        ],
      },
      {},
    ],
  },
  {
    id: 'catriona',
    name: 'Catriona',
    rounds: [
      {
        greet: 'Attends. Je note un bateau.',
        asks: [
          { art: 'signe-registre', name: 'Tu notes quoi ?', reply: 'Tout ce qui s’allume. Hier soir, {voisin} a fait quatre minutes. Le gardien a mis pareil dans son registre, donc c’est vrai.' },
          { art: 'objet-lentille', name: 'C’est qui, le Voisin ?', reply: 'On ne sait pas. Papa dit que c’est un reflet. Il l’a vu aussi, mais il dit un reflet quand même.' },
          { art: 'signe-lettre', name: 'Il t’a répondu ?', reply: 'Pas encore. Le facteur dit que l’adresse n’existe pas. Mais il a tamponné le timbre.' },
        ],
        lines: [
          'Le banc est à tout le monde. De là à là, c’est le bureau.',
          'Un feu vert au-dessus d’un blanc, c’est un chalutier. Rouge sur blanc, il pêche autrement. Blanc tout seul, c’est Effie.',
          'J’ai congé pour les pommes de terre. On n’a pas de pommes de terre.',
        ],
      },
      {
        greet: 'L’école finit à trois heures. Je suis en avance.',
        asks: [
          { art: 'objet-lentille', name: 'Et le Voisin ?', reply: 'Rien depuis le 2. Il a peut-être des vacances aussi.' },
          { art: 'cadeau-linaigrette', name: 'Merci pour les linaigrettes.', reply: 'Elles tiennent tout l’hiver si on ne les arrose pas. Mon frère a arrosé les siennes.' },
          { art: 'livre-phares', name: 'Tu as combien de livres ?', reply: 'Neuf. Ishbel en compte six. Le morse, je l’ai fini, donc il ne compte plus.' },
        ],
        lines: [
          'Trois points, c’est S. Après, j’ai un trou, mais en général on a déjà compris.',
          'Mon frère veut être phare. Je lui ai dit qu’il fallait d’abord être gardien.',
          'Quand il pleut, je ne vois rien. J’écris « rien ». Ça fait une ligne quand même.',
        ],
      },
      {
        greet: 'Le phare est automatique depuis hier. J’ai regardé toute la nuit. Il ne fait jamais de pause.',
        asks: [
          { art: 'signe-registre', name: 'Et le registre ?', reply: 'Le gardien me l’a donné. Il restait la moitié des pages. C’est moi qui trace les lignes, maintenant.' },
          { art: 'objet-lentille', name: 'Et le Voisin ?', reply: 'Quatre minutes. J’ai répondu avec la lampe. Il a attendu que j’aie fini pour s’éteindre.' },
          { art: 'objet-billet', name: 'Je prends le ferry.', reply: 'Je sais. Je t’ai mis dans la colonne des départs. Au crayon, pour pouvoir gommer.' },
        ],
        lines: [
          'Pour les lignes, il faut une règle. Pour les bateaux, il faut attendre.',
          'Mon frère a proposé de s’allumer à ta place. Je lui ai dit qu’on verrait.',
        ],
      },
    ],
  },
];

// Four places you can go into. what: what you see when you look closer, one text for each round, or one for all of them.
// The things themselves stand in world/rooms.js, under the same names.
export const INSIDE = {
  attente: {
    enter: 'Entrer dans la salle d’attente',
    what: {
      horaire: ['Horaire d’hiver. Lundi, mercredi, vendredi, « selon ». Personne n’a écrit selon quoi.'],
      perdus: [
        'Objets perdus. Trois parapluies gauches, une béquille, un dentier avec une étiquette, « pas à Calum ».',
        'Objets perdus. La béquille est repartie. À sa place, un mot, « merci, je marche ».',
        'Objets perdus. La caisse est vide et propre. Au fond, l’étiquette « pas à Calum ».',
      ],
      chauffage: ['Le chauffage marche avec des pièces de dix pence. Iain a laissé un tournevis attaché à une ficelle.'],
      naufrage: ['La photo d’un naufrage, accrochée à l’envers. Au dos, au crayon, « pas celui-là ».'],
    },
  },
  allume: {
    enter: 'Entrer dans la librairie',
    what: {
      voyages: ['Le rayon Voyages est vide. Il reste l’étiquette, et la marque plus claire des livres sur le bois.'],
      comptoir: [
        'Le carnet de reçus est ouvert. « Une planche, quatre vis, un Stevenson offert. »',
        'Sur la liste du camion, quarante et un cartons de livres et un carton « Moi ».',
        'Un mot d’Una sur le comptoir. « Ishbel, le poêle tire mieux si on lui parle. Attention à la marche. »',
      ],
      leeds: ['Un plan de Leeds punaisé près du poêle. Une rue est entourée. Une autre aussi, plus petite, plus près de la gare.', null, 'Il reste quatre punaises et un rectangle de mur propre, de la taille d’un plan de ville.'],
      poele: ['Le chat dort sur le fauteuil des clients. Les clients ont droit au tabouret.', 'Le poêle est chaud. Quelqu’un a mis une bouilloire dessus et un marque-page dans le bûcher.', 'Le poêle est encore tiède. Quelqu’un passe.'],
    },
  },
  lampe: {
    enter: 'Entrer chez Effie',
    what: {
      fenetre: ['La lampe est posée au bord de la fenêtre, jamais au milieu. Au milieu, elle cacherait le rocher.'],
      crochets: ['Trois crochets. Celui du milieu est usé. Les deux autres sont neufs depuis très longtemps.'],
      sucre: ['Trois sucriers pleins. Sur le quatrième, une étiquette, « visites ».', null, 'Le sucrier des visites est à moitié vide.'],
      tasses: ['Huit tasses retournées. Une neuvième, à l’endroit.'],
    },
  },
  barrieres: {
    enter: 'Entrer chez Calum',
    shut: 'Personne. Le chien est dehors, donc Calum aussi.',
    what: {
      table: ['Une assiette, deux tasses.', 'Une assiette, deux tasses. Dans la deuxième, du thé froid et un poil de chien.', 'Une assiette, trois tasses.'],
      tablier: ['Un tablier à fleurs pend au clou. La poche tombe, il y a quelque chose de lourd dedans.', 'Le tablier à fleurs est toujours au clou. La cravate est pendue à côté.'],
      panier: ['Le panier du chien est neuf. Les poils sont sur le vieux manteau, à côté.'],
      laine: ['Un chandail commencé, les aiguilles encore dedans. Il n’y a pas de poussière sur la pelote.'],
      westerns: ['Onze westerns sur l’étagère. Ils sont rangés par cheval.'],
    },
  },
};

// Things to look at out of doors. Their places are in world/outside.js.
export const LOOKS = {
  filet: 'Un filet de quarante mètres. Quelqu’un l’a raccommodé en bleu jusqu’au milieu, puis a posé la navette et n’est pas revenu.',
  caisses: 'Sur chaque caisse, « Propriété du port de Peterhead, ne pas emporter ». Il y en a onze.',
  amarre: 'Une amarre, un nœud de chaise à chaque bout. Le bateau est parti avec une autre.',
  seonaid: 'À la poupe, SEÒNAID II. Sous la peinture, on lit encore l’ancien nom. C’était déjà Seònaid.',
  bouteille: 'Un mot dans la bouteille. « Si tu trouves ça, écris-moi d’où. Catriona, Lossay. » Elle a fait deux cents mètres.',
  ampoule: 'Une ampoule de soixante watts, intacte. Elle a traversé l’Atlantique. J’en casse deux par an en les dévissant.',
  botte: 'Une botte gauche, taille 44. Il y a une moule dedans. Elle a l’air d’habiter là.',
  baleine: 'Une vertèbre. On pourrait s’asseoir dessus à deux. Quelqu’un a gravé 1958, puis la longueur de la corde qui manquait.',
  cabane: 'Une planche, trois caisses, un bocal de crayons verts. Au mur, les heures de tous les feux. La dernière ligne est de ce matin.',
  moufle: 'Une moufle d’enfant enfilée sur un piquet. Le pouce indique le vent.',
  soucoupe: 'Il n’y a plus de toit. Dans l’évier de pierre, une soucoupe. Elle est propre.',
  banc: 'Le banc est scellé dans le mur. Il regarde la porte, pas le feu.',
  galets: 'Un galet blanc sur chaque pierre sans nom. Il y en a neuf, et un dixième dans l’herbe, d’avance.',
  tracteur: 'Un merle a niché sous le capot. Sur le volant, un carton de la main de Calum, « En réparation ».',
  poules: 'Une Hillman de 1962. Les poules ont pris les places avant.',
  bus: 'L’horaire date de 1989. En bas, au stylo, « il passe quand même ».',
  barrage: 'Un barrage de galets, un drapeau en papier de bonbon. En amont, trois bateaux d’écorce attendent l’ouverture.',
  morag: 'Gravé sous l’assise du banc, « Pour Morag, qui trouvait la vue surfaite ».',
};

// Somebody else's things. You carry them until you meet whoever has lost them.
export const LOST = [
  { id: 'lunettes', name: 'Des lunettes', to: 'effie', found: 'Des lunettes dans leur étui, une branche réparée avec du fil. À l’intérieur, « E. MacA. ».', reply: 'Mes lunettes du dimanche ! Elles étaient chez mon mari, alors. De son vivant, déjà, il les rangeait n’importe où. Reprends du sucre.' },
  { id: 'balle', name: 'Une balle mâchée', to: 'calum', found: 'Une balle en caoutchouc, mâchée d’un seul côté.', reply: 'C’est bien la balle de Roy, mais tant que tu le regarderas, il fera semblant de ne l’avoir jamais vue. Pose-la par terre et tourne un peu la tête.' },
  { id: 'sifflet', name: 'Un sifflet en laiton', to: 'iain', found: 'Un sifflet en laiton au bout d’une corde bleue. Il marche.', reply: 'Le sifflet de {attente} ! Depuis août, je siffle les départs avec les doigts. Les touristes applaudissent. Garde ça pour toi.' },
  { id: 'torche', name: 'Une lampe de poche', to: 'catriona', found: 'Une lampe de poche, au fond de l’eau. Elle est encore allumée.', reply: 'Alors il ne l’a pas prise. Ou il l’a rendue. Elle marche encore ? Je vais noter les deux.' },
];

// Doors nobody opens before Easter, one line each
export const KNOCKS = [
  'Personne. Un mot sous la poignée, « La clé est sous la brique. La brique est chez Una. »',
  'Personne. Derrière la porte, une pendule marche encore.',
  'Un rideau a bougé. La fenêtre était restée ouverte.',
  'Personne. Quatre bottes dehors, pleines de pluie. Du 36 et du 43.',
  'Un chien a aboyé une fois. Puis plus rien, comme s’il s’était trompé de maison.',
  'Personne. Dans la fente du courrier, un dépliant de l’office du tourisme, « Lossay, toute l’année ».',
  'Personne. Sur la vitre, une affichette, « Fermé pour cause d’hiver ».',
];

export const ASIDES = {
  drive: { keys: 'Conduire avec les flèches ou Z Q S D', touch: 'Le pouce gauche conduit', pad: 'Conduire avec le stick gauche ou les gâchettes' },
  film: 'Pellicule terminée.',
  deep: 'L’eau est entrée par le haut de la botte gauche.',
  out: 'Sortir',
  knock: 'Frapper',
  see: 'Regarder',
  take: 'Ramasser',
  // Only for screen readers
  traffic: 'Le fourgon du facteur approche.',
  wave: 'Le facteur te salue.',
  sheep: 'Moutons sur la chaussée.',
  horn: 'Un mouton reste couché près du véhicule.',
};

// Written with plain spaces, shown the French way: « ? ! : stay with their word at the end of a line
(function glue(texts) {
  for (const [k, v] of Object.entries(texts)) {
    if (!v) continue;
    if (typeof v === 'string') texts[k] = v.replace(/(?<=«) | (?=[»?!:])/g, '\u202f');
    else glue(v);
  }
})([CARDS, MY_CARD, PEOPLE, SIGHTS, NOTES, ROUNDS, BEACH, ENDING, VILLAGERS, INSIDE, LOOKS, LOST, KNOCKS]);

localise({ ROUNDS, BOOKS, CARDS, MY_CARD, PEOPLE, SIGHTS, NOTES, BEACH, ROOM, ENDING, VILLAGERS, INSIDE, LOOKS, LOST, KNOCKS, ASIDES });
