import { glue, localise } from './language.js';
// Every word the game says out loud or on paper, apart from place names (world/places.js) and found things (systems/finds.js).
// {id} in a line is a place: reading or hearing it teaches its local name. How to add a line: ECRIRE.md. Check with: node tools/story.mjs

export const ROUNDS = [
  {
    date: 'oct. 1997',
    title: 'L’automne, première tournée',
    body: 'Sur le ferry, une femme m’a demandé si je lisais aussi à voix haute. Le moteur a couvert ma réponse, mais elle a dit qu’elle préviendrait sa mère.',
    weather: 'mist',
    start: 'Si tu lis ce mot, c’est qu’Iain t’a donné les clés. Trouve-lui un livre. Passe ensuite chez Calum, puis chez Effie. Si Iain te demande quelle hanche, c’est la gauche. Il me doit une livre.',
    letter: {
      title: 'Au fond de la boîte à fiches',
      body: 'Un timbre suffit pour m’envoyer la liste des prêts à l’hôpital. Je t’en ai laissé trois, au cas où tu voudrais me raconter ta journée.\n\nIshbel\n\nP.-S. Le chien de Calum s’appelle Roy. Il répond aussi à "biscuit".',
    },
  },
  {
    date: 'janv. 1998',
    title: 'L’hiver, après les fêtes',
    body: 'Au début, j’écrivais la liste des prêts en haut de mes lettres à Ishbel. La dernière fois, il a fallu une deuxième enveloppe pour la liste.',
    weather: 'rain',
    start: 'Iain s’est mis à l’abri dans la salle d’attente. Calum est à la ferme, Effie dans sa cuisine. Prévois du temps pour le Marjory.',
    letter: {
      title: 'Une lettre d’Ishbel',
      body: 'Hier, j’ai marché jusqu’au bout du couloir. Au retour, j’ai doublé le chariot du thé.\n\nMa jambe gauche traîne encore. Le soir, je débraye sous la couverture.\n\nAu printemps, je reprendrai le volant et tu pourras rentrer chez toi. J’ai demandé à Iain de te garder une place sur le bateau.\n\nIshbel',
    },
  },
  {
    date: 'avr. 1998',
    title: 'Le printemps, le dernier ferry',
    body: 'J’ai fait ma valise hier soir. Ce matin, j’ai mis une lessive en route.',
    weather: 'golden',
    start: 'Pas de livres aujourd’hui. Passe dire au revoir à Iain, Calum et Effie. Je me débrouillerai pour les clés.',
    letter: {
      title: 'Une fiche à mon nom',
      body: 'J’ai appelé Effie pour avoir ton adresse. C’était la dernière case à remplir sur ta fiche.\n\nJe l’ai entendue fouiller dans ses tiroirs, puis elle m’a lu le dos d’une enveloppe.\n\n"Mais c’est ton adresse, Effie."\n\n"Je sais, Ishbel."',
    },
  },
];

// The crossing, once, at the very beginning. How it plays is in systems/arrival.js. Ishbel's letter has three pages, and you turn them when you like.
export const ARRIVAL = {
  skip: 'Passer la traversée',
  letter: [
    'La bibliothèque de Lossay est une fourgonnette verte. Je l’ai laissée au bout de la jetée le jour où je n’ai plus réussi à en descendre.',
    'Les gens ne viennent pas aux livres, alors on va chez eux. Tu prêtes, tu reprends, tu notes sur la fiche. Le reste, c’est de la route et du thé.',
    'Vous étiez deux à répondre à l’annonce. L’autre voulait savoir si le chauffage marchait. Il marche dans les montées. Merci de venir.',
  ],
  name: 'La femme du bateau',
  greet: 'Un aller-retour pour Lossay, en octobre ? Je te fais l’aller. Pour le retour, on verra au printemps.',
  why: ['Je remplace Ishbel.', 'Je viens pour la bibliothèque.'],
  ishbel: 'Pour Ishbel, alors ! Je l’ai vue partir à l’hôpital. Depuis son brancard, elle expliquait aux infirmiers comment prendre le virage.',
  read: '~Dis-moi, tu lis aussi à voix haute ?',
  aloud: ['Oui, un peu.', 'Ça dépend du livre.'], // the engine covers it
  good: '~Parfait. Je préviens ma mère.',
  who: 'C’est qui, ta mère ?',
  mother: 'Effie. La dernière maison avant la mer. Ne discute pas pour le sucre.',
  walk: { keys: 'Marcher avec les flèches ou Z Q S D', touch: 'Le pouce gauche fait marcher', pad: 'Marcher avec le stick gauche' },
  left: 'Quand le bateau est reparti, j’ai regardé ma valise. Elle avait l’air d’attendre le suivant.',
  doors: 'Ouvrir les portes arrière',
  pick: 'Choisir un livre pour Iain',
  take: 'Prendre pour Iain',
};

// Una's atlas goes to Catriona, who has to give a book back first
export const ATLAS = {
  name: 'L’atlas de Una, pour Catriona',
  title: 'Atlas du monde',
  back: 'Je te rends "Reconnaître un bateau à ses feux". Je le sais par cœur. Il manque un bateau, mais j’ai mis un papier.',
  slip: { title: 'Reconnaître un bateau à ses feux', body: '"Feu blanc, quatre minutes, pas de moteur. À ajouter dans la prochaine édition." Sous sa signature, Catriona a mis son âge et l’adresse de l’école.' },
  thanks: '~J’ai cherché Lossay. On est dans la pliure, entre deux pages. J’ai fait une croix au crayon pour que le bateau nous retrouve.',
};

// Written on the envelope, before you post it. The road never tells you that a season ends, this does.
export const ENVELOPE = {
  october: 'Après cette lettre, ce sera l’hiver. Ce que tu transportes reste dans le fourgon.',
  thursday: 'Après cette lettre, ce sera le printemps.',
  ready: 'La lettre pour Ishbel est prête, dans la sacoche.',
};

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
    where: 'à l’hôpital',
    hand: 'La seconde accroche. Glisse dans le carnet ce que tu trouves entre les pages. Une fois, j’ai rendu une lettre à la mauvaise femme.',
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
    hand: 'Il aime les batailles navales, avec les plans. Cache les crayons. Il m’a coulé le Bismarck sur la toile cirée.',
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
    hand: 'Avant de lui prêter un western, lis les deux dernières pages. Il faut que le cheval rentre à la maison.',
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
    hand: 'Des histoires de mer en gros caractères. Je lui gardais le Marjory pour janvier. Elle m’a fait rouvrir le fourgon pour l’avoir dès octobre.',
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
    hand: 'Garde-lui le livre de Calum. Laisse le coin plié. Elle m’a demandé si elle pourrait renvoyer le plan par la poste, une fois à Leeds.',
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
    hand: 'Six livres par enfant pour les vacances des pommes de terre. Les trois autres sont pour son frère. Comment s’appelle-t-il, cette année ?',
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
    hand: 'J’ai prolongé le prêt en octobre. Si on te demande encore de déclarer ce livre perdu, donne-leur mon numéro à l’hôpital.',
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
  hand: 'C’est Calum qui a pris la photo. Sur l’original, on voit un bout de ta manche. Iain a glissé ton billet de retour dans le livre.',
  loans: [['Le Trois-mâts Marjory', ROUNDS[2].date]],
};

// Each October loan has a different return in January. Each January choice comes back in April.
// asks (here, in winter or in spring): what you can ask after the visit, each question once. lines: the rest, for whoever stays.
// after: something you must have seen or heard first, see ERRANDS in systems/narrative.js. Such a question waits for you through the winter.
// A line in brackets is a gesture, nobody says it.
export const PEOPLE = [
  {
    id: 'iain',
    name: 'Iain',
    greet: [
      'C’est toi l’Ishbel de cet hiver ? Bienvenue à {attente}. Ici, on te garantit l’heure du départ et pour le jour on fait au mieux.',
      'Voilà les clés du fourgon. Je l’ai fait rouler tous les dimanches pour la batterie. Il connaît la jetée par cœur. Le reste de l’île, il faudra lui rappeler.',
      'Tiens, je te rends le livre sur Narvik. Tu diras à Ishbel que sa pièce est à la page 112. \nAlors, tu m’as apporté quoi comme guerre navale ?',
    ],
    offers: ['convois', 'harengs', 'moteurs'],
    on: {
      convois: '~Mourmansk ! Mon père y est allé pendant la guerre. Il n’a jamais voulu en parler. Alors, quand on me demande, j’invente.',
      harengs: '~Ma grand-mère vidait soixante harengs à la minute. Aux touristes, je dis quatre-vingts. Elle est en photo là-dedans ?',
      moteurs: '~Retourne le livre ! Si les passagers voient que je cherche encore comment marche le moteur, je peux faire une croix sur les billets de retour.',
    },
    slip: { title: 'Narvik, page 112', body: 'Sous la pièce d’une livre, un ticket de bateau de 1974. "La Dame à la lanterne. Tour du rocher au couchant, 75 pence." Au dos, quelqu’un a barré Morag et Flora, puis souligné deux fois Seònaid.' },
    asks: [
      { art: 'chambre-livres-1', name: 'Où est la librairie ?', reply: 'À Kilmoran. Ici, tout le monde dit "{allume}". Tu peux y acheter des livres, des timbres et, depuis mardi, des étagères. Du pin massif, si ça t’intéresse.' },
      { art: 'ui-carte', name: 'Elle est grande, la forêt ?', reply: 'Un Anglais a mesuré {mile}. Il paraît qu’il ne fait que six cents mètres. Je lui ai offert son billet de retour.' },
      { art: 'objet-torche', name: 'Il y a un fantôme, ici ?', reply: '~D’après le nouveau guide, c’est le fantôme d’un gardien de phare. Il n’y a jamais eu de phare sur ce rocher ! Sur mes billets, c’est la Dame à la lanterne.' },
      { art: 'portrait-calum', name: 'Tu connais bien Calum ?', reply: '~Les poutres de Calum viennent d’un galion de l’Armada. Pour une livre de plus, je t’emmène les voir. On attendra qu’il ait pris le bateau.' },
      { after: 'poupe', art: 'objet-billet', name: 'C’était qui, Seònaid ?', reply: '~La plus belle voix de l’île. Quand elle appelait ses vaches, les bateaux rentraient. C’est ce que je dis au micro. Demande à Effie, mais ne me répète pas la réponse.' },
    ],
    lines: [
      'Alors, tu pars pas ?',
      '~(Iain sifflote en regardant la mer.)',
      'Tu peux garer le fourgon un peu plus loin ? J’ai un bateau qui arrive.',
    ],
    sometimes: [
      { when: 'rain', say: 'Cette pluie nous arrive tout droit de Terre-Neuve, sans escale. Tends ton verre, j’en ai plein la manche.' },
      { when: 'dusk', say: '~En juillet, à cette heure-ci, je sors le bateau. Six livres pour voir la Dame à la lanterne. Les enfants la voient les premiers. Ils ne paient pas.' },
      { when: 'effie', say: '~Effie t’a parlé de ma grand-mère ? Même juste un prénom ? C’est pour la prochaine édition.' },
      { when: 'coeur', say: '~Un roman d’amour pour Effie ! Ça reste entre nous. Au moins jusqu’au bateau de six heures.' },
      { when: 'phares', say: '~Tu as laissé le livre sur les phares à Effie ? Il y a une photo de la relève à la fin. Avec Ishbel, on avait plié la page pour qu’elle ne tombe pas dessus.' },
      { when: 'calum', say: '~Calum n’arrêtait pas de prendre le bateau en septembre. Pour ses dents, à ce qu’il dit. Il avait mis sa cravate à chaque fois.' },
    ],
    winter: {
      returns: {
        convois: 'Page 63, j’ai trouvé mon père. De dos, évidemment. J’ai fait agrandir la photo pour ma fille. Elle l’a reconnu à ses oreilles.',
        harengs: 'La troisième en partant de la gauche, c’est ma grand-mère. Ma fille a les mêmes mains. Tiens, je t’ai marqué la page.',
        moteurs: 'Tu vois la tache, là ? Ma fille et moi, le lendemain de Noël, on a démonté l’injecteur sur la table de la cuisine. Elle a voulu garder le schéma.',
      },
      ask: [
        'Ma fille m’a laissé son magnétophone. Elle voudrait que j’enregistre une histoire du soir pour la petite, à Glasgow.',
        'Dès que j’appuie sur le bouton rouge, je débite les horaires du ferry. Reste un peu. Pose-moi une question, comme d’habitude.',
      ],
      choices: [
        {
          art: 'objet-billet', name: 'Ton premier voyage ?',
          reply: 'Ah, la première fois ! Mon père m’avait dit qu’on dormirait à bord. J’avais déjà mon pyjama sous mon pantalon quand on a quitté la maison.',
          memory: 'Iain a mimé sa façon de descendre l’échelle de la cabine. On a recommencé pour la cassette, avec les bruits de pieds.',
          april: 'Ma fille m’a envoyé une photo de la petite à un mariage. Tu vois ce qui dépasse, là, au poignet ? C’est son pyjama.',
        },
        {
          art: 'objet-flotteur', name: 'Tu savais nager ?',
          reply: 'À neuf ans, oui. À huit ans, je le croyais, mais j’avais pied. Ma sœur déplaçait la corde à chaque marée pour que je ne m’en aperçoive pas.',
          memory: 'Il a fallu appeler sa sœur pour savoir de quelle couleur était la corde. Au bout d’une demi-heure, on a retourné la cassette.',
          april: 'Ma sœur m’a réveillé à l’aube pour me dire que la petite avait fait trois brasses. Le temps que j’enfile mes bottes, tout le quai était au courant.',
        },
      ],
      lines: [
        'Tu veux écouter ? Attends, je rembobine. Pendant la première minute, tu vas surtout m’entendre respirer. Je croyais qu’il fallait attendre le déclic.',
        '~La petite a quatre ans. Au téléphone, elle me tend des choses.',
      ],
    },
    spring: {
      goodbye: [
        'Tu sais ce que la petite réclame quand on lui passe la cassette ? Le tout début, quand tu tires ta chaise et que tu me demandes si ça tourne.',
        '~Ton billet, je te l’ai fait au tarif des gens d’ici. Si on te demande depuis quand tu habites l’île, dis octobre.',
      ],
      lines: [
        '~Sur le bateau, mets-toi à gauche. Je serai de ce côté-là.',
        'Elle m’a répondu sur la face B. Tu veux entendre le bout où elle dit mon nom ?',
        'La petite m’a demandé quel bruit ça faisait, {mile}. J’ai passé la matinée sous les sapins avec le magnétophone.',
        'Una m’a téléphoné de Leeds. Elle voulait réentendre la clochette de la boutique. Alors je suis passé {allume} avec le magnétophone.',
      ],
    },
  },
  {
    id: 'calum',
    name: 'Calum',
    greet: [
      'Le facteur appelle ça "{barrieres}". Roy passe sous la quatrième. Les autres, il les saute.',
      'Je te rends "Le Shérif de Dry Creek". Moi, je ne lis pas, c’était pour le chien. Il l’a fini cette nuit, à deux heures et quart.',
    ],
    offers: ['abilene', 'canyon', 'roses'],
    on: {
      abilene: 'Tout ce troupeau à mener au Kansas ? Ici, on s’y mettait à deux pour rentrer les moutons. Pose le livre là.',
      canyon: '~Le cheval rentre, à la fin ? Ishbel regardait toujours avant de me laisser un western. C’est le chien qui s’inquiète.',
      roses: '~On taillait les rosiers à deux, en mars. Je tenais les branches et elle coupait. Son sécateur doit encore être dans la poche de son tablier. Tu veux bien me laisser le livre ?',
    },
    slip: { title: 'En marge du Shérif', body: '"Mardi, ouest, pluie. Jeudi, ouest, pluie. Vendredi, sec, un monsieur avec un mètre. Samedi, ouest, pluie." Rien pendant tout le duel.' },
    asks: [
      { after: 'compas', art: 'objet-compas', name: 'J’ai trouvé ce compas.', reply: '~Il n’était pas perdu. C’est moi qui l’ai posé sur cette tombe, en souvenir d’un ami. Laisse-le-moi, je le remettrai. N’en parle pas à Ishbel. Je ne lui ai jamais dit que je l’avais.' },
      { after: 'piquet', art: 'objet-piquet', name: 'Et le monsieur avec un mètre ?', reply: 'Il a mesuré la route, la ferme et la forêt. Roy l’a suivi toute la journée. Je crois que le chien attendait qu’il lui lance le mètre.' },
    ],
    lines: [
      'Tu vois la maison en ruine au carrefour ? Le facteur l’appelle "{sorti}". Quand j’ai enlevé les dernières ardoises, Ishbel a voulu qu’on laisse la boîte aux lettres.',
      'Un jour, Ishbel a pris un Hollandais en stop à {arret}. Ça faisait quatre heures qu’il attendait le bus. Depuis, il lui écrit tous les ans à Noël.',
      '~Tu diras à Iain que les galions espagnols, c’était du chêne. Mes poutres, c’est du pin.',
      'On me propose beaucoup moins pour les agneaux cette année. Le chien dort mal, ces jours-ci. Je l’entends chaque fois que je me lève.',
    ],
    sometimes: [
      { when: 'rainOut', say: '~Donne-moi le livre, il va gondoler avec cette pluie. Il tient sous ma veste.' },
      { when: 'rainIn', say: 'C’est le chien qui a voulu rentrer. Moi, la pluie ne me gêne pas. Il te le dirait lui-même, mais il dort.' },
      { when: 'dusk', say: 'Il fait à peine nuit. Chez Effie, la lampe est allumée depuis trois heures de l’après-midi.' },
      { when: 'iain', say: '~Dis-moi, combien Iain t’a fait payer pour venir voir mes poutres ?' },
      { when: 'moteurs', say: '~Tu sais à quelle page Iain en est dans son manuel de diesel ? C’est que je prends le bateau jeudi, moi.' },
      { when: 'effie', say: 'J’ai fait plusieurs voyages pour livrer sa tourbe à Effie. Je lui ai demandé si ça suffirait. Elle m’a dit que ça irait pour la semaine.' },
      { when: 'baleine', say: 'Tu as laissé le livre sur la baleine à Effie ? Il y en a une qui s’est échouée ici. Toute l’île est descendue sur la plage et personne n’a pensé à prendre une corde.' },
    ],
    winter: {
      returns: {
        abilene: '~J’ai refait les comptes du commis dans la marge. Il manque une bête à Abilene. Tu te souviens de la génisse rousse, sur l’autre rive ?',
        canyon: '~Le cheval est rentré. C’est lui qui pousse la porte de la cuisine. J’ai corné la page pour le prochain qui voudra savoir.',
        roses: 'J’ai retrouvé le sécateur dans la poche du tablier, avec un bonbon à la menthe collé au fond. J’ai lavé le tablier.',
      },
      ask: [
        'Tu crois qu’ils me laisseraient entrer à l’hôpital avec le chien ?',
        '~Si je prends le premier bateau demain, je pourrai passer un moment avec Ishbel. Mais Roy va rester tout seul jusqu’au soir. Tu as quelque chose de prévu, toi, demain ?',
      ],
      choices: [
        {
          art: 'ui-roue', name: 'Je le prends en voiture.',
          reply: '~Étale mon vieux manteau sur le siège, il montera plus volontiers. Enfin, tu auras quand même le temps de te faire un thé avant qu’il se décide.',
          memory: 'Calum est revenu en courant avec une serviette pour les pattes de Roy. Il avait glissé deux biscuits dans les plis.',
          april: '~Depuis janvier, Roy reconnaît ton fourgon au bruit de la seconde qui accroche. Même si tu ne fais que passer, il va me chercher mon vieux manteau.',
        },
        {
          art: 'ui-bottes', name: 'On ira à la plage.',
          reply: '~Si Roy t’apporte un galet, lance-lui celui-là. Tu peux en aligner dix pareils, il saura si tu en as pris un autre.',
          memory: 'Sur le plan de la plage que Calum m’a dessiné, une croix indique où Roy aime qu’on s’assoie.',
          april: '~Tu reconnais le galet sur le muret, celui avec un trait noir tout autour ? Roy est allé le chercher à la plage dimanche.',
        },
      ],
      lines: [
        'L’infirmière m’a dit que je pouvais passer voir Ishbel après deux heures. Avec le bateau, ça me laisse un moment à tuer en ville.',
        '~Chaque fois que je mets la bouilloire sur le feu, je me dis qu’il faut que je te demande. Tu prends du lait dans ton thé ?',
      ],
    },
    spring: {
      goodbye: [
        'Je lisais un chapitre à Ishbel quand la dame du lit d’à côté a écarté le rideau pour nous écouter. Le jeudi suivant, on a fini le livre à trois.',
        '~Je t’ai noté mon numéro de téléphone. Tu peux m’appeler même après sept heures, tu sais. Le chien se couche tard.',
      ],
      lines: [
        '~Si tu m’appelles du continent, rajoute un zéro devant le numéro. Fais voir un peu… Ah non, je te l’ai déjà mis.',
        'Je crois que je vais rester là encore un peu.',
        'J’ai dit au facteur que je prendrais le courrier de "{sorti}" en attendant qu’Ishbel se remette. Ça fait trente ans que cette maison n’a plus de toit.',
        'Le Hollandais qu’Ishbel avait pris en stop à {arret} lui a envoyé des tulipes à l’hôpital. Il y a joint les bulbes, pour qu’elle puisse les replanter.',
      ],
    },
  },
  {
    id: 'effie',
    name: 'Effie',
    greet: [
      'Deux sucres, Ishbel ? Oh. Reste là, je vais te chercher une autre tasse. Celle-ci, c’est la sienne.',
      'Ma fille dit que tu lis à voix haute. Elle parle fort, à force d’être à côté du moteur du bateau. Tu me montreras ça cet hiver.',
      'Reprends "Le Trois-mâts Marjory". Je l’avais déjà lu quand je l’ai pris. Fais voir les autres.',
    ],
    offers: ['baleine', 'phares', 'coeur'],
    on: {
      baleine: 'Celle de Stornoway, je ne sais pas. Celle qui s’est échouée ici sentait si fort qu’on a dû laver les rideaux. Ferme bien le sucrier.',
      phares: 'Ils mettent une machine à la place du gardien en avril. Qui me descendra mon journal ?',
      coeur: '~Une histoire d’amour ? Reprends ça. Attends. C’est écrit gros comment ? Lâche un peu, que je voie.',
    },
    slip: { title: 'Le Trois-mâts Marjory', body: 'Une allumette brûlée marque la page 140, au début du chapitre "Le canot à la mer". À partir de là, les pages sont encore attachées.' },
    asks: [
      { after: 'seonaid', art: 'portrait-iain', name: 'C’était qui, Seònaid ?', reply: 'Seònaid avait le mal de mer sur la jetée. Et Iain, il l’a mise sur un rocher, la nuit, avec une lanterne. Il aurait pu lui donner un manteau.' },
      { after: 'bocal', art: 'objet-bocal', name: 'J’ai vu des allumettes, à la chapelle.', reply: '~Laisse-les là-bas. Il ne fume plus, mais il aime bien les avoir sur lui. Reprends du sucre.' },
    ],
    lines: [
      '~Le soir, ma mère attendait que {voisin} réponde avant de souffler la lampe. Certains matins, la lampe brûlait encore au petit déjeuner. Tu as assez de sucre ?',
      'Roule doucement devant {compagnie}. Mon mari y est depuis novembre. Il a le sommeil léger.',
      'Ne lave pas la tasse d’Ishbel. Elle dit qu’on sent le savon. Passe-la sous l’eau, ça suffit.',
      'Pousse-toi un peu, tu me caches le rocher. Il n’y a rien à voir. Pousse-toi quand même.',
    ],
    sometimes: [
      { when: 'rain', say: 'Enlève ton manteau. Sur le crochet du milieu. Les deux autres, je les garde libres.' },
      { when: 'dusk', say: '~Allume tes phares, Ishbel. Et demain, rapporte-moi le Marjory. Tu me le gardes, hein ?' },
      { when: 'iain', say: 'La Dame à la lanterne ! Je ne sais pas ce qu’Iain t’a raconté, mais Seònaid n’a jamais mis les pieds sur ce rocher. Reprends du sucre.' },
      { when: 'calum', say: '~Calum a mis une cravate pour me livrer la tourbe. Je n’ai rien dit. Passe-moi le sucre.' },
      { when: 'roses', say: '~Dis à Calum qu’on taillait les rosiers en mars. Vers la fin mars. Ne lui dis pas que c’est moi qui te l’ai dit.' },
    ],
    winter: {
      returns: {
        baleine: '~J’ai prêté ton livre aux petits de l’école. Ils ont pris une ficelle pour tracer la baleine en grandeur nature dans la cour. La queue ne rentrait pas.',
        phares: 'Pour la photo de la relève, tu diras à Iain que j’ai un fer à repasser. On ne voit presque plus le pli.',
        coeur: 'Si on te demande pour le roman d’amour, dis que je n’ai pas aimé. Et regarde s’il y a une suite.',
      },
      ask: [
        '~J’ai ressorti le Marjory. Mon mari me le lisait tous les ans pour mon anniversaire. Il faisait les voix, même celle de la mouette.',
        'Assieds-toi de ce côté, que je t’entende. L’allumette, c’est là qu’on s’était arrêtés. Tu veux commencer où ?',
      ],
      choices: [
        {
          art: 'ui-carnet', name: 'Au premier chapitre',
          reply: '"Le port de Bristol, par un matin de mai…" Doucement, tu vas trop vite. On a tout l’après-midi.',
          memory: 'J’avais à peine entamé la première phrase qu’Effie la finissait. On a lu comme ça, à deux, jusqu’au départ du navire.',
          april: '~On en est à la page 139. J’ai remis l’allumette à la suivante. Laisse-la là pour aujourd’hui.',
        },
        {
          art: 'signe-registre', name: 'À la page 140',
          reply: 'Attends, les pages sont encore attachées. Passe-moi le couteau à beurre. Tiens le livre bien à plat.',
          memory: 'Effie a coupé les pages une à une. À chaque fois, j’attendais qu’elle repose le couteau avant de reprendre ma phrase.',
          april: '~J’ai essayé de finir le Marjory sans toi. Le capitaine a pris ta voix. Il a gardé ton accent aussi.',
        },
      ],
      lines: ['~Encore une page et je te laisse partir.', 'Ton thé est à gauche. Tu allais prendre le mien.'],
    },
    spring: {
      goodbye: [
        'J’ai emballé ta tasse dans du papier journal. Ne la mets pas au fond de la valise.',
        '~Celle d’Ishbel ? Elle est là, en haut. La tienne, c’est celle qui a le petit éclat. Du côté où tu ne bois pas.',
      ],
      lines: [
        'Tu me feras savoir si elle arrive entière.',
        '~Laisse la porte ouverte, que je te voie partir.',
        'Si le bateau passe assez près, tu verras {voisin} de l’autre côté. Moi, je ne l’ai vu que d’ici.',
        '~Quand tu passeras devant {compagnie}, donne un petit coup de klaxon pour mon mari. Il aimait bien qu’on lui dise au revoir.',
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
  { id: 'postbox', prompt: 'Lire la carte postale', title: 'À Monsieur le Voisin, Sgeir Dhubh', body: '"Est-ce que vous lisez encore le soir ? Je peux vous prêter ma lampe de poche. Elle marche sous l’eau. Catriona." Le facteur a écrit "Inconnu à cette adresse", puis il a rayé la phrase.' },
  { id: 'weather', prompt: 'Consulter les relevés', title: 'Cahier de la station', body: 'Quelqu’un a ajouté une colonne au crayon vert, avec un V en haut. En face du 14 octobre, quatre petits traits et "Papa aussi l’a vu".' },
  { id: 'lighthouse', prompt: 'Lire le registre du phare', title: 'Registre du gardien', body: '"14 octobre. Optique nettoyée. Voisin levé à 23 h 10, couché à 23 h 14." La dernière ligne tracée à la règle est datée du 31 mars. La moitié du cahier est encore vierge.' },
];

// Loose notes Ishbel left on the dashboard. "places" come up the first time you drive in.
export const NOTES = {
  places: {
    bouilloire: 'J’ai fait tout le tour de Stornoway pour trouver un crayon vert qui écrive sous la pluie. Catriona en voulait un pour {bouilloire}.',
    vaches: 'Pour moi, {vaches}, c’est le mercredi. Le deuxième gobelet du thermos est vissé sous le premier.',
    lampe: 'À {lampe}, frappe deux coups. Une fois, j’en ai frappé trois, comme Calum, et Effie m’a demandé combien je voulais pour la tourbe.',
    bureau: 'Ils m’ont demandé d’où je téléphonais. Sur mon contrat, à la rubrique "Lieu de travail", ils ont tapé "{bureau}".',
  },
};

export const BEACH = [
  { title: 'À l’heure du thé', body: 'J’ai rempli les deux gobelets. J’ai bu dans l’un, puis dans l’autre.' },
  { title: 'Janvier, à la plage', body: 'Il restait du sable au fond du deuxième gobelet. Je l’ai rincé avec un peu de thé, comme le fait Effie.' },
  { title: 'Avant la traversée', body: 'Il faudra que je dise à Ishbel que le thermos fuit toujours. À force de serrer le bouchon, j’ai usé le pas de vis.' },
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
  disquette: 'La disquette d’Hector',
  oeuf: 'Les œufs de Rhona',
  rouleau: 'La fin du rouleau de Murdo',
  epreuve: 'La première épreuve d’Agnes',
  affiche: 'L’affiche d’Iain',
  ficelle: 'La ficelle de Calum',
  colis: 'Les biscuits d’Hector',
  bed: 'Dormir un peu',
  night: 'Dormir jusqu’au matin',
  front: 'Reprendre le volant',
  bulb: 'L’ampoule',
  kettle: 'La bouilloire',
  cards: 'Les fiches d’Ishbel',
  book: 'Le carnet',
  shelf: 'Le rayon',
  case: 'Ma valise',
  pile: 'Les livres descendus',
};

// morning: what waits on the bed when you wake up. The others give theirs at the end of a visit.
export const GIVEN = [
  { morning: [], iain: 'affiche', calum: 'ficelle', effie: 'lampe' },
  { morning: ['couverture', 'linaigrette', 'echarpe'], effie: 'tableau', calum: 'figure', iain: 'photo' },
  { morning: ['jumelles'], effie: 'tasse' },
];

// After the last letter: the keys, or the ticket Iain left in the book
export const ENDING = {
  offer: 'Le médecin m’a demandé si je me sentais capable de reprendre le volant. J’ai dit que oui. Il a posé son stylo. Una me laisse la boutique, avec les étagères. Les clés sont dans la boîte, si tu les veux.',
  keep: 'Garder les clés',
  go: 'Prendre le ferry',
  pier: 'Le ferry part de la jetée',
  // The keys: one more Wednesday, and nothing to do in it
  stay: { title: 'Un mercredi, sans liste', body: 'Le billet de retour marque la page 140.' },
  // The ticket: a card for whoever drives next. One of these goes on it.
  card: { id: 'suite', name: 'Pour la suite', where: 'au volant', open: true, loans: [['La fourgonnette', ROUNDS[2].date]] },
  advice: [
    { art: 'ui-roue', name: 'La seconde accroche.' },
    { art: 'signe-main', name: 'Frappe deux coups chez Effie.' },
    { art: 'chien-assis', name: 'Roy s’assoit devant.' },
  ],
};

// People you find indoors. Three rounds each: what they say first, what you can ask (each question once), and the rest of their talk.
// A round without greet: they are not there. gift: a thing you go home with, by its name in ROOM. How big it is: GIFTS in vehicle/room.js.
export const VILLAGERS = [
  {
    id: 'una',
    name: 'Una',
    rounds: [
      {
        greet: 'Attention à la marche. Tout est à vendre ici, sauf la marche.',
        asks: [
          { after: 'vitrine', art: 'signe-registre', name: 'Catriona note ta vitrine.', reply: '~Je sais. C’est pour elle que j’allume à cinq heures, même le dimanche, quand la boutique est fermée. Ne lui dis rien. Elle me croit très organisée.' },
          { art: 'chambre-livres-1', name: 'Même les étagères ?', reply: 'Oui, du pin massif, vis comprises. Pour les livres, on va chez Ishbel. Les étagères, on ne les rapporte pas.' },
          { art: 'ui-carte', name: 'Tu pars quand ?', reply: '~Quand j’aurai vendu la dernière planche. J’ai commencé par démonter le rayon Voyages.' },
          { art: 'ui-fiches', name: 'Tu connais bien Ishbel ?', reply: 'Je vends des livres en face d’une dame qui les prête. On se fait concurrence le mercredi, à l’heure du thé.' },
          { after: 'atlas', gives: 'atlas', art: 'objet-atlas', name: 'Que te doit Ishbel pour l’atlas ?', reply: 'Ishbel ne me doit rien pour l’atlas, elle l’a payé en thé. C’est pour Catriona. Prends-le à deux mains, il a fait plier l’étagère que je voulais vendre.' },
        ],
        lines: [
          'Le poêle reste. Il était là avant moi, il a ses habitudes.',
          'Pour le chat, il faudrait voir avec lui. Il n’est pas à moi.',
          'Tu peux prendre un livre. Prends-en un gros, j’ai une étagère à libérer pour jeudi.',
        ],
      },
      {
        greet: 'Assieds-toi sur Dickens, il est solide. La chaise est partie lundi.',
        asks: [
          { after: 'carton', art: 'van-lampe', name: 'Qui allumera ta vitrine ?', reply: '~Personne. J’en ai parlé au chat, mais il n’a pas voulu s’engager. J’ai rangé la lampe de la vitrine dans le carton marqué "Moi".' },
          { art: 'chambre-livres-2', name: 'Qui achète les étagères ?', reply: 'Pour l’instant, il n’y a que Calum. Il m’en a commandé une et le lendemain, il est revenu avec les mesures du chien.' },
          { art: 'cadeau-couverture', name: 'Merci pour la couverture.', reply: 'Elle bouchait le courant d’air de la vitrine. Je l’ai remplacée par un atlas. Ça siffle encore un peu, du côté du Pérou.' },
          { art: 'chat-assis', name: 'Et le chat ?', reply: 'Il s’est installé dans le carton des dictionnaires. Sur la liste du déménageur, je l’ai classé dans "Divers".' },
        ],
        lines: [
          '~J’ai rendu "Un seul couvert" à Ishbel. Elle a posé des romans par-dessus, sans rien dire.',
          'Le camion prend le premier bateau de février. Le chauffeur m’a demandé si c’était fragile. J’ai dit que c’était lourd.',
          '~Tu entends la clochette ? Ça fait vingt ans que je lève la tête quand elle sonne. À Leeds, il y a un interphone.',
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
          { after: 'una', art: 'objet-atlas', name: 'Tu connais bien Una ?', reply: 'Sa vitrine est la première lampe que je note, le soir. Elle l’allume tous les jours à cinq heures. À part le phare, personne n’est aussi régulier.' },
          { art: 'signe-registre', name: 'Tu notes quoi ?', reply: '~Tout ce qui s’allume. Hier soir, {voisin} est resté allumé quatre minutes. Le gardien a trouvé pareil que moi. Et il n’a pas regardé ma feuille.' },
          { art: 'objet-lentille', name: 'C’est qui, le Voisin ?', reply: 'On ne sait pas. Papa dit que c’est un reflet. J’ai quand même noté qu’il l’avait vu.' },
          { art: 'signe-lettre', name: 'Il t’a répondu ?', reply: 'Pas encore. Le facteur dit que l’adresse n’existe pas. Alors pourquoi il a tamponné le timbre ?' },
          { after: 'feux', art: 'signe-releve', name: 'Le gardien a noté la même chose que toi.', reply: '~À 23 h 10 ? Moi aussi. Papa a noté l’heure et m’a dit d’aller dormir. Je l’ai mis comme témoin.' },
        ],
        lines: [
          'Le banc est à tout le monde. De là à là, c’est le bureau.',
          'Vert sur blanc, c’est un chalutier. Rouge sur blanc, un bateau qui pêche. Blanc tout seul, c’est Effie.',
          '~J’ai congé pour les pommes de terre. On n’a pas de pommes de terre.',
        ],
      },
      {
        greet: 'L’école finit à trois heures. Je suis en avance.',
        asks: [
          { art: 'objet-lentille', name: 'Et le Voisin ?', reply: 'Il ne s’allume plus depuis quelques jours. Il est peut-être en vacances, lui aussi.' },
          { art: 'cadeau-linaigrette', name: 'Merci pour les linaigrettes.', reply: '~Elles tiennent tout l’hiver si on ne les arrose pas. Mon frère a arrosé les siennes.' },
          { art: 'livre-phares', name: 'Tu as combien de livres ?', reply: 'J’en ai plus que sur la fiche d’Ishbel. Celui sur le morse ne compte pas, je l’ai fini.' },
        ],
        lines: [
          'Trois points, c’est S. Après, j’ai un trou, mais en général on a déjà compris.',
          'Mon frère veut être phare. Je lui ai dit qu’il fallait d’abord être gardien.',
          'Quand il pleut et que je ne vois rien, j’écris "rien". Ça fait une ligne quand même.',
        ],
      },
      {
        greet: 'Le phare est automatique depuis hier. J’ai regardé toute la nuit. Il ne fait jamais de pause.',
        asks: [
          { after: 'leeds', art: 'signe-lettre', name: 'Una t’a écrit ?', reply: 'Oui, de Leeds. Elle a mis sa lampe à la fenêtre et elle l’allume toujours à cinq heures. Je ne peux pas la voir d’ici, alors je la note au crayon.' },
          { after: 'retard', art: 'van-lampe', name: 'Elle est toujours à l’heure ?', reply: 'Non. Ici, elle allumait souvent à cinq heures dix. J’écrivais cinq heures quand même. Ne lui dis rien.' },
          { art: 'signe-registre', name: 'Et le registre ?', reply: '~Le gardien me l’a donné. Il restait la moitié des pages. C’est moi qui trace les lignes, maintenant.' },
          { art: 'objet-lentille', name: 'Et le Voisin ?', reply: '~Il est resté allumé quatre minutes. J’ai répondu avec la lampe. Il a attendu que j’aie fini pour s’éteindre.' },
          { art: 'objet-billet', name: 'Je prends le ferry.', reply: 'Je sais. Ton nom est déjà dans la colonne des départs. Au crayon, pour pouvoir gommer.' },
        ],
        lines: [
          'Je trace les lignes à la règle en attendant les bateaux. Des fois, j’ai une page d’avance.',
          'Mon frère veut bien allumer une lampe à sa fenêtre quand tu partiras. Je lui ai dit qu’on verrait.',
        ],
      },
    ],
  },
  // Those who have no house on the island yet are left alone by the game until somebody puts them in a room (world/rooms.json).
  {
    id: 'hector',
    name: 'Hector',
    rounds: [
      {
        greet: 'Entre. À gauche, c’est l’épicerie, et à droite, la poste. Pour les vis, il faut se baisser.',
        asks: [
          { art: 'signe-registre', name: 'C’est quoi, cette caisse ?', reply: '~L’école jetait cet ordinateur. J’y ai mis un logiciel libre, et maintenant il fait la caisse. Il ne s’est trompé qu’une fois, et c’était moi.' },
          { art: 'objet-disquette', gift: 'disquette', name: 'Un logiciel libre ?', reply: 'C’est comme une recette. Si tu trouves que c’est meilleur avec un œuf de plus, tu le notes avant de la passer au voisin. Tu veux une disquette ? J’en ai copié pour toute l’île.' },
          { art: 'signe-lettre', name: 'Tu gardes aussi les colis ?', reply: '~Dans la réserve, entre les clous et le thé. Il y en a un pour le gardien du phare depuis avril. Il fait un petit bruit quand on le penche, alors je ne le penche plus.' },
        ],
        lines: [
          'Donnie, au café, a la même caisse que moi. Murdo aussi. Quand il y en a une qui tombe en panne, je prends le vélo.',
          'Les gens rachètent un grille-pain parce qu’ils n’ont pas le bon tournevis pour ouvrir l’ancien. Tiens, c’est celui-là qu’il faut. Tu veux l’emprunter ?',
        ],
      },
      {
        greet: 'Ferme vite, le vent lit mon journal. Tu veux du thé, un timbre ou un joint de robinet ?',
        asks: [
          { art: 'objet-cle', name: 'Tu répares quoi, là ?', reply: 'La radio de Rhona. Elle voudrait que je fasse quelque chose pour la pluie. J’ai vérifié, ça vient bien de la météo.' },
          { art: 'chambre-livres-1', name: 'Et si tu ouvrais un atelier ?', reply: '~J’y pense tous les samedis. On sortirait les outils, et chacun viendrait avec ce qui est cassé chez lui. Il me manque une pièce avec un poêle.' },
        ],
        lines: [
          '~Quand Una sera partie, je serai le seul à vendre des timbres. Je ne tenais pas spécialement à en avoir le monopole.',
          'Ma caisse comptait mal les œufs. J’ai écrit au monsieur qui a fait le logiciel, en Finlande. Il l’a corrigé dans la nuit. Il ne m’a même pas demandé combien d’œufs.',
        ],
      },
      {
        greet: 'Maintenant, il y en a qui disent "open source". J’ai rajouté ça sous "logiciel libre" sur la caisse. Il a fallu une plus grande étiquette.',
        asks: [
          { art: 'signe-cle', name: 'Tu as trouvé ta pièce ?', reply: 'Ishbel me prête la librairie le samedi. La première fois, on a réparé le poêle. La deuxième fois, on a réparé ce qu’on avait fait au poêle.' },
          { art: 'objet-billet', gift: 'colis', name: 'Je prends le ferry.', reply: '~Attends, j’ai un colis pour le continent. Enfin, il est pour toi. C’est des biscuits, mais j’ai marqué "pièces détachées".' },
        ],
        lines: [
          '~Le colis du gardien est reparti. J’ai écrit dessus que le phare marchait tout seul. Je n’ai jamais su ce que c’était.',
          'Samedi, on a réparé des grille-pain. Il y en a un qui ne grille que d’un côté. Sa propriétaire l’a repris comme ça, elle préfère.',
        ],
      },
    ],
  },
  {
    id: 'rhona',
    name: 'Rhona',
    rounds: [
      {
        greet: 'Entre donc, tu as les mains bleues. Approche-les du poêle. Il pleut depuis juin et la météo a le culot d’appeler ça de la brume.',
        asks: [
          { art: 'objet-poule', name: 'Il y a une poule au salon.', reply: '~C’est le docteur Fraser. Elle a pris froid un hiver et elle n’est jamais ressortie. Je donne à mes poules des noms de médecins. Elles non plus ne s’excusent jamais.' },
          { art: 'signe-releve', name: 'Tu étais infirmière ?', reply: '~Toute l’île. J’en ai mis au monde la moitié et j’ai vacciné l’autre. Iain a pleuré. Il avait quarante ans.' },
          { art: 'objet-lentille', name: 'C’est quoi, cette lumière ?', reply: 'Au bout de la pointe ? C’est {veilleuse}. Un petit phare sans gardien. J’y vais à pied tous les dimanches, parce qu’on ne peut pas y aller autrement. Prends un bonnet.' },
          { art: 'objet-oeuf', gift: 'oeuf', name: 'Tu vends des œufs ?', reply: '~Ils sont dans la caisse au bord de la route. J’ai mis le nom des poules sur les boîtes, pour les compliments. Pour les réclamations, c’est moi.' },
          { after: 'casquette', art: 'objet-casquette', name: 'C’est la casquette du facteur ?', reply: 'Elle sèche. Hors saison, c’est lui qui a la chambre du fond. Il ne m’a jamais parlé de la vue, il part avant le jour et il rentre après.' },
          { art: 'ui-roue', name: 'Et les autres poules ?', reply: 'Elles dorment dans la vieille Hillman, au bord de la route. Elle ne roule plus depuis des années, mais elles se disputent encore les places de devant.' },
        ],
        lines: [
          '~Ishbel a emprunté trois fois le livre sur les hanches. Moi, je lui aurais dit la même chose en une fois.',
          'D’habitude, on voit toute la baie. Aujourd’hui, on voit la clôture. Reviens demain, on verra peut-être le portail.',
        ],
      },
      {
        greet: 'Essuie tes pieds, le docteur Fraser vient de faire sa tournée dans le salon. Cette pluie va finir par me tuer. Elle essaie depuis que je suis ici.',
        asks: [
          { art: 'ui-carte', name: 'Tu as toujours vécu ici ?', reply: '~Je suis venue pour un remplacement. Ça devait durer six semaines. Personne ne m’a jamais dit que c’était fini.' },
          { art: 'signe-cle', name: 'Tu loues une chambre ?', reply: '~Celle du fond, depuis que je suis à la retraite. Les gens viennent pour la vue et ils ont de la pluie. Alors je leur prends la tension, c’est compris dans le prix.' },
          { art: 'objet-poule', name: 'Comment va la poule ?', reply: 'Elle a pondu dans le tiroir à cuillères. Je n’ose plus l’ouvrir. Je mange ma soupe à la tasse depuis lundi.' },
        ],
        lines: [
          '~Calum m’a demandé d’examiner Roy. Il paraît qu’il ne dort plus. Le chien, lui, dort très bien.',
          'Mets tes moufles à sécher sur le poêle. Pas à gauche, c’est la place du docteur Fraser.',
        ],
      },
      {
        greet: 'Regarde-moi cette baie ! Il fait toujours un temps magnifique, ici. Je ne comprends pas les gens qui se plaignent.',
        asks: [
          { art: 'signe-releve', name: 'Et la pluie de janvier ?', reply: '~Quelle pluie ? Il a dû tomber trois gouttes, un mardi. Tu dois confondre avec une autre île.' },
          { art: 'objet-billet', name: 'Je prends le ferry.', reply: '~Montre tes mains. Elles ne sont plus bleues. C’est ennuyeux, je n’ai plus aucune raison médicale de te garder ici.' },
        ],
        lines: [
          'Le docteur Fraser est sortie ce matin. Elle est allée jusqu’au paillasson, elle a regardé la mer et elle est rentrée.',
          'J’ai sorti la deuxième chaise. Elle était sous les manteaux depuis l’automne. Assieds-toi, le thé est déjà dehors.',
        ],
      },
    ],
  },
  {
    id: 'murdo',
    name: 'Murdo',
    rounds: [
      {
        greet: 'Pardon ! J’avais Brahms dans les oreilles et je n’ai rien entendu. Entre, approche, je vais te montrer comment ça marche.',
        asks: [
          { art: 'objet-navette', name: 'Pourquoi des pédales ?', reply: 'Regarde mes pieds. Quand j’appuie là, les fils s’écartent et je passe la navette. Tu as vu ? Attends, je recommence. Cette fois, regarde mes mains.' },
          { art: 'objet-baladeur', name: 'Tu écoutes quoi ?', tape: 'brahms', reply: '~Du Brahms. Avec le bruit du métier, il me faut le casque. Je pédale en mesure, tu vois. Avec Mozart, j’avance bien. Avec Wagner, j’ai mal aux genoux.' },
          { art: 'objet-laine', name: 'C’est la laine de Calum ?', reply: '~Oui, et il ne me la fait pas payer assez cher. Dès que je lui en parle, il se met à compter ses moutons à voix haute jusqu’à ce que je me taise.' },
        ],
        lines: [
          'Tu as encore cinq minutes ? Tiens ce coin-là, on va retourner le tissu. Je vais te montrer où j’ai changé de fil.',
          '~En septembre, Calum m’a acheté une cravate. Il m’a dit que c’était pour la foire aux moutons. La foire est en août.',
        ],
      },
      {
        greet: 'Viens près du métier à tisser, c’est mon seul chauffage ! Tu tombes bien, je change de couleur. Assieds-toi, il faut que je t’explique.',
        asks: [
          { art: 'objet-laine', name: 'C’est quoi, ce motif ?', reply: 'Ce sont les barrières de Calum. Suis mon doigt, il y a un fil foncé pour chacune. Sous la quatrième, j’ai laissé un trou pour Roy.' },
          { art: 'cadeau-echarpe', name: 'C’est pour qui, l’écharpe ?', reply: '~Pour la boutique d’Eilidh. Elle brode les mots et je tisse ce qu’il y a autour. Elle voudrait plus de mots. Moi, je suis payé au mètre.' },
        ],
        lines: [
          '~Mon fil a cassé hier soir. Calum n’a plus entendu le métier et il est venu voir. Il était en pantoufles.',
          'Tu as vu mon compteur ? Avec tout ce que j’ai pédalé en décembre, j’aurais pu arriver à Glasgow. Il ne me manquait que la route.',
        ],
      },
      {
        greet: '~Ça fait drôle de ne plus entendre le métier. J’ai fini ma pièce de tissu ce matin, pile sur la dernière note. Je ne sais plus quoi faire de mes pieds.',
        asks: [
          { art: 'objet-navette', name: 'Elle est de quelle couleur ?', reply: 'Regarde la colline et plisse les yeux. Voilà. J’ai ajouté un fil blanc pour les moutons et un orange pour la ficelle qui traîne partout.' },
          { art: 'objet-billet', gift: 'rouleau', name: 'Je prends le ferry.', reply: '~Alors prends ça, c’est la fin du rouleau. C’est trop court pour une écharpe et trop grand pour un marque-page. Tu trouveras.' },
        ],
        lines: [
          'Demain, je commence une pièce toute bleue. Pour la couleur, il paraît qu’en mai il suffit de lever la tête.',
          '~Calum a remis sa cravate. Il l’a nouée à l’envers et on voit mon étiquette. Je n’ai rien dit, ça me fait de la publicité.',
        ],
      },
    ],
  },
  {
    id: 'agnes',
    name: 'Agnes',
    rounds: [
      {
        greet: '~Oh. Bonjour. Excuse-moi, je n’ai pas entendu la porte. Je finis cette aile et je suis à toi.',
        asks: [
          { art: 'objet-gravure', name: 'C’est si petit que ça ?', reply: 'C’est du buis. L’arbre ne devient jamais bien gros, alors je m’adapte. Là-dessus, il y a la baie, les maisons et le linge de Rhona. Tiens, prends la loupe.' },
          { art: 'objet-presse', name: 'Elle marche, cette presse ?', reply: 'Très bien, malgré son âge. On s’y est mis à plusieurs pour lui faire passer la porte, et après, il a fallu refaire la porte.' },
          { art: 'corbeau-pose', name: 'Et ce corbeau ?', reply: '~Il vient le matin, sur le rebord de la fenêtre. Comme je n’ose pas bouger, je grave toujours le même profil.' },
        ],
        lines: [
          '~Depuis ce matin, j’ai à peine avancé. Sur du buis, c’est une bonne journée.',
          'Sur le papier, ce que je creuse restera blanc et le reste sortira noir. Les taches brunes, c’est mon thé.',
        ],
      },
      {
        greet: 'Entre, entre. Je n’attendais personne, mais il y a une deuxième tasse. Pas sur cette chaise, s’il te plaît. La mer est en train d’y sécher.',
        asks: [
          { art: 'ui-roue', name: 'C’est le fourgon, là ?', reply: '~Oui, c’est minuscule. Ça ne t’ennuie pas que je l’aie gravé ? Pour le moment, je n’ai mis personne au volant. Je voulais te demander d’abord.' },
          { art: 'objet-lentille', name: 'Et cette lumière au large ?', reply: 'Sur {voisin} ? Il y avait un éclat dans le bois, juste à cet endroit. J’aurais pu le boucher. J’ai regardé par la fenêtre et je l’ai laissé.' },
        ],
        lines: [
          '~J’ai une gravure de 1961 avec une pierre levée de plus qu’aujourd’hui. Je n’ai jamais osé le dire à personne.',
          'Quand il y a trop de vent, je grave des cailloux. Ils ne bougent pas et ils ne demandent jamais à voir le résultat.',
        ],
      },
      {
        greet: 'Tu veux bien prendre la loupe ? Regarde sur la route, juste après le virage. Un peu plus bas.',
        asks: [
          { art: 'objet-gravure', name: 'C’est moi ?', reply: '~Oui. Un millimètre et demi, avec le manteau. J’aurais dû te demander avant. Si ça t’ennuie, je peux encore mettre un mouton devant.' },
          { art: 'objet-billet', gift: 'epreuve', name: 'Je prends le ferry.', reply: 'Alors emporte la première épreuve. D’habitude, je la garde. J’en ferai une autre, la route ne va pas bouger.' },
        ],
        lines: [
          '~Eilidh voudrait mes corbeaux sur des bonnets. Je lui ai dit non et je n’en ai pas dormi. J’ai glissé un mouton sous sa porte.',
          'Rhona trouve ma baie trop grise. Je l’ai pourtant dessinée chez elle, en janvier. Elle me demande si je suis sûre du mois.',
        ],
      },
    ],
  },
  {
    id: 'donnie',
    name: 'Donnie',
    rounds: [
      {
        greet: 'Dernier service avant Pâques ! Il me reste du haggis végétarien et des galettes de maïs. Personne n’a jamais commandé les deux ensemble.',
        asks: [
          { art: 'objet-taco', name: 'Et si je prends les deux ?', reply: '~Dans la même galette ? Attends. Du chou, un peu de sauce, et on ne dit rien à ma mère. Goûte. Non, goûte avant de parler.' },
          { art: 'goeland-pose', name: 'C’est ton goéland ?', reply: 'Gordon ? On travaille ensemble. Il goûte les frites des clients et il me laisse la vaisselle.' },
        ],
        lines: [
          '~De l’avoine, des haricots, des carottes et beaucoup de poivre. C’est un haggis sans mouton. Calum appelle ça un porridge qui a mal tourné.',
          'Cet hiver, je cuisine dans un hôtel d’Inverness. J’ai dit à Gordon que je partais en vacances.',
        ],
      },
      {},
      {
        greet: '~On ne rouvre qu’à Pâques, mais entre. Regarde tout en haut de l’ardoise. "Taco de haggis végétarien". J’ai fait descendre la soupe.',
        asks: [
          { art: 'objet-taco', name: 'Un taco de haggis ?', reply: 'Assieds-toi et goûte, le premier est pour toi. En octobre, il me restait du haggis et des galettes, et quelqu’un au comptoir avait faim. À Inverness, j’ai vendu des tacos comme ça tout l’hiver.' },
          { art: 'van-cassette-selon', name: 'C’est quoi, cette cassette ?', tape: 'selon', reply: '~C’est mon groupe, "Selon". Sur la face A, ils ont répété sans moi. Chaque fois que tu n’entends plus rien, c’est mon solo de batterie. Sur la face B, je suis rentré.' },
          { art: 'goeland-pose', name: 'Et Gordon ?', reply: 'D’après lui, il a passé tout l’hiver de garde sur le toit. Rhona l’a vu manger avec ses poules.' },
          { art: 'objet-billet', name: 'Je prends le ferry.', reply: 'Avant l’ouverture ? Alors emporte un taco, et mange-le à l’intérieur. Gordon connaît les horaires du bateau.' },
        ],
        lines: [
          '~Gordon s’est assis sur l’enseigne avant que la peinture sèche. J’avais peint un goéland. L’autre marque, c’est lui.',
          'Dans mon groupe, les autres ont répété tout l’hiver sans batterie. Depuis que j’ai repris les baguettes, ils disent qu’on entend à peine la différence. Je n’ai pas insisté.',
        ],
      },
    ],
  },
  {
    id: 'eilidh',
    name: 'Eilidh',
    rounds: [
      {},
      {
        greet: 'C’est fermé jusqu’à Pâques. Entre, il fait froid.',
        asks: [
          { art: 'signe-parole', name: 'Comment tu prononces ton prénom ?', reply: 'Eilidh. On dit É-li. Les deux dernières lettres sont là, mais elles ne font pas de bruit. À toi. Encore. Voilà, tu peux m’appeler.' },
          { art: 'cadeau-echarpe', name: 'Qu’est-ce qui est écrit ?', reply: '~C’est du gaélique. Si j’écris la traduction, les gens lisent l’étiquette et s’en vont. Va demander à Effie ce que ça veut dire, si tu as une heure.' },
          { art: 'ui-croquis', name: 'Tu dessines quoi ?', reply: 'La pochette d’une cassette pour un groupe d’ici. Ils s’appellent "Selon". Ils ont trouvé le nom sur l’horaire du ferry.' },
        ],
        lines: [
          '~Donnie, du café, est le batteur du groupe "Selon". Cet hiver, il travaille à Inverness, alors les autres jouent sans batterie. Les gens croient que c’est un style.',
          '~À l’école, on punissait ma grand-mère quand elle parlait gaélique. Moi, je le brode sur des bonnets et les gens les achètent.',
        ],
      },
      {
        greet: 'Lis-moi l’enseigne à voix haute, pour voir. Encore une fois, un peu moins vite. Voilà, tu te débrouilles déjà mieux que le facteur.',
        asks: [
          { art: 'ui-croquis', name: 'Et la cassette ?', reply: '~Elle est sortie. Sur la pochette, j’ai vérifié le gaélique mot à mot et j’ai laissé une faute dans le seul mot anglais.' },
          { art: 'objet-billet', name: 'Je prends le ferry.', reply: '~Alors prends un bonnet. Si on te demande ce qui est écrit, lis-le à voix haute et ne traduis pas. C’est bon pour le commerce.' },
        ],
        lines: [
          'La caisse d’Hector ne connaissait pas nos accents. Il a passé une nuit à les lui apprendre. Maintenant, elle en met sur les prix.',
          'Je voulais broder les corbeaux d’Agnes sur mes bonnets. Elle m’a dit non. Le lendemain, j’ai trouvé un dessin de mouton sous ma porte.',
        ],
      },
    ],
  },
];

// The places you can go into. what: what you see when you look closer, one text for each round, or one for all of them.
// The things themselves stand in world/rooms.js, under the same names.
export const INSIDE = {
  attente: {
    enter: 'Entrer dans la salle d’attente',
    what: {
      horaire: ['L’horaire d’hiver dit "lundi, mercredi, vendredi, selon". J’ai eu beau retourner la feuille, je ne sais toujours pas selon quoi.'],
      perdus: [
        'Aux objets perdus, il y a des parapluies pour gauchers, une béquille et un dentier étiqueté "pas à Calum".',
        'Quelqu’un a repris la béquille et laissé un mot à la place. "Merci, je marche."',
        'La caisse des objets perdus est propre. Il ne reste au fond que l’étiquette "pas à Calum".',
      ],
      chauffage: ['Le chauffage marche avec des pièces. Iain a laissé un tournevis attaché à une ficelle.'],
      atlas: [null, null, 'J’ai ouvert l’atlas. À côté de Leeds, Catriona a dessiné une petite lampe au crayon et écrit "cinq heures".'],
      naufrage: ['La photo du naufrage est accrochée à l’envers. Au dos, quelqu’un a écrit au crayon "pas celui-là".'],
    },
  },
  allume: {
    enter: 'Entrer dans la librairie',
    what: {
      voyages: ['Il reste l’étiquette "Voyages". Le bois est plus clair là où étaient les livres.'],
      comptoir: [
        'Le carnet de reçus est ouvert. "Une planche, quatre vis, un Stevenson offert."',
        'La liste du déménageur est pleine de cartons de livres. Un seul carton est marqué "Moi".',
        'Un mot d’Una sur le comptoir. "Ishbel, le poêle tire mieux si on lui parle. Attention à la marche."',
      ],
      leeds: ['Sur le plan de Leeds punaisé près du poêle, deux rues sont entourées. La plus petite est tout près de la gare.', null, 'Le plan de Leeds n’est plus au mur. Il reste les punaises et un rectangle propre.'],
      poele: ['Le chat dort sur le fauteuil des clients. Les clients ont droit au tabouret.', 'La bouilloire chauffe sur le poêle. Quelqu’un a glissé un marque-page entre deux bûches.', 'J’ai posé la main sur le poêle. Il est encore tiède.'],
    },
  },
  lampe: {
    enter: 'Entrer chez Effie',
    what: {
      fenetre: ['Effie laisse la lampe au bord de la fenêtre. Au milieu, elle lui cacherait le rocher.'],
      crochets: ['Seul le crochet du milieu est usé. Les deux autres sont neufs depuis très longtemps.'],
      sucre: ['Trois sucriers sont pleins. Sur le quatrième, Effie a collé une étiquette "visites".', null, 'Le sucrier des visites est à moitié vide.'],
      tasses: ['Toutes les tasses du vaisselier sont retournées, sauf une.'],
    },
  },
  barrieres: {
    enter: 'Entrer chez Calum',
    shut: 'Roy est dehors, donc Calum aussi.',
    what: {
      table: ['Une assiette, deux tasses.', 'Une assiette, deux tasses. Dans la deuxième, du thé froid et un poil de chien.', 'Une assiette, trois tasses.'],
      tablier: ['Le tablier à fleurs pend à un clou. Quelque chose de lourd tire sur la poche.', 'Le tablier à fleurs est toujours au clou. La cravate est pendue à côté.'],
      panier: ['Le panier de Roy a l’air neuf. C’est le vieux manteau d’à côté qui est couvert de poils.'],
      laine: ['Les aiguilles sont encore dans les mailles du chandail. Pas un grain de poussière sur la pelote.'],
      westerns: ['Une étagère entière de westerns. Ils sont rangés par cheval.'],
    },
  },
  epicerie: {
    enter: 'Entrer dans l’épicerie',
    what: {
      caisse: [
        'La caisse affiche "6 œufs". Quelqu’un a ajouté "ou 7" au feutre, à même la vitre.',
        'La caisse affiche "6 œufs". Quelqu’un a ajouté "ou 7" au feutre, à même la vitre.',
        'La caisse affiche toujours "6 œufs". Quelqu’un a effacé le "ou 7" sur la vitre.',
      ],
      colis: [
        'Un colis pour le gardien du phare attend ici depuis avril. Quelqu’un a écrit dessus "ne pas pencher".',
        'Un colis pour le gardien du phare attend ici depuis avril. Quelqu’un a écrit dessus "ne pas pencher".',
        'Le colis du gardien n’est plus là. Il a laissé un rectangle sans poussière sur l’étagère.',
      ],
      tiroirs: ['Chaque tiroir de vis a son étiquette. Celui marqué "divers" ne ferme plus.'],
      guichet: ['Une ardoise au guichet, "Poste ouverte quand je suis à droite".'],
      annonces: ['Sur le panneau, un vélo à vendre, une chorale qui cherche une basse et un chiot à donner depuis 1994.'],
    },
  },
  gravure: {
    enter: 'Entrer dans l’atelier de gravure',
    what: {
      presse: ['La presse en fonte est plus haute que moi. Le levier est noir, sauf là où les mains d’Agnes l’ont poli.'],
      epreuve: [
        'L’encre de la gravure est encore humide. Je reconnais la baie, la route et les maisons. Pas un chat dehors.',
        'Sur la route, Agnes a ajouté un fourgon gros comme une miette. J’arrive même à voir que le siège du conducteur est vide.',
        'À côté du fourgon, Agnes a gravé une silhouette en manteau, pas plus haute qu’un cil.',
      ],
      blocs: ['Sur les blocs de bois rangés debout, Agnes a tout gravé à l’envers. J’ai mis un moment à trouver le phare, là-bas à l’est.'],
      chutes: ['Agnes fait ses essais sur les chutes de buis. En fouillant dans le panier, j’ai trouvé un œil, une plume et un autre œil.'],
    },
  },
  tissage: {
    enter: 'Entrer dans l’atelier de tissage',
    what: {
      metier: [
        'Sur le métier à tisser, Murdo a installé une selle et un compteur de vélo. Le compteur indique 4 112 kilomètres.',
        'Depuis octobre, Murdo a fait quatre cents kilomètres sans quitter la pièce.',
        'Le compteur marque tout juste 5 000 kilomètres. Murdo a scotché une bougie d’anniversaire à côté.',
      ],
      bobines: ['Sur les bobines, je lis des noms de lieux. Sur la plus grosse, "Pluie, lundi".'],
      cassettes: ['D’après ses cassettes, Murdo a tissé neuf mètres avec Mozart, sept avec Brahms et deux avec Wagner. Le deux est souligné.'],
      couvertures: [
        'Les couvertures sont pliées et rangées par couleur. Sur la grise, un papier dit "Una, à emporter".',
        'Les couvertures sont pliées et rangées par couleur. Sur la grise, un papier dit "Una, à emporter".',
        'La couverture grise n’est plus là. Sur l’étagère, il reste le papier "Una, à emporter".',
      ],
    },
  },
  baie: {
    enter: 'Entrer chez Rhona',
    what: {
      fenetre: [
        'Par la grande fenêtre, je vois un piquet de clôture. Le reste de la baie est dans la brume.',
        'La baie a disparu sous la pluie. Rhona a essuyé un coin de la vitre, juste à la hauteur de ses yeux.',
        'On voit toute la baie. Au bout, sur la pointe, une petite lumière s’allume et s’éteint.',
      ],
      tiroir: [
        'Dans le tiroir, les cuillères sont rangées par taille, comme des instruments de chirurgie.',
        'Une bande de sparadrap tient le tiroir à cuillères fermé. On a écrit "occupé" dessus.',
        'Le tiroir est ouvert. Au milieu des cuillères, il y a un peu de paille et une plume rousse.',
      ],
      chaise: [
        'Sous les manteaux, on distingue encore les pieds d’une chaise.',
        'La pile de manteaux a grandi. Même les pieds de la chaise ont disparu.',
        'Les manteaux sont au crochet. Il y a maintenant une deuxième chaise à table, avec une tasse devant.',
      ],
      carnets: ['Rhona a rempli un carnet par an. Au dos de celui de 1961, je lis "hiver long, douze bébés".'],
      radio: ['La radio ne capte plus que la météo marine. Rhona lui répond.'],
    },
  },
  cafe: {
    enter: 'Entrer au café',
    shut: 'Fermé. Sur la porte, "De retour à Pâques". En dessous, au crayon, "Ne nourrissez pas le goéland. Il ment."',
    what: {
      ardoise: [
        'L’ardoise propose soupe, frites ou soupe avec frites. Tout en bas, en petit, "haggis végétarien, s’il vous plaît".',
        null,
        'Tout en haut de l’ardoise, en jaune, "Taco de haggis végétarien". La soupe est descendue d’une ligne.',
      ],
      friteuse: [
        'Près de la friteuse, il y a une seule frite dans une soucoupe. Devant, un petit carton plié indique "Réservé".',
        null,
        'Des frites pour deux. Donnie n’attend personne, mais Gordon passe et repasse devant la fenêtre.',
      ],
      fenetre: [
        'La fenêtre ferme avec une ficelle et trois nœuds. Gordon sait en défaire deux.',
        null,
        'Donnie a fait un quatrième nœud à la ficelle de la fenêtre. J’ai retrouvé la ficelle par terre.',
      ],
      batterie: [
        'À voir le sucrier sur la nappe, j’aurais dit une table ronde. Mais il y a une pédale de batterie qui dépasse.',
        null,
        'La nappe est partie. C’était bien une batterie, et Gordon s’est installé sur la grosse caisse.',
      ],
    },
  },
};

// Things to look at out of doors. Their places are in world/outside.js.
export const LOOKS = {
  filet: 'Quelqu’un a raccommodé le filet en bleu jusqu’au milieu. La navette est restée là.',
  caisses: 'Toute une pile de caisses. Sur chacune, je lis "Propriété du port de Peterhead. Ne pas emporter."',
  amarre: 'Une amarre, un nœud de chaise à chaque bout. Le bateau est parti avec une autre.',
  piquet: 'Sur le piquet, on a peint "600 m". En dessous, quelqu’un a gravé "Un mile" au couteau. Douze personnes ont signé.',
  bocal: 'Dans le bocal bien fermé, une boîte d’allumettes au sec, avec une mouette sur l’étiquette. Il manque une allumette.',
  seonaid: 'À la poupe, SEÒNAID II. Sous la peinture, on lit encore l’ancien nom. C’était déjà Seònaid.',
  bouteille: '"Si tu trouves ça, écris-moi pour me dire où. Catriona, Lossay." La bouteille a fait son chemin jusqu’ici.',
  ampoule: 'Cette ampoule a traversé l’Atlantique sans se casser. Moi, j’en casse en les dévissant.',
  botte: 'Dans cette botte gauche, j’ai trouvé une moule. Elle a l’air d’habiter là.',
  baleine: 'On tiendrait à deux sur cette vertèbre de baleine. Quelqu’un y a gravé "1958" et la longueur de corde qui manquait.',
  cabane: 'Un bocal de crayons verts sur une caisse retournée. Au mur, le relevé des feux va jusqu’à ce matin.',
  moufle: 'Une moufle d’enfant enfilée sur un piquet. Le pouce indique le vent.',
  soucoupe: 'La maison n’a plus de toit. Dans l’évier en pierre, il reste une soucoupe toute propre.',
  banc: 'Le banc est scellé dans le mur, face à la porte. Pour voir le feu, il faut tourner la tête.',
  'compas-rendu': 'Le compas est de nouveau au pied de la tombe. Il y avait de la pluie sur le verre, alors je l’ai essuyé.',
  galets: 'Sur chaque tombe sans nom, il y a un galet blanc. Dans l’herbe, il y en a un de plus, d’avance.',
  tracteur: 'Un merle a fait son nid sous le capot. Calum a accroché au volant un carton où il a écrit "En réparation".',
  poules: 'Des poules se sont installées dans cette vieille Hillman. Elles ont pris les places avant.',
  bus: 'L’horaire date de 1989. En bas, au stylo, "il passe quand même".',
  barrage: 'Un drapeau en papier de bonbon flotte sur le barrage de galets. En amont, trois bateaux d’écorce attendent l’ouverture.',
  morag: 'Quelqu’un a gravé sous le banc "Pour Morag, qui trouvait la vue surfaite".',
  oeufs: 'Sur chaque boîte d’œufs, on a écrit le nom de la poule. La boîte du docteur Fraser est vide.',
  sentier: '"Phare, à pied seulement, une demi-heure." Dessous, au crayon, "une heure avec Rhona, elle s’arrête pour les oiseaux".',
  passerelle: 'Deux planches enjambent le ruisseau. Pour qu’on ne glisse pas, quelqu’un y a cloué un paillasson marqué "Bienvenue".',
  veilleuse: 'Le feu s’allume une seconde sur six. Ni escalier ni gardien. Sur la porte, "En cas de panne, prévenir Rhona".',
};

// Red cupboards by the road, with cakes in them, a chest for the money, and nobody. see: what there is when you open the door, cakes: one of them for you.
// One text for each of the three rounds, like INSIDE. Their places are in world/outside.js.
export const HUTS = {
  portail: [
    {
      see: 'Dans l’armoire rouge, des gâteaux et un coffret pour la monnaie. J’ai attendu un peu avant de me servir.',
      cakes: [
        { art: 'objet-sable', name: 'Un sablé', text: 'J’ai mis mes pièces dans le coffret, à côté d’un bouton de manteau.' },
        { art: 'objet-brownie', name: 'Un carré au chocolat', text: 'J’ai mis une livre dans le coffret et repris la monnaie. Un mouton me regardait, alors j’ai recompté.' },
      ],
    },
    {
      see: 'Une boîte sur deux est vide. Sur un couvercle, je lis "Peu d’œufs cette semaine. Voir le docteur Fraser."',
      cakes: [
        { art: 'objet-avoine', name: 'Un carré d’avoine', text: 'Ce carré d’avoine est sans œufs. Je l’ai mangé sous la pluie et il a mieux résisté que moi.' },
        { art: 'objet-sable', name: 'Un sablé', text: 'Il y a un bouton de manteau parmi les pièces. Après avoir payé, je l’ai remis bien en vue.' },
      ],
    },
    {
      see: 'Les boîtes sont pleines. Sur le coffret, un mot pour la personne qui a laissé le bouton. "Merci, le manteau est réparé."',
      cakes: [
        { art: 'objet-banane', name: 'Du pain aux bananes', text: 'J’ai payé d’avance pour toute la semaine. Ensuite, j’ai pensé au ferry.' },
        { art: 'objet-brownie', name: 'Un carré au chocolat', text: 'J’ai laissé une livre sans reprendre la monnaie. Le mouton était témoin.' },
      ],
    },
  ],
  lande: [
    {
      see: 'Une armoire à gâteaux, et pas une maison en vue. Le pain aux bananes est encore tiède.',
      cakes: [
        { art: 'objet-banane', name: 'Du pain aux bananes', text: 'J’ai laissé mes pièces et regardé des deux côtés de la route. Ça fait une heure que je n’ai croisé personne.' },
        { art: 'objet-avoine', name: 'Un carré d’avoine', text: 'Mes cinquante pence ont rejoint un franc et dix pfennigs au fond du coffret.' },
      ],
    },
    {
      see: 'La pluie tambourine sur le toit de l’armoire. Pas une empreinte dans la boue, et le gâteau est encore tiède.',
      cakes: [
        { art: 'objet-banane', name: 'Du pain aux bananes', text: 'J’ai payé ma tranche et attendu un peu, au cas où quelqu’un viendrait. Puis j’en ai repris une, et je l’ai payée aussi.' },
        { art: 'objet-brownie', name: 'Un carré au chocolat', text: 'J’ai laissé un mot. "C’est très bon. Qui êtes-vous ?" La pluie a effacé la moitié de la question.' },
      ],
    },
    {
      see: 'Le gâteau est encore tiède. Au dos d’un mot laissé en janvier, quelqu’un a répondu "Moins de sucre qu’avant".',
      cakes: [
        { art: 'objet-banane', name: 'Du pain aux bananes', text: 'Des traces de pas vont jusqu’à la maison en ruine. Je cherche celles du retour.' },
        { art: 'objet-sable', name: 'Un sablé', text: 'J’ai laissé un sablé sur le rebord, face à la maison en ruine. Ça m’a paru poli.' },
      ],
    },
  ],
  bois: [
    {
      see: 'Sur la porte, on a écrit "Fermez bien, le mouton sait ouvrir". Il manque la moitié du gâteau.',
      cakes: [
        { art: 'objet-avoine', name: 'Un carré d’avoine', text: 'Un mouton m’a regardé manger jusqu’à la dernière miette.' },
        { art: 'objet-brownie', name: 'Un carré au chocolat', text: 'J’ai bien refermé la porte. À peine le dos tourné, j’ai entendu la poignée bouger.' },
      ],
    },
    {
      see: 'On a posé un verrou neuf. Juste en dessous, à hauteur de museau, la peinture est toute léchée.',
      cakes: [
        { art: 'objet-sable', name: 'Un sablé', text: 'J’ai fait coulisser le verrou vers la gauche sans un bruit. Le mouton regardait.' },
        { art: 'objet-avoine', name: 'Un carré d’avoine', text: 'J’ai mangé mon carré d’avoine dans le fourgon, vitres fermées.' },
      ],
    },
    {
      see: 'La pancarte a changé. "Fermez bien, l’agneau apprend vite."',
      cakes: [
        { art: 'objet-brownie', name: 'Un carré au chocolat', text: 'J’ai payé mon gâteau. L’agneau a goûté mon lacet et il n’a rien payé.' },
        { art: 'objet-banane', name: 'Du pain aux bananes', text: 'J’ai mangé ma tranche d’une main en tenant le verrou de l’autre.' },
      ],
    },
  ],
};

// Somebody else's things. You carry them until you meet whoever has lost them.
export const LOST = [
  { id: 'lunettes', name: 'Des lunettes', to: 'effie', found: 'Une branche des lunettes tient avec du fil. À l’intérieur de l’étui, je lis "E. MacA."', reply: '~Mes lunettes du dimanche ! Elles étaient chez mon mari, alors. De son vivant, il les rangeait déjà n’importe où. Reprends du sucre.' },
  { id: 'balle', name: 'Une balle mâchée', to: 'calum', found: 'Une balle en caoutchouc, mâchée d’un seul côté.', reply: '~C’est bien la balle de Roy, mais tant que tu le regarderas, il fera semblant de ne l’avoir jamais vue. Pose-la par terre et tourne un peu la tête.' },
  { id: 'sifflet', name: 'Un sifflet en laiton', to: 'iain', found: 'Un sifflet en laiton au bout d’une corde bleue. Il marche.', reply: '~Le sifflet de {attente} ! Depuis août, je siffle les départs avec les doigts. Les touristes applaudissent. Garde ça pour toi.' },
  { id: 'torche', name: 'Une lampe de poche', to: 'catriona', found: 'Au fond de l’eau, une lampe de poche brille encore.', reply: 'Alors, soit le Voisin n’a pas pris ma lampe, soit il me l’a rendue. Je vais noter les deux au crayon. Elle marche encore ?' },
];

// What ends up on the roof of the van. Whoever you have helped leaves it by the wheel, and the text comes once it is tied on.
// When each of them comes is in src/main.js, how it looks in src/vehicle/roof.js.
export const ROOF = [
  { id: 'flotteur', name: 'Attacher le flotteur au toit', text: 'J’ai accroché le flotteur au coin du toit. Il a survécu à la mer, on verra s’il survit à ma conduite.' },
  { id: 'fanion', name: 'Attacher le fanion au toit', text: 'Un fanion de casier, de la part d’Iain. Il veut me voir arriver avant de siffler.' },
  { id: 'geranium', name: 'Attacher le géranium au toit', text: 'Un géranium, avec un mot d’Effie. "Il n’a jamais vu l’autre côté de l’île."' },
  { id: 'moulin', name: 'Attacher le moulin au toit', text: 'Catriona a fait un moulin à vent avec une carte marine. Chaque fois qu’il tourne, elle note que le fourgon roule.' },
  { id: 'chaise', name: 'Attacher la chaise au toit', text: 'La chaise de la librairie. Una l’a vendue lundi, et je viens d’apprendre à qui.' },
  { id: 'poutre', name: 'Attacher la poutre au toit', text: 'Le bout de poutre de Calum ne rentre pas dans le fourgon. Il faut en sortir une bonne partie des livres.' },
  { id: 'antenne', name: 'Attacher l’antenne au toit', text: 'Une antenne d’Hector, faite avec un cintre. Quand il pleut, on peut toujours y pendre un manteau.' },
];

// The wireless of the van. It comes on by itself, crackles, and stops at the word you were waiting for. Once Hector has seen to it,
// it gets to the end of its sentences and plays cassettes. How it sounds is in src/audio/radio.js.
export const RADIO = {
  first: 'La radio s’est allumée toute seule. Un bout de bande dépasse. Elle a avalé une cassette.',
  ask: 'Ma radio grésille.',
  far: 'Gare-toi devant ma porte. Je répare tout, mais je ne promène pas mes tournevis sous la pluie.',
  reply: 'J’ai ouvert ta radio pendant que tu lisais les étiquettes. J’en ai sorti une cassette d’Ishbel, je l’ai rembobinée au crayon. Il me reste une vis, mais la radio marche mieux sans.',
  tune: 'Chercher une station',
  stop: 'Éteindre la radio',
  waves: [
    { cut: '"Avis de grand vent sur les îles. Les habitants sont priés de…"', full: '"Avis de grand vent sur les îles. Les habitants sont priés de rentrer leur linge."' },
    { cut: '"Et le numéro gagnant de ce soir est le quarante…"', full: '"Et le numéro gagnant de ce soir est le quarante-sept. Personne ne l’avait."' },
    { cut: '"Le meurtrier, mesdames et messieurs, n’était autre que…"', full: '"Le meurtrier, mesdames et messieurs, n’était autre que le facteur."' },
    { cut: '"Pour des scones bien hauts, il suffit d’ajouter…"', full: '"Pour des scones bien hauts, il suffit d’ajouter de la patience. La recette complète, demain."' },
    { cut: '"Et maintenant, un message pour Lossay, de la part de…"', full: '"Et maintenant, un message pour Lossay, de la part d’Ishbel. Elle vous demande d’aller doucement dans les descentes."' },
  ],
  // got: when somebody gives it to you. text: the first time it plays.
  tapes: {
    ete: { name: 'Kilmoran, août 74', got: 'Hector m’a rendu la cassette d’Ishbel. La bande est encore un peu frisée.', text: 'Sur la cassette d’Ishbel, j’entends la mer, un bal derrière une porte et, tout près du micro, des verres qui trinquent.' },
    brahms: { name: 'Brahms, pour pédaler', got: 'Murdo m’a donné sa cassette de Brahms. Il la connaît par les pieds.', text: 'J’entends le métier de Murdo battre la mesure derrière la berceuse de Brahms.' },
    selon: { name: 'Selon, les répétitions', got: 'Donnie m’a donné la cassette de son groupe. Il en a encore tout un tas chez sa mère.', text: 'Sur la face A, ils ont laissé un silence à la place de chaque solo de Donnie. Sur la face B, il est rentré.' },
  },
};

// Doors nobody opens before Easter, one line each
export const KNOCKS = [
  'Sous la poignée, un mot plié en deux. "La clé est sous la brique. La brique est chez Una."',
  'J’ai collé l’oreille à la porte. Une pendule marche encore.',
  'Un rideau a bougé. La fenêtre était restée ouverte.',
  'Devant la porte, une grande et une petite paire de bottes. Elles sont pleines d’eau de pluie.',
  'Un chien a aboyé une fois, puis s’est tu, comme s’il s’était trompé de maison.',
  'Un dépliant de l’office du tourisme dépasse de la boîte aux lettres. "Lossay, toute l’année."',
  'Une affichette sur la vitre dit "Fermé pour cause d’hiver".',
];

export const ASIDES = {
  drive: { keys: 'Conduire avec les flèches ou Z Q S D', touch: 'Le pouce gauche conduit', pad: 'Conduire avec le stick gauche ou les gâchettes' },
  film: 'Pellicule terminée.',
  deep: 'L’eau vient de passer par-dessus ma botte gauche.',
  out: 'Sortir',
  knock: 'Frapper',
  see: 'Regarder',
  take: 'Ramasser',
  hut: 'Ouvrir l’armoire',
  cake: 'Choisir un gâteau',
  shut: 'Refermer',
  // Only for screen readers
  traffic: 'Le fourgon du facteur approche.',
  wave: 'Le facteur te salue.',
  sheep: 'Moutons sur la chaussée.',
  horn: 'Un mouton reste couché près du véhicule.',
};

glue([ARRIVAL, ATLAS, ENVELOPE, CARDS, MY_CARD, PEOPLE, SIGHTS, NOTES, ROUNDS, BEACH, ENDING, VILLAGERS, INSIDE, LOOKS, LOST, ROOF, RADIO, KNOCKS]);

localise({ ROUNDS, ARRIVAL, ATLAS, ENVELOPE, BOOKS, CARDS, MY_CARD, PEOPLE, SIGHTS, NOTES, BEACH, ROOM, ENDING, VILLAGERS, INSIDE, LOOKS, LOST, ROOF, RADIO, KNOCKS, ASIDES });
