export function translate(text) {
  if (typeof text !== 'string') return text;
  return english[text.replace(/[\u00a0\u202f]/g, ' ')] ?? text;
}

export function translateTree(obj, to = translate) {
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') obj[key] = to(value);
    else if (value && typeof value === 'object') translateTree(value, to);
  }
  return obj;
}

const english = {
  __proto__: null,

  // The three Wednesdays and Ishbel’s letters
  'L’automne, première tournée': 'Autumn, first round',
  'Sur le ferry, une femme m’a demandé si je lisais aussi à voix haute. Le moteur a couvert ma réponse, mais elle a dit qu’elle préviendrait sa mère.':
    'On the ferry a woman asked if I read aloud as well. The engine drowned out my answer, but she said she’d let her mother know.',
  'Si tu lis ce mot, c’est qu’Iain t’a donné les clés. Trouve-lui un livre. Passe ensuite chez Calum, puis chez Effie. Si Iain te demande quelle hanche, c’est la gauche. Il me doit une livre.':
    'You’ll find Iain on the pier. Call in on Calum next, then Effie. If Iain asks which hip, it’s the left one. He owes me a pound.',
  'Au fond de la boîte à fiches': 'At the bottom of the card box',
  'Un timbre suffit pour m’envoyer la liste des prêts à l’hôpital. Je t’en ai laissé trois, au cas où tu voudrais me raconter ta journée.\n\nIshbel\n\nP.-S. Le chien de Calum s’appelle Roy. Il répond aussi à "biscuit".':
    'One stamp will get the list of loans to me in hospital. I’ve left you three in case you feel like telling me about your day.\n\nIshbel\n\nPS Calum’s dog is called Roy. He also answers to ‘biscuit’.',
  'L’hiver, après les fêtes': 'Winter, after the holidays',
  'Au début, j’écrivais la liste des prêts en haut de mes lettres à Ishbel. La dernière fois, il a fallu une deuxième enveloppe pour la liste.':
    'I used to put the list of loans at the top of my letters to Ishbel. Last time I needed a second envelope for the list.',
  'Iain s’est mis à l’abri dans la salle d’attente. Calum est à la ferme, Effie dans sa cuisine. Prévois du temps pour le Marjory.':
    'Iain’s sheltering in the waiting room. Calum’s at the farm, Effie’s in her kitchen. Allow time for the Marjory.',
  'Une lettre d’Ishbel': 'A letter from Ishbel',
  'Hier, j’ai marché jusqu’au bout du couloir. Au retour, j’ai doublé le chariot du thé.\n\nMa jambe gauche traîne encore. Le soir, je débraye sous la couverture.\n\nAu printemps, je reprendrai le volant et tu pourras rentrer chez toi. J’ai demandé à Iain de te garder une place sur le bateau.\n\nIshbel':
    'Yesterday I walked to the end of the corridor. On the way back I overtook the tea trolley.\n\nMy left leg still drags a little. At night I work the clutch under the blanket.\n\nCome spring I’ll be driving again and you can go home. I’ve asked Iain to keep you a place on the boat.\n\nIshbel',
  'Le printemps, le dernier ferry': 'Spring, the last ferry',
  'J’ai fait ma valise hier soir. Ce matin, j’ai mis une lessive en route.':
    'I packed my case last night. This morning I put a wash on.',
  'Pas de livres aujourd’hui. Passe dire au revoir à Iain, Calum et Effie. Je me débrouillerai pour les clés.':
    'No books today. Go and say goodbye to Iain, Calum and Effie. I’ll sort out the keys.',
  'Une fiche à mon nom': 'A card in my name',
  'J’ai appelé Effie pour avoir ton adresse. C’était la dernière case à remplir sur ta fiche.\n\nJe l’ai entendue fouiller dans ses tiroirs, puis elle m’a lu le dos d’une enveloppe.\n\n"Mais c’est ton adresse, Effie."\n\n"Je sais, Ishbel."':
    'I rang Effie for your address. It was the last blank on your card.\n\nI could hear her rummaging through her drawers. Then she read me the back of an envelope.\n\n‘But that’s your address, Effie.’\n\n‘I know, Ishbel.’',

  // Books on the shelves and loan cards
  'Les Convois de l’Arctique': 'The Arctic Convoys',
  'Le Temps des harengs': 'The Herring Years',
  'Le Diesel marin sans peine': 'Marine Diesels Made Easy',
  'collectif': 'various authors',
  'La Piste d’Abilene': 'The Abilene Trail',
  'Sept hommes au canyon': 'Seven Men at the Canyon',
  'Tailler ses rosiers': 'Pruning Your Roses',
  'La Baleine de Stornoway': 'The Stornoway Whale',
  'Gardiens de phare': 'Lighthouse Keepers',
  'Un cœur à Édimbourg': 'A Heart in Edinburgh',
  'à l’hôpital': 'in hospital',
  'La seconde accroche. Glisse dans le carnet ce que tu trouves entre les pages. Une fois, j’ai rendu une lettre à la mauvaise femme.':
    'Second gear sticks. Tuck anything you find between the pages into the notebook. I once gave a letter back to the wrong woman.',
  'Le Large, réservé': 'The Open Sea, reserved',
  'Votre hanche et vous': 'Your Hip and You',
  'Votre hanche et vous, chapitre 2': 'Your Hip and You, chapter 2',
  'Recruter sans se tromper': 'How to Hire the Right Person',
  'Il aime les batailles navales, avec les plans. Cache les crayons. Il m’a coulé le Bismarck sur la toile cirée.':
    'He likes sea battles, with maps. Hide the pencils. He sank the Bismarck on my oilcloth.',
  'Contes et récits des îles': 'Island Tales and Legends',
  'Le Touriste, mode d’emploi': 'How to Handle a Tourist',
  'Contes et récits des îles, édition augmentée': 'Island Tales and Legends, expanded edition',
  'Tobrouk heure par heure': 'Tobruk Hour by Hour',
  'Narvik, avril 1940': 'Narvik, April 1940',
  'Avant de lui prêter un western, lis les deux dernières pages. Il faut que le cheval rentre à la maison.':
    'Before you lend him a western, read the last two pages. The horse has to get home.',
  'Le Dernier Convoi de Laramie': 'The Last Wagon Train from Laramie',
  'Trente chandails sans patron': 'Thirty Jumpers Without a Pattern',
  'Un colt de trop': 'One Colt Too Many',
  'Rosiers de plein vent': 'Roses for Exposed Gardens',
  'Dresser un jeune chien': 'Training a Young Dog',
  'La Loi à Red Fork': 'The Law at Red Fork',
  'Poussière sur Tucson': 'Dust over Tucson',
  'Le Shérif de Dry Creek': 'The Sheriff of Dry Creek',
  'Des histoires de mer en gros caractères. Je lui gardais le Marjory pour janvier. Elle m’a fait rouvrir le fourgon pour l’avoir dès octobre.':
    'Sea stories in large print. I was saving the Marjory for January. She made me open the van again so she could have it in October.',
  'Le Trois-mâts Marjory': 'The Three-Masted Marjory',
  'Les Amants de Bath, rendu par la fenêtre': 'The Lovers of Bath, returned through the window',
  'Tempêtes': 'Storms',
  'Garde-lui le livre de Calum. Laisse le coin plié. Elle m’a demandé si elle pourrait renvoyer le plan par la poste, une fois à Leeds.':
    'Save Calum’s book for her. Leave the corner folded down. She asked if she could post the map back once she’s in Leeds.',
  'S’installer dans une île': 'Making Your Home on an Island',
  'Cinquante façons de cuire un mouton': 'Fifty Ways to Cook a Sheep',
  'Grandes tablées': 'Cooking for a Crowd',
  'Un seul couvert': 'A Place for One',
  'Leeds, plan des rues': 'Leeds Street Atlas',
  'école de Kilmoran': 'Kilmoran School',
  'Six livres par enfant pour les vacances des pommes de terre. Les trois autres sont pour son frère. Comment s’appelle-t-il, cette année ?':
    'Six books each for the tattie holidays. The other three are for her brother. What’s his name this year?',
  'Les Étoiles à l’œil nu': 'Stargazing with the Naked Eye',
  'À quoi servent les nuages': 'What Clouds Are For',
  'Reconnaître un bateau à ses feux': 'Identify a Ship by Its Lights',
  'Tenir un journal de bord': 'Keeping a Logbook',
  'Lire la nuit sans s’abîmer les yeux': 'Reading at Night Without Straining Your Eyes',
  'Le Morse en dix jours': 'Morse in Ten Days',
  'et trois que je n’ai pas vus passer': 'and three that slipped past me',
  'au carrefour': 'at the crossroads',
  'J’ai prolongé le prêt en octobre. Si on te demande encore de déclarer ce livre perdu, donne-leur mon numéro à l’hôpital.':
    'I renewed the loan in October. If they ask you to mark the book as lost again, give them my number at the hospital.',
  'Le Large': 'The Open Sea',
  'rappel': 'reminder',
  'prolongé': 'renewed',
  'prolongé, amende rayée': 'renewed, fine crossed out',
  'Ma fiche': 'My card',
  'chez Effie MacAskill': 'c/o Effie MacAskill',
  'C’est Calum qui a pris la photo. Sur l’original, on voit un bout de ta manche. Iain a glissé ton billet de retour dans le livre.':
    'Calum took the photograph. You can see a bit of your sleeve in the original. Iain slipped your return ticket into the book.',

  // Dates on the rounds and loan cards
  'oct. 1997': 'Oct 1997',
  'janv. 1998': 'Jan 1998',
  'avr. 1998': 'Apr 1998',
  '6 oct. 1971': '6 Oct 1971',
  '22 févr. 1995': '22 Feb 1995',
  '6 mars 1996': '6 Mar 1996',
  '5 févr. 1997': '5 Feb 1997',
  '3 sept. 1997': '3 Sep 1997',
  '6 févr. 1974': '6 Feb 1974',
  '20 févr. 1974': '20 Feb 1974',
  '6 mars 1974': '6 Mar 1974',
  '18 janv. 1989': '18 Jan 1989',
  '1er févr. 1989': '1 Feb 1989',
  '17 sept. 1997': '17 Sep 1997',
  '1er oct. 1997': '1 Oct 1997',
  '8 mars 1995': '8 Mar 1995',
  '22 mars 1995': '22 Mar 1995',
  '17 avr. 1996': '17 Apr 1996',
  '1er mai 1996': '1 May 1996',
  '12 janv. 1994': '12 Jan 1994',
  '11 janv. 1995': '11 Jan 1995',
  '5 avr. 1995': '5 Apr 1995',
  '10 janv. 1996': '10 Jan 1996',
  '8 janv. 1997': '8 Jan 1997',
  '11 oct. 1978': '11 Oct 1978',
  '3 janv. 1979': '3 Jan 1979',
  '20 janv. 1988': '20 Jan 1988',
  '5 déc. 1990': '5 Dec 1990',
  '16 oct. 1996': '16 Oct 1996',
  '3 mai 1961': '3 May 1961',
  '14 juin 1961': '14 Jun 1961',
  '4 oct. 1961': '4 Oct 1961',
  '3 oct. 1962': '3 Oct 1962',
  '2 oct. 1996': '2 Oct 1996',

  // Iain
  'C’est toi l’Ishbel de cet hiver ? Bienvenue à {attente}. Ici, on te garantit l’heure du départ et pour le jour on fait au mieux.':
    'So you’re this winter’s Ishbel? Welcome to {attente}. We guarantee the time of departure here. We do our best with the day.',
  'Tiens, je te rends le livre sur Narvik. Tu diras à Ishbel que sa pièce est à la page 112. \nAlors, tu m’as apporté quoi comme guerre navale ?':
    'Here’s Narvik back. Tell Ishbel her pound’s on page 112. So, what war have you brought me?',
  '~Mourmansk ! Mon père y est allé pendant la guerre. Il n’a jamais voulu en parler. Alors, quand on me demande, j’invente.':
    'Murmansk! My father went there in the war. He never would talk about it. So when people ask, I make it up.',
  '~Ma grand-mère vidait soixante harengs à la minute. Aux touristes, je dis quatre-vingts. Elle est en photo là-dedans ?':
    'My granny could gut sixty herring a minute. I tell the tourists eighty. Is there a picture of her in there?',
  '~Retourne le livre ! Si les passagers voient que je cherche encore comment marche le moteur, je peux faire une croix sur les billets de retour.':
    'Turn the book over! If the passengers see I’m still figuring out how the engine works, I can forget about selling returns.',
  'Sous la pièce d’une livre, un ticket de bateau de 1974. "La Dame à la lanterne. Tour du rocher au couchant, 75 pence." Au dos, quelqu’un a barré Morag et Flora, puis souligné deux fois Seònaid.':
    'Under the pound coin, a boat ticket from 1974. ‘The Lady with the Lantern. Round the rock at sunset, 75 pence.’ On the back someone’s crossed out Morag and Flora and underlined Seònaid twice.',
  'À Kilmoran. Ici, tout le monde dit "{allume}". Tu peux y acheter des livres, des timbres et, depuis mardi, des étagères. Du pin massif, si ça t’intéresse.':
    'Kilmoran. Everyone here just calls it {allume}. You can buy books, stamps and, since Tuesday, shelving. Solid pine, if you’re interested.',
  'Un Anglais a mesuré {mile}. Il paraît qu’il ne fait que six cents mètres. Je lui ai offert son billet de retour.':
    'An Englishman measured {mile}. Only six hundred metres, apparently. I gave him a free ticket home.',
  '~D’après le nouveau guide, c’est le fantôme d’un gardien de phare. Il n’y a jamais eu de phare sur ce rocher ! Sur mes billets, c’est la Dame à la lanterne.':
    'The new guidebook says it’s the ghost of a lighthouse keeper. There’s never been a lighthouse on that rock! My tickets say the Lady with the Lantern.',
  '~Les poutres de Calum viennent d’un galion de l’Armada. Pour une livre de plus, je t’emmène les voir. On attendra qu’il ait pris le bateau.':
    'Calum’s beams came off a Spanish Armada galleon. Another pound and I’ll take you to see them. We’ll wait till he’s on the ferry.',
  'Cette pluie nous arrive tout droit de Terre-Neuve, sans escale. Tends ton verre, j’en ai plein la manche.':
    'This rain’s come all the way from Newfoundland, non-stop. Hold out your glass, I’ve a sleeveful.',
  '~En juillet, à cette heure-ci, je sors le bateau. Six livres pour voir la Dame à la lanterne. Les enfants la voient les premiers. Ils ne paient pas.':
    'In July I take the boat out about now. Six pounds to see the Lady with the Lantern. The children always spot her first. They go free.',
  '~Effie t’a parlé de ma grand-mère ? Même juste un prénom ? C’est pour la prochaine édition.':
    'Did Effie say anything about my granny? Even a first name? It’s for the next edition.',
  '~Un roman d’amour pour Effie ! Ça reste entre nous. Au moins jusqu’au bateau de six heures.':
    'A romance for Effie! It’ll go no further. Anyway, there’s no boat till six.',
  '~Tu as laissé le livre sur les phares à Effie ? Il y a une photo de la relève à la fin. Avec Ishbel, on avait plié la page pour qu’elle ne tombe pas dessus.':
    'Did you leave Effie the one on lighthouses? There’s a photo of the relief crew at the back. Ishbel and I folded the page over so she wouldn’t see it.',
  '~Calum n’arrêtait pas de prendre le bateau en septembre. Pour ses dents, à ce qu’il dit. Il avait mis sa cravate à chaque fois.':
    'Our Calum was never off the boat in September. His teeth, he says. Wore a tie every time.',
  'Page 63, j’ai trouvé mon père. De dos, évidemment. J’ai fait agrandir la photo pour ma fille. Elle l’a reconnu à ses oreilles.':
    'Found my father on page 63. Back to the camera, of course. I had the photo blown up for my daughter. She knew him by his ears.',
  'La troisième en partant de la gauche, c’est ma grand-mère. Ma fille a les mêmes mains. Tiens, je t’ai marqué la page.':
    'Third from the left, that’s my granny. My daughter’s got the very same hands. Here, I’ve marked the page for you.',
  'Tu vois la tache, là ? Ma fille et moi, le lendemain de Noël, on a démonté l’injecteur sur la table de la cuisine. Elle a voulu garder le schéma.':
    'See that stain? My daughter and I took the injector apart on the kitchen table on Boxing Day. She wanted to keep the diagram.',
  'Ma fille m’a laissé son magnétophone. Elle voudrait que j’enregistre une histoire du soir pour la petite, à Glasgow.':
    'My daughter’s left me her tape recorder. She wants a bedtime story for the wee one in Glasgow.',
  'Dès que j’appuie sur le bouton rouge, je débite les horaires du ferry. Reste un peu. Pose-moi une question, comme d’habitude.':
    'Soon as I press the red button I start reading out the ferry times. Stay a minute. Ask me something, the way you do.',
  'Ton premier voyage ?': 'Your first crossing?',
  'Ah, la première fois ! Mon père m’avait dit qu’on dormirait à bord. J’avais déjà mon pyjama sous mon pantalon quand on a quitté la maison.':
    'Ah, the first time! My father said we’d be sleeping on board. I had my pyjamas on under my trousers before we’d even left the house.',
  'Iain a mimé sa façon de descendre l’échelle de la cabine. On a recommencé pour la cassette, avec les bruits de pieds.':
    'Iain showed me how he used to climb down the ladder to the cabin. We did it again for the tape, this time with the sound of his feet.',
  'Ma fille m’a envoyé une photo de la petite à un mariage. Tu vois ce qui dépasse, là, au poignet ? C’est son pyjama.':
    'My daughter sent me a photo of the wee one at a wedding. See what’s peeping out there at the wrist? Her pyjamas.',
  'Tu savais nager ?': 'Could you swim?',
  'À neuf ans, oui. À huit ans, je le croyais, mais j’avais pied. Ma sœur déplaçait la corde à chaque marée pour que je ne m’en aperçoive pas.':
    'At nine, yes. At eight I thought I could, but my feet touched the bottom. My sister moved the rope with every tide so I wouldn’t notice.',
  'Il a fallu appeler sa sœur pour savoir de quelle couleur était la corde. Au bout d’une demi-heure, on a retourné la cassette.':
    'We had to ring his sister to find out what colour the rope was. Half an hour in, we turned the tape over.',
  'Ma sœur m’a réveillé à l’aube pour me dire que la petite avait fait trois brasses. Le temps que j’enfile mes bottes, tout le quai était au courant.':
    'My sister woke me at dawn to say the wee one had managed three strokes. By the time I had my boots on, the whole pier knew.',
  'Tu veux écouter ? Attends, je rembobine. Pendant la première minute, tu vas surtout m’entendre respirer. Je croyais qu’il fallait attendre le déclic.':
    'Want a listen? Hang on, I’ll wind it back. That first minute’s mostly me breathing. I thought you had to wait for the click.',
  '~La petite a quatre ans. Au téléphone, elle me tend des choses.':
    'She’s four. She holds things out to me over the phone.',
  'Tu sais ce que la petite réclame quand on lui passe la cassette ? Le tout début, quand tu tires ta chaise et que tu me demandes si ça tourne.':
    'Know which bit she asks for when they play her the tape? The very start, where you pull up your chair and ask me if it’s on.',
  '~Ton billet, je te l’ai fait au tarif des gens d’ici. Si on te demande depuis quand tu habites l’île, dis octobre.':
    'I’ve given you the island rate on your ticket. If anyone asks how long you’ve lived here, say since October.',
  '~Sur le bateau, mets-toi à gauche. Je serai de ce côté-là.':
    'Keep to the left on the boat. That’s the side I’ll be on.',
  'Elle m’a répondu sur la face B. Tu veux entendre le bout où elle dit mon nom ?':
    'She sent me an answer on side B. Want to hear the bit where she says my name?',
  'La petite m’a demandé quel bruit ça faisait, {mile}. J’ai passé la matinée sous les sapins avec le magnétophone.':
    'The wee one asked me what {mile} sounded like. I spent the morning under the firs with the tape recorder.',
  'Una m’a téléphoné de Leeds. Elle voulait réentendre la clochette de la boutique. Alors je suis passé {allume} avec le magnétophone.':
    'Una rang from Leeds. She wanted to hear the shop bell again. So I went round to {allume} with the tape recorder.',

  // Calum
  'Le facteur appelle ça "{barrieres}". Roy passe sous la quatrième. Les autres, il les saute.':
    'The postman calls it ‘{barrieres}’. Roy goes under the fourth one. He jumps the rest.',
  'Je te rends "Le Shérif de Dry Creek". Moi, je ne lis pas, c’était pour le chien. Il l’a fini cette nuit, à deux heures et quart.':
    'Here’s The Sheriff of Dry Creek back. I don’t read myself. It was for the dog. He finished it at quarter past two this morning.',
  'Tout ce troupeau à mener au Kansas ? Ici, on s’y mettait à deux pour rentrer les moutons. Pose le livre là.':
    'All that herd to drive to Kansas? Took two of us here to bring in the sheep. Put the book there.',
  '~Le cheval rentre, à la fin ? Ishbel regardait toujours avant de me laisser un western. C’est le chien qui s’inquiète.':
    'Does the horse get home in the end? Ishbel always checked before she left me a western. It’s the dog that worries.',
  '~On taillait les rosiers à deux, en mars. Je tenais les branches et elle coupait. Son sécateur doit encore être dans la poche de son tablier. Tu veux bien me laisser le livre ?':
    'She used to prune in March. The secateurs should still be in her apron pocket. Leave the book.',
  'En marge du Shérif': 'In the margin of The Sheriff',
  '"Mardi, ouest, pluie. Jeudi, ouest, pluie. Vendredi, sec, un monsieur avec un mètre. Samedi, ouest, pluie." Rien pendant tout le duel.':
    '‘Tuesday, westerly, rain. Thursday, westerly, rain. Friday, dry, a man with a tape measure. Saturday, westerly, rain.’ Nothing all through the duel.',
  'Tu vois la maison en ruine au carrefour ? Le facteur l’appelle "{sorti}". Quand j’ai enlevé les dernières ardoises, Ishbel a voulu qu’on laisse la boîte aux lettres.':
    'See the ruined house at the crossroads? The postman calls it ‘{sorti}’. When I took the last of the slates off, Ishbel wanted the letterbox left where it was.',
  'Un jour, Ishbel a pris un Hollandais en stop à {arret}. Ça faisait quatre heures qu’il attendait le bus. Depuis, il lui écrit tous les ans à Noël.':
    'Ishbel once picked up a Dutchman at {arret}. He’d been waiting four hours for the bus. He still writes to her every Christmas.',
  '~Tu diras à Iain que les galions espagnols, c’était du chêne. Mes poutres, c’est du pin.':
    'Tell Iain the Spanish built their galleons out of oak. My beams are pine.',
  'On me propose beaucoup moins pour les agneaux cette année. Le chien dort mal, ces jours-ci. Je l’entends chaque fois que je me lève.':
    'They’re offering me a lot less for the lambs this year. The dog’s not sleeping well lately. I hear him every time I get up.',
  '~Donne-moi le livre, il va gondoler avec cette pluie. Il tient sous ma veste.':
    'Here, the pages’ll buckle in this rain. I can fit the book under my jacket.',
  'C’est le chien qui a voulu rentrer. Moi, la pluie ne me gêne pas. Il te le dirait lui-même, mais il dort.':
    'The dog wanted in. Rain doesn’t bother me. He’d tell you himself, but he’s asleep.',
  'Il fait à peine nuit. Chez Effie, la lampe est allumée depuis trois heures de l’après-midi.':
    'It’s barely dark. Effie’s had the light on since three this afternoon.',
  '~Dis-moi, combien Iain t’a fait payer pour venir voir mes poutres ?': 'How much did Iain charge you to see my beams?',
  '~Tu sais à quelle page Iain en est dans son manuel de diesel ? C’est que je prends le bateau jeudi, moi.':
    'What page is Iain up to in his diesel manual? I’m on the boat on Thursday.',
  'J’ai fait plusieurs voyages pour livrer sa tourbe à Effie. Je lui ai demandé si ça suffirait. Elle m’a dit que ça irait pour la semaine.':
    'It took me several trips to bring Effie her peat. I asked her if that would do. She said it’d see her through the week.',
  'Tu as laissé le livre sur la baleine à Effie ? Il y en a une qui s’est échouée ici. Toute l’île est descendue sur la plage et personne n’a pensé à prendre une corde.':
    'Did you leave Effie the whale book? We had one wash up here. The whole island came down to the beach and nobody thought to bring a rope.',
  '~J’ai refait les comptes du commis dans la marge. Il manque une bête à Abilene. Tu te souviens de la génisse rousse, sur l’autre rive ?':
    'I went over the clerk’s sums in the margin. They’re one short at Abilene. Remember the red heifer on the far bank?',
  '~Le cheval est rentré. C’est lui qui pousse la porte de la cuisine. J’ai corné la page pour le prochain qui voudra savoir.':
    'The horse gets home. He’s the one that nudges the kitchen door open. I turned the corner down for the next person who wants to know.',
  'J’ai retrouvé le sécateur dans la poche du tablier, avec un bonbon à la menthe collé au fond. J’ai lavé le tablier.':
    'The secateurs were there. A mint too, stuck to the bottom of the pocket. I washed the apron.',
  'Tu crois qu’ils me laisseraient entrer à l’hôpital avec le chien ?': 'Do they let dogs into the hospital?',
  '~Si je prends le premier bateau demain, je pourrai passer un moment avec Ishbel. Mais Roy va rester tout seul jusqu’au soir. Tu as quelque chose de prévu, toi, demain ?':
    'If I get the first boat tomorrow, I can spend a while with Ishbel. But Roy will be on his own till evening. Have you anything on tomorrow yourself?',
  'Je le prends en voiture.': 'I’ll take him for a drive.',
  '~Étale mon vieux manteau sur le siège, il montera plus volontiers. Enfin, tu auras quand même le temps de te faire un thé avant qu’il se décide.':
    'Put my old coat on the seat. You can make a pot of tea while he makes up his mind.',
  'Calum est revenu en courant avec une serviette pour les pattes de Roy. Il avait glissé deux biscuits dans les plis.':
    'Calum came running back with a towel for Roy’s paws. He’d tucked two biscuits in the folds.',
  '~Depuis janvier, Roy reconnaît ton fourgon au bruit de la seconde qui accroche. Même si tu ne fais que passer, il va me chercher mon vieux manteau.':
    'Since January, every time he hears second gear stick, he fetches me my old coat. Even if you’re just passing.',
  'On ira à la plage.': 'We’ll go to the beach.',
  '~Si Roy t’apporte un galet, lance-lui celui-là. Tu peux en aligner dix pareils, il saura si tu en as pris un autre.':
    'If Roy brings you a pebble, throw him that very one. Line up ten just like it and he’ll know if you’ve picked up another.',
  'Sur le plan de la plage que Calum m’a dessiné, une croix indique où Roy aime qu’on s’assoie.':
    'Calum drew me a map of the beach. A cross marks the spot where Roy likes us to sit.',
  '~Tu reconnais le galet sur le muret, celui avec un trait noir tout autour ? Roy est allé le chercher à la plage dimanche.':
    'Roy brought me a stone from the beach on Sunday. Put it on the wall. Do you recognise it?',
  'L’infirmière m’a dit que je pouvais passer voir Ishbel après deux heures. Avec le bateau, ça me laisse un moment à tuer en ville.':
    'The nurse told me I could see Ishbel after two. The boat leaves me some time to kill in town.',
  '~Chaque fois que je mets la bouilloire sur le feu, je me dis qu’il faut que je te demande. Tu prends du lait dans ton thé ?':
    'Every time I put the kettle on I think I must ask you. Do you take milk in your tea?',
  'Je lisais un chapitre à Ishbel quand la dame du lit d’à côté a écarté le rideau pour nous écouter. Le jeudi suivant, on a fini le livre à trois.':
    'I read Ishbel a chapter. The woman in the next bed drew the curtain back. I went again the following Thursday. The three of us finished the book.',
  '~Je t’ai noté mon numéro de téléphone. Tu peux m’appeler même après sept heures, tu sais. Le chien se couche tard.':
    'I’ve written my number down for you. You can ring after seven. The dog’s up late.',
  '~Si tu m’appelles du continent, rajoute un zéro devant le numéro. Fais voir un peu… Ah non, je te l’ai déjà mis.':
    'You’ll need a zero in front if you’re ringing from the mainland. Wait. No, I’ve put it in.',
  'Je crois que je vais rester là encore un peu.': 'I’ll stay here a bit.',
  'J’ai dit au facteur que je prendrais le courrier de "{sorti}" en attendant qu’Ishbel se remette. Ça fait trente ans que cette maison n’a plus de toit.':
    'I told the postman I’d take the post for ‘{sorti}’ till Ishbel’s back on her feet. That house hasn’t had a roof in thirty years.',
  'Le Hollandais qu’Ishbel avait pris en stop à {arret} lui a envoyé des tulipes à l’hôpital. Il y a joint les bulbes, pour qu’elle puisse les replanter.':
    'Ishbel once gave a Dutchman a lift from {arret}. He’s sent tulips to the hospital. Bulbs and all.',

  // Effie
  'Deux sucres, Ishbel ? Oh. Reste là, je vais te chercher une autre tasse. Celle-ci, c’est la sienne.':
    'Two sugars, Ishbel? Oh. Stay there, I’ll get you another cup. This one’s hers.',
  'Reprends "Le Trois-mâts Marjory". Je l’avais déjà lu quand je l’ai pris. Fais voir les autres.':
    'Take The Three-Masted Marjory back. I’d read it before I borrowed it. Let’s see the others.',
  'Celle de Stornoway, je ne sais pas. Celle qui s’est échouée ici sentait si fort qu’on a dû laver les rideaux. Ferme bien le sucrier.':
    'Can’t say about the one at Stornoway. The one that washed up here smelt so bad we had to wash the curtains. Put the lid back on the sugar bowl.',
  'Ils mettent une machine à la place du gardien en avril. Qui me descendra mon journal ?':
    'They’re putting a machine in the keeper’s place in April. Who’ll bring my paper down?',
  '~Une histoire d’amour ? Reprends ça. Attends. C’est écrit gros comment ? Lâche un peu, que je voie.':
    'A love story? Take it back. Wait. How big’s the print? Let go a minute, let me see.',
  'Une allumette brûlée marque la page 140, au début du chapitre "Le canot à la mer". À partir de là, les pages sont encore attachées.':
    'A spent match marks page 140, the start of the chapter ‘Lower the boat’. From there on the pages are still uncut.',
  '~Le soir, ma mère attendait que {voisin} réponde avant de souffler la lampe. Certains matins, la lampe brûlait encore au petit déjeuner. Tu as assez de sucre ?':
    'My mother used to wait for {voisin} to answer before she blew the lamp out. Some days it was still lit at breakfast. Have you enough sugar?',
  'Roule doucement devant {compagnie}. Mon mari y est depuis novembre. Il a le sommeil léger.':
    'Go slowly past {compagnie}. My husband’s been there since November. He’s a light sleeper.',
  'Ne lave pas la tasse d’Ishbel. Elle dit qu’on sent le savon. Passe-la sous l’eau, ça suffit.':
    'Don’t wash Ishbel’s cup. She says she can taste the soap. Run it under the tap, that’ll do.',
  'Pousse-toi un peu, tu me caches le rocher. Il n’y a rien à voir. Pousse-toi quand même.':
    'Move over a bit. You’re blocking my view of the rock. There’s nothing to see. Move over anyway.',
  'Enlève ton manteau. Sur le crochet du milieu. Les deux autres, je les garde libres.':
    'Take your coat off. Middle hook. I keep the other two free.',
  '~Allume tes phares, Ishbel. Et demain, rapporte-moi le Marjory. Tu me le gardes, hein ?':
    'Put your headlights on, Ishbel. And bring me the Marjory back tomorrow. You’ll keep it for me, won’t you?',
  'La Dame à la lanterne ! Je ne sais pas ce qu’Iain t’a raconté, mais Seònaid n’a jamais mis les pieds sur ce rocher. Reprends du sucre.':
    'The Lady with the Lantern! I don’t know what Iain’s been telling you, but Seònaid never set foot on that rock. Have some more sugar.',
  '~Calum a mis une cravate pour me livrer la tourbe. Je n’ai rien dit. Passe-moi le sucre.':
    'Calum put on a tie to bring me my peats. I didn’t say a word. Pass the sugar.',
  '~Dis à Calum qu’on taillait les rosiers en mars. Vers la fin mars. Ne lui dis pas que c’est moi qui te l’ai dit.':
    'Tell Calum the roses were pruned in March. Towards the end of March. Don’t tell him I told you.',
  '~J’ai prêté ton livre aux petits de l’école. Ils ont pris une ficelle pour tracer la baleine en grandeur nature dans la cour. La queue ne rentrait pas.':
    'I lent your book to the children at the school. They used a piece of string to mark out a life-size whale in the playground. There wasn’t room for the tail.',
  'Pour la photo de la relève, tu diras à Iain que j’ai un fer à repasser. On ne voit presque plus le pli.':
    'About that photo of the relief crew, tell Iain I’ve got an iron. You can hardly see the crease now.',
  'Si on te demande pour le roman d’amour, dis que je n’ai pas aimé. Et regarde s’il y a une suite.':
    'If anyone asks about the love story, say I didn’t like it. And see if there’s a sequel.',
  '~J’ai ressorti le Marjory. Mon mari me le lisait tous les ans pour mon anniversaire. Il faisait les voix, même celle de la mouette.':
    'I’ve got the Marjory out again. My husband used to read it to me every year on my birthday. He did all the voices, even the seagull.',
  'Assieds-toi de ce côté, que je t’entende. L’allumette, c’est là qu’on s’était arrêtés. Tu veux commencer où ?':
    'Sit this side so I can hear you. The match is where we got to. Where do you want to start?',
  'Au premier chapitre': 'At the first chapter',
  '"Le port de Bristol, par un matin de mai…" Doucement, tu vas trop vite. On a tout l’après-midi.':
    '‘Bristol harbour, one morning in May…’ Steady, you’re going too fast. We’ve got all afternoon.',
  'J’avais à peine entamé la première phrase qu’Effie la finissait. On a lu comme ça, à deux, jusqu’au départ du navire.':
    'I’d barely begun the first sentence when Effie finished it for me. We read like that, the two of us, until the ship set sail.',
  '~On en est à la page 139. J’ai remis l’allumette à la suivante. Laisse-la là pour aujourd’hui.':
    'We’re on page 139. I put the match back on the next page. Leave it there for today.',
  'À la page 140': 'On page 140',
  'Attends, les pages sont encore attachées. Passe-moi le couteau à beurre. Tiens le livre bien à plat.':
    'Wait, the pages are still joined together. Pass me the butter knife. Hold the book flat.',
  'Effie a coupé les pages une à une. À chaque fois, j’attendais qu’elle repose le couteau avant de reprendre ma phrase.':
    'Effie cut the pages one by one. Each time I waited for her to put down the knife before I went on with the sentence.',
  '~J’ai essayé de finir le Marjory sans toi. Le capitaine a pris ta voix. Il a gardé ton accent aussi.':
    'I tried to finish the Marjory without you. The captain’s got your voice now. He’s kept your accent too.',
  '~Encore une page et je te laisse partir.': 'One more page. Then I’ll let you go.',
  'Ton thé est à gauche. Tu allais prendre le mien.': 'Your tea’s on the left. You were about to take mine.',
  'J’ai emballé ta tasse dans du papier journal. Ne la mets pas au fond de la valise.':
    'I’ve wrapped your cup in newspaper. Don’t put it at the bottom of your case.',
  '~Celle d’Ishbel ? Elle est là, en haut. La tienne, c’est celle qui a le petit éclat. Du côté où tu ne bois pas.':
    'Ishbel’s? It’s up there. Yours is the one with the little chip. On the side you don’t drink from.',
  'Tu me feras savoir si elle arrive entière.': 'Let me know if it gets there in one piece.',
  '~Laisse la porte ouverte, que je te voie partir.': 'Leave the door like that. I’ll watch you go.',
  'Si le bateau passe assez près, tu verras {voisin} de l’autre côté. Moi, je ne l’ai vu que d’ici.':
    'If the boat goes close enough you’ll see {voisin} from the other side. I’ve only ever seen him from here.',
  '~Quand tu passeras devant {compagnie}, donne un petit coup de klaxon pour mon mari. Il aimait bien qu’on lui dise au revoir.':
    'When you go past {compagnie}, give the horn a little toot for my husband. He liked people to say goodbye.',

  // Along the road, Ishbel’s notes and the beach
  'Lire la carte postale': 'Read the postcard',
  'À Monsieur le Voisin, Sgeir Dhubh': 'To Mr Neighbour, Sgeir Dhubh',
  '"Est-ce que vous lisez encore le soir ? Je peux vous prêter ma lampe de poche. Elle marche sous l’eau. Catriona." Le facteur a écrit "Inconnu à cette adresse", puis il a rayé la phrase.':
    '‘Do you still read at night? You can borrow my torch. It works under water. Catriona.’ The postman wrote ‘Not known at this address’, then crossed it out.',
  'Consulter les relevés': 'Check the readings',
  'Cahier de la station': 'Weather station log',
  'Quelqu’un a ajouté une colonne au crayon vert, avec un V en haut. En face du 14 octobre, quatre petits traits et "Papa aussi l’a vu".':
    'Someone’s added a column in green pencil with a V at the top. Beside 14 October there are four little strokes and ‘Dad saw it too’.',
  'Lire le registre du phare': 'Read the lighthouse log',
  'Registre du gardien': 'Keeper’s log',
  '"14 octobre. Optique nettoyée. Voisin levé à 23 h 10, couché à 23 h 14." La dernière ligne tracée à la règle est datée du 31 mars. La moitié du cahier est encore vierge.':
    '‘14 October. Lens cleaned. Neighbour up at 23.10, down at 23.14.’ The last ruled line is dated 31 March. Half the book is still blank.',
  'J’ai fait tout le tour de Stornoway pour trouver un crayon vert qui écrive sous la pluie. Catriona en voulait un pour {bouilloire}.':
    'I went all round Stornoway looking for a green pencil that would write in the rain. Catriona wanted one for {bouilloire}.',
  'Pour moi, {vaches}, c’est le mercredi. Le deuxième gobelet du thermos est vissé sous le premier.':
    'For me, {vaches} falls on a Wednesday. The second cup on the flask screws on under the first.',
  'À {lampe}, frappe deux coups. Une fois, j’en ai frappé trois, comme Calum, et Effie m’a demandé combien je voulais pour la tourbe.':
    'At {lampe}, knock twice. Once I knocked three times, like Calum, and Effie asked me how much I wanted for the peat.',
  'Ils m’ont demandé d’où je téléphonais. Sur mon contrat, à la rubrique "Lieu de travail", ils ont tapé "{bureau}".':
    'They asked me where I was phoning from. On my contract, under “Place of work”, they typed “{bureau}”.',
  'À l’heure du thé': 'Teatime',
  'J’ai rempli les deux gobelets. J’ai bu dans l’un, puis dans l’autre.':
    'I filled both cups. I drank from one, then the other.',
  'Janvier, à la plage': 'January, on the beach',
  'Il restait du sable au fond du deuxième gobelet. Je l’ai rincé avec un peu de thé, comme le fait Effie.':
    'There was still sand in the bottom of the second cup. I rinsed it out with a drop of tea, the way Effie does.',
  'Avant la traversée': 'Before the crossing',
  'Il faudra que je dise à Ishbel que le thermos fuit toujours. À force de serrer le bouchon, j’ai usé le pas de vis.':
    'I’ll have to tell Ishbel the flask still leaks. I’ve screwed the top on so many times I’ve worn the thread out.',

  // The back of the van and the last round
  'La lampe d’Effie': 'Effie’s lamp',
  'La disquette d’Hector': 'Hector’s floppy disk',
  'Les œufs de Rhona': 'Rhona’s eggs',
  'La fin du rouleau de Murdo': 'The end of Murdo’s roll',
  'La première épreuve d’Agnes': 'Agnes’s first proof',
  'L’affiche d’Iain': 'Iain’s poster',
  'La ficelle de Calum': 'Calum’s twine',
  'Les biscuits d’Hector': 'Hector’s biscuits',
  'La mer, par Effie': 'The sea, by Effie',
  'Ma tasse': 'My cup',
  'Une poutre de Calum': 'One of Calum’s beams',
  'La photo d’Iain': 'Iain’s photograph',
  'Les jumelles d’Iain': 'Iain’s binoculars',
  'La couverture d’Una': 'Una’s blanket',
  'Les linaigrettes de Catriona': 'Catriona’s bog cotton',
  'L’écharpe d’Ishbel': 'Ishbel’s scarf',
  'La tasse d’Ishbel': 'Ishbel’s cup',
  'Le lit': 'The bed',
  'L’ampoule': 'The light bulb',
  'La bouilloire': 'The kettle',
  'Les fiches d’Ishbel': 'Ishbel’s cards',
  'Le carnet': 'The notebook',
  'Les livres descendus': 'Books off the shelves',
  'Le médecin m’a demandé si je me sentais capable de reprendre le volant. J’ai dit que oui. Il a posé son stylo. Una me laisse la boutique, avec les étagères. Les clés sont dans la boîte, si tu les veux.':
    'The doctor asked if I felt able to drive again. I said yes. He put his pen down. Una’s leaving me the shop, shelves and all. The keys are in the box if you want them.',
  'Garder les clés': 'Keep the keys',
  'Prendre le ferry': 'Take the ferry',
  'Le ferry part de la jetée': 'The ferry leaves from the pier',
  'Un mercredi, sans liste': 'A Wednesday, no list',
  'Le billet de retour marque la page 140.': 'The return ticket marks page 140.',
  'Pour la suite': 'For whoever’s next',
  'au volant': 'behind the wheel',
  'La fourgonnette': 'The van',
  'La seconde accroche.': 'Second gear sticks.',
  'Frappe deux coups chez Effie.': 'Knock twice at Effie’s.',
  'Roy s’assoit devant.': 'Roy sits in the front.',

  // Una
  'Attention à la marche. Tout est à vendre ici, sauf la marche.':
    'Mind the step. Everything here’s for sale except the step.',
  'Même les étagères ?': 'Even the shelves?',
  'Oui, du pin massif, vis comprises. Pour les livres, on va chez Ishbel. Les étagères, on ne les rapporte pas.':
    'Yes, solid pine, screws included. For books, people go to Ishbel. Shelves don’t come back.',
  'Tu pars quand ?': 'When are you leaving?',
  '~Quand j’aurai vendu la dernière planche. J’ai commencé par démonter le rayon Voyages.':
    'When I’ve sold the last plank. I started by taking the travel section down.',
  'Tu connais bien Ishbel ?': 'Do you know Ishbel well?',
  'Je vends des livres en face d’une dame qui les prête. On se fait concurrence le mercredi, à l’heure du thé.':
    'I sell books across the road from a woman who lends them. We’re rivals on Wednesdays at teatime.',
  'Le poêle reste. Il était là avant moi, il a ses habitudes.':
    'The stove’s staying. It was here before I was. It’s set in its ways.',
  'Pour le chat, il faudrait voir avec lui. Il n’est pas à moi.':
    'You’d have to ask the cat about that. He’s not mine.',
  'Tu peux prendre un livre. Prends-en un gros, j’ai une étagère à libérer pour jeudi.':
    'Help yourself to a book. Take a big one. I need a shelf cleared by Thursday.',
  'Assieds-toi sur Dickens, il est solide. La chaise est partie lundi.':
    'Sit on Dickens. He’s sturdy. The chair went on Monday.',
  'Qui achète les étagères ?': 'Who’s buying the shelves?',
  'Pour l’instant, il n’y a que Calum. Il m’en a commandé une et le lendemain, il est revenu avec les mesures du chien.':
    'Just Calum so far. He ordered one and came back the next day with the dog’s measurements.',
  'Merci pour la couverture.': 'Thanks for the blanket.',
  'Elle bouchait le courant d’air de la vitrine. Je l’ai remplacée par un atlas. Ça siffle encore un peu, du côté du Pérou.':
    'It kept the draught out of the shop window. I’ve put an atlas there instead. There’s still a bit of a whistle round Peru.',
  'Et le chat ?': 'What about the cat?',
  'Il s’est installé dans le carton des dictionnaires. Sur la liste du déménageur, je l’ai classé dans "Divers".':
    'He’s climbed into the box of dictionaries. I’ve put him down under ‘Miscellaneous’ on the list for the removal men.',
  '~J’ai rendu "Un seul couvert" à Ishbel. Elle a posé des romans par-dessus, sans rien dire.':
    'I gave ‘A Place for One’ back to Ishbel. She put some novels on top of it without a word.',
  'Le camion prend le premier bateau de février. Le chauffeur m’a demandé si c’était fragile. J’ai dit que c’était lourd.':
    'The removal van’s on the first boat in February. The driver asked if it was fragile. I said it was heavy.',
  '~Tu entends la clochette ? Ça fait vingt ans que je lève la tête quand elle sonne. À Leeds, il y a un interphone.':
    'Can you hear that bell? Twenty years I’ve been looking up. In Leeds there’s an intercom.',

  // Catriona
  'Attends. Je note un bateau.': 'Wait. I’m logging a boat.',
  'Tu notes quoi ?': 'What do you write down?',
  '~Tout ce qui s’allume. Hier soir, {voisin} est resté allumé quatre minutes. Le gardien a trouvé pareil que moi. Et il n’a pas regardé ma feuille.':
    'Anything that lights up. Last night {voisin} stayed on for four minutes. The keeper got the same answer as me. And he didn’t look at my sheet.',
  'C’est qui, le Voisin ?': 'Who’s the Neighbour?',
  'On ne sait pas. Papa dit que c’est un reflet. J’ai quand même noté qu’il l’avait vu.':
    'We don’t know. Dad says it’s a reflection. I’ve put him down as having seen it anyway.',
  'Il t’a répondu ?': 'Has he written back?',
  'Pas encore. Le facteur dit que l’adresse n’existe pas. Alors pourquoi il a tamponné le timbre ?':
    'Not yet. The postman says there’s no such address. So why did he put a postmark on the stamp?',
  'Le banc est à tout le monde. De là à là, c’est le bureau.':
    'The bench is for everyone. From here to here is the office.',
  'Vert sur blanc, c’est un chalutier. Rouge sur blanc, un bateau qui pêche. Blanc tout seul, c’est Effie.':
    'Green over white is a trawler. Red over white, a boat that’s fishing. White on its own is Effie.',
  '~J’ai congé pour les pommes de terre. On n’a pas de pommes de terre.':
    'I’m on my tattie holidays. We haven’t got any tatties.',
  'L’école finit à trois heures. Je suis en avance.': 'School finishes at three. I’m early.',
  'Et le Voisin ?': 'What about the Neighbour?',
  'Il ne s’allume plus depuis quelques jours. Il est peut-être en vacances, lui aussi.': 'He hasn’t come on for a few days. Maybe he’s on holiday too.',
  'Merci pour les linaigrettes.': 'Thanks for the bog cotton.',
  '~Elles tiennent tout l’hiver si on ne les arrose pas. Mon frère a arrosé les siennes.':
    'It lasts all winter if you don’t water it. My brother watered his.',
  'Tu as combien de livres ?': 'How many books have you got?',
  'J’en ai plus que sur la fiche d’Ishbel. Celui sur le morse ne compte pas, je l’ai fini.':
    'More than it says on Ishbel’s card. But the one on Morse doesn’t count. I’ve finished it.',
  'Trois points, c’est S. Après, j’ai un trou, mais en général on a déjà compris.':
    'Three dots is S. I go blank after that, but by then you’ve usually got the idea.',
  'Mon frère veut être phare. Je lui ai dit qu’il fallait d’abord être gardien.':
    'My brother wants to be a lighthouse. I told him you have to be a keeper first.',
  'Quand il pleut et que je ne vois rien, j’écris "rien". Ça fait une ligne quand même.':
    'When it rains I can’t see anything. I write ‘nothing’. That still takes up a line.',
  'Le phare est automatique depuis hier. J’ai regardé toute la nuit. Il ne fait jamais de pause.':
    'The lighthouse has been automatic since yesterday. I watched it all night. It never has a break.',
  'Et le registre ?': 'What about the log?',
  '~Le gardien me l’a donné. Il restait la moitié des pages. C’est moi qui trace les lignes, maintenant.':
    'The keeper gave it to me. Half the pages were left. I rule the lines now.',
  '~Il est resté allumé quatre minutes. J’ai répondu avec la lampe. Il a attendu que j’aie fini pour s’éteindre.':
    'He stayed on for four minutes. I answered with the torch. He waited till I’d finished before he went out.',
  'Je prends le ferry.': 'I’m taking the ferry.',
  'Je sais. Ton nom est déjà dans la colonne des départs. Au crayon, pour pouvoir gommer.':
    'I know. I’ve put you in the departures column. In pencil, so I can rub you out.',
  'Je trace les lignes à la règle en attendant les bateaux. Des fois, j’ai une page d’avance.':
    'I rule the lines while I’m waiting for the boats. Sometimes I get a whole page ahead.',
  'Mon frère veut bien allumer une lampe à sa fenêtre quand tu partiras. Je lui ai dit qu’on verrait.':
    'My brother says he’ll put a light in his window when you go. I told him we’d see.',

  // Indoors
  'Entrer dans la salle d’attente': 'Go into the waiting room',
  'L’horaire d’hiver dit "lundi, mercredi, vendredi, selon". J’ai eu beau retourner la feuille, je ne sais toujours pas selon quoi.':
    'The winter timetable says ‘Monday, Wednesday, Friday, depending’. I even looked on the back. It doesn’t say what it depends on.',
  'Aux objets perdus, il y a des parapluies pour gauchers, une béquille et un dentier étiqueté "pas à Calum".':
    'In lost property there are some left-handed umbrellas, a crutch and a set of false teeth labelled ‘not Calum’s’.',
  'Quelqu’un a repris la béquille et laissé un mot à la place. "Merci, je marche."':
    'Someone’s collected the crutch and left a note in its place. ‘Thank you, I can walk.’',
  'La caisse des objets perdus est propre. Il ne reste au fond que l’étiquette "pas à Calum".':
    'Someone’s cleaned out the lost property box. All that’s left at the bottom is the label saying ‘not Calum’s’.',
  'Le chauffage marche avec des pièces. Iain a laissé un tournevis attaché à une ficelle.':
    'The heater takes coins. Iain’s left a screwdriver on a piece of string.',
  'La photo du naufrage est accrochée à l’envers. Au dos, quelqu’un a écrit au crayon "pas celui-là".':
    'The photograph of the shipwreck is hanging upside down. Someone’s pencilled ‘wrong one’ on the back.',
  'Entrer dans la librairie': 'Go into the bookshop',
  'Il reste l’étiquette "Voyages". Le bois est plus clair là où étaient les livres.':
    'The ‘Travel’ label is still there. The wood’s paler where the books used to be.',
  'Le carnet de reçus est ouvert. "Une planche, quatre vis, un Stevenson offert."':
    'The receipt book lies open. ‘One plank, four screws, one Stevenson thrown in.’',
  'La liste du déménageur est pleine de cartons de livres. Un seul carton est marqué "Moi".':
    'The removal man’s list is full of boxes of books. Only one box is marked ‘Me’.',
  'Un mot d’Una sur le comptoir. "Ishbel, le poêle tire mieux si on lui parle. Attention à la marche."':
    'A note from Una on the counter. ‘Ishbel, the stove draws better if you talk to it. Mind the step.’',
  'Sur le plan de Leeds punaisé près du poêle, deux rues sont entourées. La plus petite est tout près de la gare.':
    'Two streets are circled on the map of Leeds pinned up by the stove. The smaller one’s right by the station.',
  'Le plan de Leeds n’est plus au mur. Il reste les punaises et un rectangle propre.':
    'The map of Leeds is gone from the wall. Only the drawing pins and a clean rectangle are left.',
  'Le chat dort sur le fauteuil des clients. Les clients ont droit au tabouret.':
    'The cat sleeps in the customers’ armchair. The customers get the stool.',
  'La bouilloire chauffe sur le poêle. Quelqu’un a glissé un marque-page entre deux bûches.':
    'The kettle’s heating on the stove. Someone’s slipped a bookmark between two logs.',
  'J’ai posé la main sur le poêle. Il est encore tiède.': 'I put my hand on the stove. It’s still warm.',
  'Entrer chez Effie': 'Go into Effie’s',
  'Effie laisse la lampe au bord de la fenêtre. Au milieu, elle lui cacherait le rocher.':
    'Effie keeps the lamp at the edge of the window. In the middle, it would hide the rock from her.',
  'Seul le crochet du milieu est usé. Les deux autres sont neufs depuis très longtemps.':
    'Only the middle hook is worn. The other two have been brand new for years.',
  'Trois sucriers sont pleins. Sur le quatrième, Effie a collé une étiquette "visites".':
    'Three sugar bowls are full. Effie’s put a label on the fourth one. ‘Visitors.’',
  'Le sucrier des visites est à moitié vide.': 'The visitors’ sugar bowl is half empty.',
  'Toutes les tasses du vaisselier sont retournées, sauf une.': 'All the cups on the dresser are upside down, except one.',
  'Entrer chez Calum': 'Go into Calum’s',
  'Roy est dehors, donc Calum aussi.': 'Roy’s out, so Calum is too.',
  'Une assiette, deux tasses.': 'One plate, two cups.',
  'Une assiette, deux tasses. Dans la deuxième, du thé froid et un poil de chien.':
    'One plate, two cups. In the second cup, cold tea and a dog hair.',
  'Une assiette, trois tasses.': 'One plate, three cups.',
  'Le tablier à fleurs pend à un clou. Quelque chose de lourd tire sur la poche.':
    'The flowered apron hangs from a nail. Something heavy’s pulling the pocket down.',
  'Le tablier à fleurs est toujours au clou. La cravate est pendue à côté.':
    'The flowered apron’s still on the nail. The tie’s hanging beside it.',
  'Le panier de Roy a l’air neuf. C’est le vieux manteau d’à côté qui est couvert de poils.':
    'Roy’s basket looks brand new. It’s the old coat beside it that’s covered in dog hair.',
  'Les aiguilles sont encore dans les mailles du chandail. Pas un grain de poussière sur la pelote.':
    'The needles are still in the stitches of the jumper. Not a speck of dust on the ball of wool.',
  'Une étagère entière de westerns. Ils sont rangés par cheval.': 'A whole shelf of westerns. Filed by horse.',

  // Outdoors
  'Quelqu’un a raccommodé le filet en bleu jusqu’au milieu. La navette est restée là.':
    'Someone mended the net in blue as far as the middle. The netting needle’s still there.',
  'Toute une pile de caisses. Sur chacune, je lis "Propriété du port de Peterhead. Ne pas emporter."':
    'A stack of crates, each one stencilled ‘Property of Peterhead Harbour. Do not remove.’',
  'Une amarre, un nœud de chaise à chaque bout. Le bateau est parti avec une autre.':
    'A mooring line with a bowline at each end. The boat left with another one.',
  'À la poupe, SEÒNAID II. Sous la peinture, on lit encore l’ancien nom. C’était déjà Seònaid.':
    'On the stern, SEÒNAID II. You can still read the old name under the paint. It was Seònaid then too.',
  '"Si tu trouves ça, écris-moi pour me dire où. Catriona, Lossay." La bouteille a fait son chemin jusqu’ici.':
    '‘If you find this, write and tell me where. Catriona, Lossay.’ The bottle made its way here.',
  'Cette ampoule a traversé l’Atlantique sans se casser. Moi, j’en casse en les dévissant.':
    'This bulb crossed the Atlantic without breaking. I break them when I unscrew them.',
  'Dans cette botte gauche, j’ai trouvé une moule. Elle a l’air d’habiter là.':
    'I found a mussel in this left boot. It seems to live there.',
  'On tiendrait à deux sur cette vertèbre de baleine. Quelqu’un y a gravé "1958" et la longueur de corde qui manquait.':
    'Two of us could sit on this whale vertebra. Someone’s carved ‘1958’ into it, along with how much rope they were short.',
  'Un bocal de crayons verts sur une caisse retournée. Au mur, le relevé des feux va jusqu’à ce matin.':
    'A jar of green pencils on an upturned crate. The log of the lights on the wall goes up to this morning.',
  'Une moufle d’enfant enfilée sur un piquet. Le pouce indique le vent.':
    'A child’s mitten pulled over a fence post. The thumb shows which way the wind’s blowing.',
  'La maison n’a plus de toit. Dans l’évier en pierre, il reste une soucoupe toute propre.':
    'The house has lost its roof. There’s still a spotless saucer in the stone sink.',
  'Le banc est scellé dans le mur, face à la porte. Pour voir le feu, il faut tourner la tête.':
    'The bench is set into the wall facing the door. You have to turn your head to see the fire.',
  'Sur chaque tombe sans nom, il y a un galet blanc. Dans l’herbe, il y en a un de plus, d’avance.':
    'There’s a white pebble on each of the unmarked graves. There’s one more in the grass, ready.',
  'Un merle a fait son nid sous le capot. Calum a accroché au volant un carton où il a écrit "En réparation".':
    'A blackbird’s built a nest under the bonnet. Calum’s hung a sign on the steering wheel in his own hand. ‘Under repair.’',
  'Des poules se sont installées dans cette vieille Hillman. Elles ont pris les places avant.':
    'Some hens have moved into this old Hillman. They’ve taken the front seats.',
  'L’horaire date de 1989. En bas, au stylo, "il passe quand même".':
    'The timetable’s from 1989. At the bottom, in biro, ‘it still comes’.',
  'Un drapeau en papier de bonbon flotte sur le barrage de galets. En amont, trois bateaux d’écorce attendent l’ouverture.':
    'A sweet wrapper flies over the pebble dam. Three little boats made of bark are waiting upstream for it to open.',
  'Quelqu’un a gravé sous le banc "Pour Morag, qui trouvait la vue surfaite".':
    'Someone’s carved ‘For Morag, who thought the view overrated’ under the seat.',

  // Lost property and closed doors
  'Des lunettes': 'A pair of glasses',
  'Une branche des lunettes tient avec du fil. À l’intérieur de l’étui, je lis "E. MacA."':
    'One arm of the glasses is held on with thread. Inside the case it says ‘E. MacA.’',
  '~Mes lunettes du dimanche ! Elles étaient chez mon mari, alors. De son vivant, il les rangeait déjà n’importe où. Reprends du sucre.':
    'My Sunday glasses! So I’d left them with my husband. He was always putting them in odd places, even when he was alive. Have some more sugar.',
  'Une balle mâchée': 'A chewed ball',
  'Une balle en caoutchouc, mâchée d’un seul côté.': 'A rubber ball, chewed on one side only.',
  '~C’est bien la balle de Roy, mais tant que tu le regarderas, il fera semblant de ne l’avoir jamais vue. Pose-la par terre et tourne un peu la tête.':
    'That’s his. He’ll pretend he’s never seen it before. Put it on the ground and look the other way.',
  'Un sifflet en laiton': 'A brass whistle',
  'Un sifflet en laiton au bout d’une corde bleue. Il marche.':
    'A brass whistle on the end of a blue cord. It works.',
  '~Le sifflet de {attente} ! Depuis août, je siffle les départs avec les doigts. Les touristes applaudissent. Garde ça pour toi.':
    'The whistle from {attente}! I’ve been whistling the boats off with my fingers since August. The tourists clap. Keep that to yourself.',
  'Une lampe de poche': 'A torch',
  'Au fond de l’eau, une lampe de poche brille encore.': 'There’s a torch still shining under the water.',
  'Alors, soit le Voisin n’a pas pris ma lampe, soit il me l’a rendue. Je vais noter les deux au crayon. Elle marche encore ?':
    'So either the Neighbour didn’t take my torch or he gave it back. I’ll put both down in pencil. Does it still work?',
  'Sous la poignée, un mot plié en deux. "La clé est sous la brique. La brique est chez Una."':
    'There’s a folded note under the handle. ‘The key’s under the brick. The brick’s at Una’s.’',
  'J’ai collé l’oreille à la porte. Une pendule marche encore.':
    'I put my ear to the door. There’s a clock still ticking.',
  'Un rideau a bougé. La fenêtre était restée ouverte.': 'A curtain moved. The window had been left open.',
  'Devant la porte, une grande et une petite paire de bottes. Elles sont pleines d’eau de pluie.':
    'A big pair of boots and a small pair by the door. They’re full of rainwater.',
  'Un chien a aboyé une fois, puis s’est tu, comme s’il s’était trompé de maison.':
    'A dog barked once, then fell silent as if it had got the wrong house.',
  'Un dépliant de l’office du tourisme dépasse de la boîte aux lettres. "Lossay, toute l’année."':
    'A tourist board leaflet sticks out of the letterbox. ‘Lossay, all year round.’',
  'Une affichette sur la vitre dit "Fermé pour cause d’hiver".':
    'A notice in the window says ‘Closed on account of winter’.',

  // Prompts and announcements
  'Marcher avec les flèches ou Z Q S D': 'Walk with the arrow keys or W A S D',
  'Le pouce gauche fait marcher': 'Walk with your left thumb',
  'Marcher avec le stick gauche': 'Walk with the left stick',
  'Conduire avec les flèches ou Z Q S D': 'Drive with the arrow keys or W A S D',
  'Le pouce gauche conduit': 'Drive with your left thumb',
  'Conduire avec le stick gauche ou les gâchettes': 'Drive with the left stick or the triggers',
  'Pellicule terminée.': 'No film left.',
  'L’eau vient de passer par-dessus ma botte gauche.': 'The water’s just come in over the top of my left boot.',
  'Sortir': 'Go out',
  'Frapper': 'Knock',
  'Regarder': 'Look',
  'Ramasser': 'Pick up',
  'Le fourgon du facteur approche.': 'The postman’s van is approaching.',
  'Le facteur te salue.': 'The postman waves to you.',
  'Moutons sur la chaussée.': 'Sheep on the road.',
  'Un mouton reste couché près du véhicule.': 'A sheep is still lying beside the van.',

  // Local names
  'l’Attente': 'the Wait',
  'chez Una': 'Una’s',
  'Trop de barrières': 'Too Many Gates',
  'la Bouilloire': 'the Kettle',
  'le Dimanche des vaches': 'Cows’ Sunday',
  'Toujours sorti': 'Always Out',
  'la Dernière Lampe': 'the Last Lamp',
  'le Bureau des moutons': 'the Sheep Office',
  'le Mile noir': 'the Black Mile',
  'l’Arrêt de bus': 'the Bus Stop',
  'la Compagnie tranquille': 'Quiet Company',
  'le Voisin': 'the Neighbour',

  // Finds
  'Rivage': 'Shore',
  'Lande': 'Moor',
  'Gardiens': 'Keepers',
  'Verre de mer': 'Sea glass',
  'Chez nous, l’épicier rachetait les bouteilles vides. C’est comme ça que je me payais le cinéma.':
    'Back home the grocer used to buy back empty bottles. That’s how I paid for the pictures.',
  'Buccin': 'Whelk shell',
  'J’en avais un pareil sur ma table de nuit. Quand je le collais à mon oreille, j’entendais mes parents dans la cuisine.':
    'I had one just like it on my bedside table. When I held it to my ear I could hear my parents in the kitchen.',
  'Flotteur en verre': 'Glass float',
  'J’ai cru que c’était une bouteille. J’ai même cherché le message.':
    'I took it for a bottle. I even looked for the message.',
  'Plume de macareux': 'Puffin feather',
  'Dans le guide de l’école, quelqu’un a ajouté "sauf quatre" à côté de "départ en août".':
    'In the school field guide someone’s written ‘except four’ next to ‘leave in August’.',
  'Bruyère blanche': 'White heather',
  'Un brin de bruyère, ça tient dans une enveloppe. Le règlement de l’hôpital ne parle que des bouquets.':
    'A sprig of heather will fit in an envelope. The hospital rules only mention bouquets.',
  'Flocon de laine': 'Tuft of wool',
  'Dans la boîte à gants, il y a une moufle d’Ishbel. Je reconnais la laine qui a servi à repriser le pouce.':
    'One of Ishbel’s mittens is in the glove box. I recognise the wool the thumb was darned with.',
  'Ammonite': 'Ammonite',
  'Pour les quatre de Kilmoran. Il faudra leur prêter la loupe en même temps.':
    'For the four at Kilmoran. I’ll have to lend them the magnifying glass as well.',
  'Chardon': 'Thistle',
  'Je croyais avoir retiré toutes les épines de mon mouchoir. J’ai trouvé la dernière en me mouchant.':
    'I thought I’d picked all the prickles out of my handkerchief. I found the last one when I blew my nose.',
  'Billet de ferry': 'Ferry ticket',
  'J’avais demandé un aller-retour. La femme du bateau m’a dit qu’on verrait ça au printemps.':
    'I’d asked for a return. The woman on the boat said we’d see about that in the spring.',
  'Clé du local': 'Storeroom key',
  'Au dos de l’étiquette, "double chez Effie". En dessous, "frapper deux fois".':
    'On the back of the tag, ‘Effie’s got the spare’. Underneath, ‘knock twice’.',
  'Compas de poche': 'Pocket compass',
  'J’ai trouvé ce compas au pied d’une tombe sans nom. Au dos, il y a un G, et peut-être un D. L’herbe a poussé tout autour, mais le verre est bien propre.':
    'I found this compass at the foot of an unmarked grave. There’s a G on the back, and possibly a D. The grass has grown up all round it, but the glass is nice and clean.',
  'Tu connais bien Una ?': 'Do you know Una well?',
  'Sa vitrine est la première lampe que je note, le soir. Elle l’allume tous les jours à cinq heures. À part le phare, personne n’est aussi régulier.':
    'Her window’s the first light I write down every evening. She puts it on at five o’clock every day. Apart from the lighthouse, nobody’s that regular.',
  'Catriona note ta vitrine.': 'Catriona writes down your window.',
  '~Je sais. C’est pour elle que j’allume à cinq heures, même le dimanche, quand la boutique est fermée. Ne lui dis rien. Elle me croit très organisée.':
    'I know. She’s the reason I put it on at five, even on Sundays when the shop’s shut. Don’t tell her. She thinks I’m very organised.',
  'Qui allumera ta vitrine ?': 'Who’ll light your window?',
  '~Personne. J’en ai parlé au chat, mais il n’a pas voulu s’engager. J’ai rangé la lampe de la vitrine dans le carton marqué "Moi".':
    'Nobody. I asked the cat, but he wouldn’t commit. I’ve packed the window lamp in the box marked “Me”.',
  'Una t’a écrit ?': 'Has Una written to you?',
  'Oui, de Leeds. Elle a mis sa lampe à la fenêtre et elle l’allume toujours à cinq heures. Je ne peux pas la voir d’ici, alors je la note au crayon.':
    'Yes, from Leeds. She’s put her lamp in the window and she still lights it at five o’clock. I can’t see it from here, so I write it in pencil.',
  'Elle est toujours à l’heure ?': 'Is she always on time?',
  'Non. Ici, elle allumait souvent à cinq heures dix. J’écrivais cinq heures quand même. Ne lui dis rien.':
    'No. When she was here it was often ten past five. I wrote five o’clock anyway. Don’t tell her.',
  'J’ai ouvert l’atlas. À côté de Leeds, Catriona a dessiné une petite lampe au crayon et écrit "cinq heures".':
    'I opened the atlas. Next to Leeds, Catriona has drawn a small lamp in pencil and written “five o’clock”.',
  'J’ai trouvé ce compas.': 'I found this compass.',
  '~Il n’était pas perdu. C’est moi qui l’ai posé sur cette tombe, en souvenir d’un ami. Laisse-le-moi, je le remettrai. N’en parle pas à Ishbel. Je ne lui ai jamais dit que je l’avais.':
    'It wasn’t lost. I put it on that grave myself, in memory of a friend. Leave it with me, I’ll put it back. Don’t mention it to Ishbel. I never told her I had it.',
  'Le compas est de nouveau au pied de la tombe. Il y avait de la pluie sur le verre, alors je l’ai essuyé.':
    'The compass is back at the foot of the grave. There was rain on the glass, so I wiped it.',
  'Éclat de lentille': 'Sliver of lens',
  'Le gardien en a toute une caisse à distribuer avant de partir. Il en a mis un de côté pour Catriona.':
    'The keeper’s got a whole box of them to give away before he leaves. He’s put one aside for Catriona.',

  // Cover and dialogue labels
  'Hors-saison': 'The Lossay Round',
  'Hors-saison, sur l’île de Lossay': 'The Lossay Round',
  'À bord de la bibliothèque ambulante de Lossay, d’octobre 1997 à avril 1998.':
    'Aboard the Lossay mobile library, October 1997 to April 1998.',
  'Prendre le bateau': 'Take the boat',
  'Lossay, octobre 1997': 'Lossay, October 1997',
  'Voilà les clés du fourgon. Je l’ai fait rouler tous les dimanches pour la batterie. Il connaît la jetée par cœur. Le reste de l’île, il faudra lui rappeler.':
    'Here are the keys. I’ve been taking her out every Sunday, for the battery. She knows the pier by heart. You’ll have to remind her about the rest of the island.',
  'Ma fille dit que tu lis à voix haute. Elle parle fort, à force d’être à côté du moteur du bateau. Tu me montreras ça cet hiver.':
    'My daughter tells me you read aloud. She talks loudly, from being next to the boat’s engine. You can show me this winter.',
  'Espace': 'Space',
  'Ouvrir la sacoche': 'Open the satchel',
  'Commandes de la camionnette': 'Van controls',
  'Carte de l’île': 'Island map',
  'Carnet': 'Notebook',
  'Fiches d’Ishbel': 'Ishbel’s cards',
  'Trouvaille': 'Find',
  'Rester encore un peu': 'Stay a little longer',
  'Voir ma fiche': 'See my card',
  'Dormir': 'Sleep',
  'Dormir un peu': 'Have a nap',
  'Dormir jusqu’au matin': 'Sleep until morning',
  'Reprendre le volant': 'Get back behind the wheel',
  'Passer à l’arrière': 'Go into the back',
  'Voir la route de loin': 'See the road from further back',
  'Replier le mot': 'Fold the note',
  'Bibliothèque ambulante de Lossay': 'Lossay Mobile Library',
  'Roy, le chien de Calum, seul sur la photo.': 'Roy, Calum’s dog, on his own in the photograph.',

  // Satchel and van
  'la carte': 'the map',
  'les fiches d’Ishbel': 'Ishbel’s cards',
  'reprendre le volant': 'get back behind the wheel',
  'klaxonner': 'sound the horn',
  'voir la route de loin': 'see the road from further back',
  's’asseoir au volant': 'sit behind the wheel',
  'passer à l’arrière': 'go into the back',
  'le carnet': 'the notebook',
  's’asseoir un moment': 'sit down for a bit',
  'descendre à pied': 'get out and walk',
  'l’appareil photo': 'the camera',
  'le mot d’Ishbel': 'Ishbel’s note',
  'La carte': 'The map',
  'L’appareil photo': 'The camera',
  'Klaxonner': 'Sound the horn',
  'Les essuie-glaces': 'The windscreen wipers',
  'La vitre': 'The window',
  'Appel de phares': 'Flash headlights',
  'Souffler': 'Blow out',
  'Allumer': 'Light',
  'Déplacer': 'Move',
  'les clés': 'the keys',
  'monter à bord': 'go aboard',
  'Dormir jusqu’au': 'Sleep until',
  'Dormir jusqu’au 7 janv.': 'Sleep until 7 Jan',
  'Dormir jusqu’au 1er avr.': 'Sleep until 1 Apr',
  'Dormir jusqu’au 7 Jan': 'Sleep until 7 Jan',
  'Dormir jusqu’au 1 Apr': 'Sleep until 1 Apr',

  // On foot and on the map
  'Rester un peu.': 'Stay a while.',
  'S’asseoir face à la mer': 'Sit facing the sea',
  'Remonter dans la fourgonnette': 'Get back in the van',
  'Parler à': 'Talk to',
  'Parler à Iain': 'Talk to Iain',
  'Parler à Calum': 'Talk to Calum',
  'Parler à Effie': 'Talk to Effie',
  'Parler à Una': 'Talk to Una',
  'Parler à Catriona': 'Talk to Catriona',
  'Carte de Lossay, nouveau nom': 'New name on the map of Lossay',

  // Pause menu
  'Flèches ou Z Q S D pour se déplacer. Espace pour agir ou ouvrir la sacoche. Molette pour changer de vue.':
    'Move with the arrow keys or W A S D. Press Space to interact or open the satchel. Scroll to change the view.',
  'Le pouce gauche pour se déplacer, l’autre pour regarder. Toucher une chose pour s’en servir.':
    'Move with your left thumb and look around with your right. Tap an object to use it.',
  'Stick gauche et gâchettes pour se déplacer, stick droit pour regarder. A pour agir, X pour la sacoche, Y pour changer de vue.':
    'Move with the left stick and triggers, look around with the right stick. A to interact, X for the satchel, Y to change the view.',
  'Reprendre': 'Resume',
  'la tournée': 'the round',
  'Couper': 'Mute',
  'Remettre': 'Unmute',
  'le son': 'the sound',
  'Voir': 'Play',
  'dans une fenêtre': 'in a window',
  'en plein écran': 'in full screen',
  'Rendre': 'Return',
  'les clés et recommencer en octobre': 'the keys and start again in October',
  'les clés ? Confirmer effacera toutes les tournées.': 'the keys? Confirming will erase all your rounds.',
  'Où est la librairie ?':
    'Where’s the bookshop?',
  'Elle est grande, la forêt ?':
    'Is it a big forest?',
  'Il y a un fantôme, ici ?':
    'Is there a ghost here?',
  'Tu connais bien Calum ?':
    'Do you know Calum well?',
  'Alors, tu pars pas ?':
    'So, are you not away yet?',
  '~(Iain sifflote en regardant la mer.)':
    '(Iain whistles a tune and looks out to sea.)',
  'Tu peux garer le fourgon un peu plus loin ? J’ai un bateau qui arrive.':
    'Could you move the van along a bit? I’ve a boat due in.',
  'Entre. À gauche, c’est l’épicerie, et à droite, la poste. Pour les vis, il faut se baisser.':
    'Come in. Groceries on the left, post office on the right. For screws, you’ll have to crouch.',
  'C’est quoi, cette caisse ?':
    'What’s that till?',
  '~L’école jetait cet ordinateur. J’y ai mis un logiciel libre, et maintenant il fait la caisse. Il ne s’est trompé qu’une fois, et c’était moi.':
    'The school was throwing that computer out. I put free software on it and now it’s my till. It’s only been wrong once, and that was me.',
  'Un logiciel libre ?':
    'Free software?',
  'C’est comme une recette. Si tu trouves que c’est meilleur avec un œuf de plus, tu le notes avant de la passer au voisin. Tu veux une disquette ? J’en ai copié pour toute l’île.':
    'It’s like a recipe. If you like it better with an extra egg, you write that down before you pass it on to your neighbour. Want a disk? I’ve made copies for the whole island.',
  'Tu gardes aussi les colis ?':
    'You keep parcels as well?',
  '~Dans la réserve, entre les clous et le thé. Il y en a un pour le gardien du phare depuis avril. Il fait un petit bruit quand on le penche, alors je ne le penche plus.':
    'In the back, between the nails and the tea. There’s been one for the lighthouse keeper since April. It makes a wee noise when you tilt it, so I’ve stopped tilting it.',
  'Donnie, au café, a la même caisse que moi. Murdo aussi. Quand il y en a une qui tombe en panne, je prends le vélo.':
    'Donnie at the café has the same till as me. So does Murdo. When one of them breaks down, I get on the bike.',
  'Les gens rachètent un grille-pain parce qu’ils n’ont pas le bon tournevis pour ouvrir l’ancien. Tiens, c’est celui-là qu’il faut. Tu veux l’emprunter ?':
    'People buy a new toaster because they haven’t the right screwdriver to open the old one. Here, this is the one you need. Want to borrow it?',
  'Ferme vite, le vent lit mon journal. Tu veux du thé, un timbre ou un joint de robinet ?':
    'Shut the door, the wind’s reading my paper. Is it tea you’re after, a stamp or a tap washer?',
  'Tu répares quoi, là ?':
    'What are you mending?',
  'La radio de Rhona. Elle voudrait que je fasse quelque chose pour la pluie. J’ai vérifié, ça vient bien de la météo.':
    'Rhona’s wireless. She wants me to do something about the rain. I’ve checked. It’s definitely coming from the forecast.',
  'Et si tu ouvrais un atelier ?':
    'Why not open a workshop?',
  '~J’y pense tous les samedis. On sortirait les outils, et chacun viendrait avec ce qui est cassé chez lui. Il me manque une pièce avec un poêle.':
    'I think about it every Saturday. Tools out on the table, and folk bring whatever’s broken at home. All I’m missing is a room with a stove.',
  '~Quand Una sera partie, je serai le seul à vendre des timbres. Je ne tenais pas spécialement à en avoir le monopole.':
    'Once Una’s gone I’ll be the only one selling stamps. I wasn’t particularly after a monopoly.',
  'Ma caisse comptait mal les œufs. J’ai écrit au monsieur qui a fait le logiciel, en Finlande. Il l’a corrigé dans la nuit. Il ne m’a même pas demandé combien d’œufs.':
    'My till couldn’t count eggs. I wrote to the man in Finland who made the software and he’d fixed it by morning. He never even asked how many eggs.',
  'Maintenant, il y en a qui disent "open source". J’ai rajouté ça sous "logiciel libre" sur la caisse. Il a fallu une plus grande étiquette.':
    'Some folk are saying ‘open source’ now. I’ve put that under ‘free software’ on the till. Had to get a bigger label.',
  'Tu as trouvé ta pièce ?':
    'Did you find your room?',
  'Ishbel me prête la librairie le samedi. La première fois, on a réparé le poêle. La deuxième fois, on a réparé ce qu’on avait fait au poêle.':
    'Ishbel lends me the bookshop on Saturdays. The first week, we mended the stove. The second week, we mended what we’d done to the stove.',
  '~Attends, j’ai un colis pour le continent. Enfin, il est pour toi. C’est des biscuits, mais j’ai marqué "pièces détachées".':
    'Hold on, I’ve a parcel for the mainland. Well, it’s for you. It’s biscuits, but I’ve put “spare parts” on it.',
  '~Le colis du gardien est reparti. J’ai écrit dessus que le phare marchait tout seul. Je n’ai jamais su ce que c’était.':
    'The keeper’s parcel has gone back. I wrote on it that the light works by itself now. I never did find out what it was.',
  'Samedi, on a réparé des grille-pain. Il y en a un qui ne grille que d’un côté. Sa propriétaire l’a repris comme ça, elle préfère.':
    'We mended some toasters on Saturday. One of them only does the one side. The owner took it home like that, she prefers it.',
  'Entre donc, tu as les mains bleues. Approche-les du poêle. Il pleut depuis juin et la météo a le culot d’appeler ça de la brume.':
    'In you come, your hands are blue. Hold them by the stove. It’s been raining since June and the forecast has the cheek to call it mist.',
  'Il y a une poule au salon.':
    'There’s a hen in the lounge.',
  '~C’est le docteur Fraser. Elle a pris froid un hiver et elle n’est jamais ressortie. Je donne à mes poules des noms de médecins. Elles non plus ne s’excusent jamais.':
    'That’s Dr Fraser. She caught a chill one winter and never went back out. I name my hens after doctors. They never say sorry either.',
  'Tu étais infirmière ?':
    'Were you a nurse?',
  '~Toute l’île. J’en ai mis au monde la moitié et j’ai vacciné l’autre. Iain a pleuré. Il avait quarante ans.':
    'The whole island. I delivered half of it and vaccinated the other half. Iain cried. He was forty.',
  'Et les autres poules ?':
    'And the other hens?',
  'Elles dorment dans la vieille Hillman, au bord de la route. Elle ne roule plus depuis des années, mais elles se disputent encore les places de devant.':
    'They sleep in the old Hillman by the road. It hasn’t moved in years but they still fight over the front seats.',
  '~Ishbel a emprunté trois fois le livre sur les hanches. Moi, je lui aurais dit la même chose en une fois.':
    'Ishbel borrowed the book about hips three times. I’d have told her the same thing once.',
  'D’habitude, on voit toute la baie. Aujourd’hui, on voit la clôture. Reviens demain, on verra peut-être le portail.':
    'You can see the whole bay as a rule. Today you can see the fence. Come back tomorrow, we might get the gate.',
  'Essuie tes pieds, le docteur Fraser vient de faire sa tournée dans le salon. Cette pluie va finir par me tuer. Elle essaie depuis que je suis ici.':
    'Wipe your feet, Dr Fraser’s just done her rounds in the sitting room. This rain will be the death of me. It’s been trying since I got here.',
  'Tu as toujours vécu ici ?':
    'Have you always lived here?',
  '~Je suis venue pour un remplacement. Ça devait durer six semaines. Personne ne m’a jamais dit que c’était fini.':
    'I came to fill in. It was meant to be six weeks. Nobody ever told me it was over.',
  'Comment va la poule ?':
    'How’s the hen?',
  'Elle a pondu dans le tiroir à cuillères. Je n’ose plus l’ouvrir. Je mange ma soupe à la tasse depuis lundi.':
    'She’s laid in the spoon drawer. I daren’t open it. I’ve been drinking my soup from a cup since Monday.',
  '~Calum m’a demandé d’examiner Roy. Il paraît qu’il ne dort plus. Le chien, lui, dort très bien.':
    'Calum had me examine Roy. Apparently he’s not sleeping. The dog sleeps very well.',
  'Mets tes moufles à sécher sur le poêle. Pas à gauche, c’est la place du docteur Fraser.':
    'Put your mittens on the stove to dry. Not on the left, that’s Dr Fraser’s side.',
  'Regarde-moi cette baie ! Il fait toujours un temps magnifique, ici. Je ne comprends pas les gens qui se plaignent.':
    'Would you look at that bay! We always get glorious weather here. I can’t understand folk who complain.',
  'Et la pluie de janvier ?':
    'What about January’s rain?',
  '~Quelle pluie ? Il a dû tomber trois gouttes, un mardi. Tu dois confondre avec une autre île.':
    'What rain? There may have been three drops, one Tuesday. You must be thinking of some other island.',
  '~Montre tes mains. Elles ne sont plus bleues. C’est ennuyeux, je n’ai plus aucune raison médicale de te garder ici.':
    'Show me your hands. They’re not blue any more. That’s a nuisance, I’ve no medical reason left to keep you here.',
  'Le docteur Fraser est sortie ce matin. Elle est allée jusqu’au paillasson, elle a regardé la mer et elle est rentrée.':
    'Dr Fraser went out this morning. She got as far as the doormat, had a look at the sea and came back in.',
  'J’ai sorti la deuxième chaise. Elle était sous les manteaux depuis l’automne. Assieds-toi, le thé est déjà dehors.':
    'I’ve brought the second chair out. It’s been under the coats since autumn. Sit down, the tea’s already outside.',
  'Pardon ! J’avais Brahms dans les oreilles et je n’ai rien entendu. Entre, approche, je vais te montrer comment ça marche.':
    'Sorry! I had Brahms in my ears and never heard you. Come in, come closer, I’ll show you how it works.',
  'Pourquoi des pédales ?':
    'Why the pedals?',
  'Regarde mes pieds. Quand j’appuie là, les fils s’écartent et je passe la navette. Tu as vu ? Attends, je recommence. Cette fois, regarde mes mains.':
    'Watch my feet. When I press here, the threads part and I put the shuttle through. See? Hang on, I’ll do it again. Watch my hands this time.',
  'Tu écoutes quoi ?':
    'What are you listening to?',
  '~Du Brahms. Avec le bruit du métier, il me faut le casque. Je pédale en mesure, tu vois. Avec Mozart, j’avance bien. Avec Wagner, j’ai mal aux genoux.':
    'Brahms. With the racket the loom makes, I need the headphones. I pedal in time, see. I get on well with Mozart. Wagner’s hard on the knees.',
  'C’est la laine de Calum ?':
    'Is that Calum’s wool?',
  '~Oui, et il ne me la fait pas payer assez cher. Dès que je lui en parle, il se met à compter ses moutons à voix haute jusqu’à ce que je me taise.':
    'It is, and he doesn’t charge me enough. When I tell him so, he counts his sheep out loud until I stop talking.',
  'Tu as encore cinq minutes ? Tiens ce coin-là, on va retourner le tissu. Je vais te montrer où j’ai changé de fil.':
    'Have you got five more minutes? Hold that corner and we’ll turn the cloth over. I’ll show you where I changed the thread.',
  '~En septembre, Calum m’a acheté une cravate. Il m’a dit que c’était pour la foire aux moutons. La foire est en août.':
    'Calum bought a tie from me in September. For the sheep fair, he said. The sheep fair’s in August.',
  'Viens près du métier à tisser, c’est mon seul chauffage ! Tu tombes bien, je change de couleur. Assieds-toi, il faut que je t’explique.':
    'Come in by the loom, it’s all the heating I’ve got! You’ve timed it well, I’m changing colour. Sit down, I have to explain this.',
  'C’est quoi, ce motif ?':
    'What’s the pattern?',
  'Ce sont les barrières de Calum. Suis mon doigt, il y a un fil foncé pour chacune. Sous la quatrième, j’ai laissé un trou pour Roy.':
    'They’re Calum’s gates. Follow my finger, there’s one dark thread for each. I’ve left a gap under the fourth, for Roy.',
  'C’est pour qui, l’écharpe ?':
    'Who’s the scarf for?',
  '~Pour la boutique d’Eilidh. Elle brode les mots et je tisse ce qu’il y a autour. Elle voudrait plus de mots. Moi, je suis payé au mètre.':
    'For Eilidh’s shop. She stitches the words and I weave what goes round them. She’d like more words. I’m paid by the yard.',
  '~Mon fil a cassé hier soir. Calum n’a plus entendu le métier et il est venu voir. Il était en pantoufles.':
    'My thread broke last night. Calum couldn’t hear the loom any more, so he came over to check. He was in his slippers.',
  'Tu as vu mon compteur ? Avec tout ce que j’ai pédalé en décembre, j’aurais pu arriver à Glasgow. Il ne me manquait que la route.':
    'Have you seen my counter? With all the pedalling I did in December, I could have got to Glasgow. All I was missing was the road.',
  '~Ça fait drôle de ne plus entendre le métier. J’ai fini ma pièce de tissu ce matin, pile sur la dernière note. Je ne sais plus quoi faire de mes pieds.':
    'It’s odd not hearing the loom. I finished my piece of cloth this morning, right on the last note. I don’t know what to do with my feet.',
  'Elle est de quelle couleur ?':
    'What colour is it?',
  'Regarde la colline et plisse les yeux. Voilà. J’ai ajouté un fil blanc pour les moutons et un orange pour la ficelle qui traîne partout.':
    'Look at the hill and screw up your eyes. That’s it. I put in one white thread for the sheep and an orange one for all the baler twine.',
  '~Alors prends ça, c’est la fin du rouleau. C’est trop court pour une écharpe et trop grand pour un marque-page. Tu trouveras.':
    'Then take this, it’s the end of the roll. Too short for a scarf and too big for a bookmark. You’ll think of something.',
  'Demain, je commence une pièce toute bleue. Pour la couleur, il paraît qu’en mai il suffit de lever la tête.':
    'Tomorrow I’m starting one that’s all blue. I’m told that in May you can copy it straight off the sky.',
  '~Calum a remis sa cravate. Il l’a nouée à l’envers et on voit mon étiquette. Je n’ai rien dit, ça me fait de la publicité.':
    'Calum’s wearing his tie again. He’s got it on back to front and you can see my label. I said nothing. It’s good advertising.',
  '~Oh. Bonjour. Excuse-moi, je n’ai pas entendu la porte. Je finis cette aile et je suis à toi.':
    'Oh. Hello. I’m sorry, I didn’t hear the door. Let me finish this wing and I’m all yours.',
  'C’est si petit que ça ?':
    'Is it really that small?',
  'C’est du buis. L’arbre ne devient jamais bien gros, alors je m’adapte. Là-dessus, il y a la baie, les maisons et le linge de Rhona. Tiens, prends la loupe.':
    'It’s boxwood. The tree never gets very big, so I make do. That’s the bay on there, the houses and Rhona’s washing. Here, take the glass.',
  'Elle marche, cette presse ?':
    'Does that press work?',
  'Très bien, malgré son âge. On s’y est mis à plusieurs pour lui faire passer la porte, et après, il a fallu refaire la porte.':
    'Very well, for her age. It took several of us to get her through the door, and then we needed a new door.',
  'Et ce corbeau ?':
    'And that raven?',
  '~Il vient le matin, sur le rebord de la fenêtre. Comme je n’ose pas bouger, je grave toujours le même profil.':
    'He comes to the windowsill in the morning. I daren’t move, so I always engrave the same profile.',
  '~Depuis ce matin, j’ai à peine avancé. Sur du buis, c’est une bonne journée.':
    'I’ve barely made progress since this morning. On boxwood, that’s a good day.',
  'Sur le papier, ce que je creuse restera blanc et le reste sortira noir. Les taches brunes, c’est mon thé.':
    'Whatever I cut away comes out white. Whatever I leave comes out black. The brown marks are my tea.',
  'Entre, entre. Je n’attendais personne, mais il y a une deuxième tasse. Pas sur cette chaise, s’il te plaît. La mer est en train d’y sécher.':
    'Come in, come in. I wasn’t expecting anyone, but there’s a second cup. Not that chair, please. That’s the sea drying.',
  'C’est le fourgon, là ?':
    'Is that the van?',
  '~Oui, c’est minuscule. Ça ne t’ennuie pas que je l’aie gravé ? Pour le moment, je n’ai mis personne au volant. Je voulais te demander d’abord.':
    'Yes, it’s tiny. You don’t mind me putting it in, do you? I’ve left the driver’s seat empty for now. I wanted to ask you first.',
  'Et cette lumière au large ?':
    'And that light out at sea?',
  'Sur {voisin} ? Il y avait un éclat dans le bois, juste à cet endroit. J’aurais pu le boucher. J’ai regardé par la fenêtre et je l’ai laissé.':
    'On {voisin}? There was a chip in the wood, just there. I could have filled it. I looked out of the window and I left it in.',
  '~J’ai une gravure de 1961 avec une pierre levée de plus qu’aujourd’hui. Je n’ai jamais osé le dire à personne.':
    'I’ve a print from 1961 with one more standing stone than there is today. I’ve never dared tell anyone.',
  'Quand il y a trop de vent, je grave des cailloux. Ils ne bougent pas et ils ne demandent jamais à voir le résultat.':
    'When it’s too windy, I engrave pebbles. They keep still and they never ask to see it.',
  'Tu veux bien prendre la loupe ? Regarde sur la route, juste après le virage. Un peu plus bas.':
    'Would you mind taking the glass? Look at the road, just past the bend. A little lower.',
  'C’est moi ?':
    'Is that me?',
  '~Oui. Un millimètre et demi, avec le manteau. J’aurais dû te demander avant. Si ça t’ennuie, je peux encore mettre un mouton devant.':
    'Yes. A millimetre and a half, coat included. I should have asked first. If you mind, I can still put a sheep in front.',
  'Alors emporte la première épreuve. D’habitude, je la garde. J’en ferai une autre, la route ne va pas bouger.':
    'Then take the first print with you. I keep that one as a rule. I’ll run off another, the road’s not going anywhere.',
  '~Eilidh voudrait mes corbeaux sur des bonnets. Je lui ai dit non et je n’en ai pas dormi. J’ai glissé un mouton sous sa porte.':
    'Eilidh would like my ravens on her hats. I said no and lay awake over it. I’ve slipped a sheep under her door.',
  'Rhona trouve ma baie trop grise. Je l’ai pourtant dessinée chez elle, en janvier. Elle me demande si je suis sûre du mois.':
    'Rhona says my bay’s too grey. I drew it at her house, in January. She wants to know if I’m sure of the month.',
  'Dernier service avant Pâques ! Il me reste du haggis végétarien et des galettes de maïs. Personne n’a jamais commandé les deux ensemble.':
    'Last orders before Easter! I’ve vegetarian haggis left, and corn tortillas. Nobody’s ever ordered the two together.',
  'Et si je prends les deux ?':
    'What if I have both?',
  '~Dans la même galette ? Attends. Du chou, un peu de sauce, et on ne dit rien à ma mère. Goûte. Non, goûte avant de parler.':
    'In the same tortilla? Hang on. Cabbage, a bit of sauce, and not a word to my mother. Taste that. No, taste it before you talk.',
  'C’est ton goéland ?':
    'Is that your gull?',
  'Gordon ? On travaille ensemble. Il goûte les frites des clients et il me laisse la vaisselle.':
    'Gordon? We work together. He tastes the customers’ chips and leaves me the dishes.',
  '~De l’avoine, des haricots, des carottes et beaucoup de poivre. C’est un haggis sans mouton. Calum appelle ça un porridge qui a mal tourné.':
    'Oats, beans, carrots and plenty of pepper. It’s haggis without the sheep. Calum calls it porridge gone wrong.',
  'Cet hiver, je cuisine dans un hôtel d’Inverness. J’ai dit à Gordon que je partais en vacances.':
    'I’m cooking in a hotel in Inverness this winter. I’ve told Gordon I’m going on holiday.',
  '~On ne rouvre qu’à Pâques, mais entre. Regarde tout en haut de l’ardoise. "Taco de haggis végétarien". J’ai fait descendre la soupe.':
    'We don’t reopen till Easter, but come in. Look at the top of the board. ‘Vegetarian haggis taco’. I’ve moved the soup down.',
  'Un taco de haggis ?':
    'A haggis taco?',
  'Assieds-toi et goûte, le premier est pour toi. En octobre, il me restait du haggis et des galettes, et quelqu’un au comptoir avait faim. À Inverness, j’ai vendu des tacos comme ça tout l’hiver.':
    'Sit down and taste it, the first one’s yours. In October I had haggis and tortillas left over, and somebody hungry at the counter. I sold tacos like that all winter in Inverness.',
  'Et Gordon ?':
    'And Gordon?',
  'D’après lui, il a passé tout l’hiver de garde sur le toit. Rhona l’a vu manger avec ses poules.':
    'According to him, he spent all winter on duty on the roof. Rhona saw him eating with her hens.',
  'Avant l’ouverture ? Alors emporte un taco, et mange-le à l’intérieur. Gordon connaît les horaires du bateau.':
    'Before we open? Then take a taco with you, and eat it below deck. Gordon knows the ferry times.',
  '~Gordon s’est assis sur l’enseigne avant que la peinture sèche. J’avais peint un goéland. L’autre marque, c’est lui.':
    'Gordon sat on the sign before the paint dried. I’d painted one gull. The other mark is his.',
  'Dans mon groupe, les autres ont répété tout l’hiver sans batterie. Depuis que j’ai repris les baguettes, ils disent qu’on entend à peine la différence. Je n’ai pas insisté.':
    'The rest of my band rehearsed all winter without drums. Now I’m back behind the kit they say you can hardly tell the difference. I left it at that.',
  'C’est fermé jusqu’à Pâques. Entre, il fait froid.':
    'We’re closed till Easter. Come in, it’s freezing.',
  'Comment tu prononces ton prénom ?':
    'How do you say your name?',
  'Eilidh. On dit É-li. Les deux dernières lettres sont là, mais elles ne font pas de bruit. À toi. Encore. Voilà, tu peux m’appeler.':
    'Eilidh. You say it Ay-lee. The last two letters are there, but they don’t make a noise. Your turn. Again. There, now you can call me.',
  'Qu’est-ce qui est écrit ?':
    'What does it say?',
  '~C’est du gaélique. Si j’écris la traduction, les gens lisent l’étiquette et s’en vont. Va demander à Effie ce que ça veut dire, si tu as une heure.':
    'It’s Gaelic. If I put the English on, folk read the label and leave. Go and ask Effie what it means, if you’ve got an hour.',
  'Tu dessines quoi ?':
    'What are you drawing?',
  'La pochette d’une cassette pour un groupe d’ici. Ils s’appellent "Selon". Ils ont trouvé le nom sur l’horaire du ferry.':
    'A cassette cover for a local band. They got their name off the ferry timetable. ‘Selon’, as in ‘depending’.',
  '~Donnie, du café, est le batteur du groupe "Selon". Cet hiver, il travaille à Inverness, alors les autres jouent sans batterie. Les gens croient que c’est un style.':
    'Donnie from the café is the drummer in Selon, the band. He’s working in Inverness this winter, so the others play without drums. People think it’s a style.',
  '~À l’école, on punissait ma grand-mère quand elle parlait gaélique. Moi, je le brode sur des bonnets et les gens les achètent.':
    'They punished my grandmother at school for speaking Gaelic. I stitch it on hats and people buy them.',
  'Lis-moi l’enseigne à voix haute, pour voir. Encore une fois, un peu moins vite. Voilà, tu te débrouilles déjà mieux que le facteur.':
    'Read me the sign out loud, go on. Once more, a wee bit slower. There, you’re doing better than the postman already.',
  'Et la cassette ?':
    'And the cassette?',
  '~Elle est sortie. Sur la pochette, j’ai vérifié le gaélique mot à mot et j’ai laissé une faute dans le seul mot anglais.':
    'It’s out. I checked the Gaelic on the cover word by word and missed a mistake in the only English word.',
  '~Alors prends un bonnet. Si on te demande ce qui est écrit, lis-le à voix haute et ne traduis pas. C’est bon pour le commerce.':
    'Then take a hat. If anyone asks what it says, read it out loud and don’t translate. It’s good for business.',
  'La caisse d’Hector ne connaissait pas nos accents. Il a passé une nuit à les lui apprendre. Maintenant, elle en met sur les prix.':
    'Hector’s till didn’t know our accents. He spent a night teaching it. Now it puts them on the prices.',
  'Je voulais broder les corbeaux d’Agnes sur mes bonnets. Elle m’a dit non. Le lendemain, j’ai trouvé un dessin de mouton sous ma porte.':
    'I wanted to stitch Agnes’s ravens on my hats. She said no. Next day I found a drawing of a sheep under my door.',
  'Entrer dans l’épicerie':
    'Go into the shop',
  'Sur l’écran de la caisse, "6 œufs". Dessous, au feutre, à même la vitre, "ou 7".':
    'On the screen of the till, “6 eggs”. Under it, in felt pen on the glass, “or 7”.',
  'La caisse affiche toujours "6 œufs". Quelqu’un a effacé le "ou 7" sur la vitre.':
    'The till still says ‘6 eggs’. Someone’s wiped ‘or 7’ off the glass.',
  'Un colis pour le gardien du phare. Il attend depuis avril. Quelqu’un a écrit dessus "ne pas pencher".':
    'A parcel for the lighthouse keeper. It’s been here since April. Somebody’s written “do not tilt” on it.',
  'Le colis du gardien n’est plus là. Il a laissé un rectangle sans poussière sur l’étagère.':
    'The keeper’s parcel is gone. It’s left a rectangle with no dust on the shelf.',
  'Chaque tiroir de vis a son étiquette. Celui marqué "divers" ne ferme plus.':
    'Every drawer of screws has a label. The one marked ‘Miscellaneous’ won’t shut.',
  'Une ardoise au guichet, "Poste ouverte quand je suis à droite".':
    'A slate at the post office window, “Open when I’m on the right”.',
  'Sur le panneau, un vélo à vendre, une chorale qui cherche une basse et un chiot à donner depuis 1994.':
    'On the board, a bicycle for sale, a choir in need of a bass and a puppy free to a good home since 1994.',
  'Entrer dans l’atelier de gravure':
    'Go into the engraver’s',
  'La presse en fonte est plus haute que moi. Le levier est noir, sauf là où les mains d’Agnes l’ont poli.':
    'The cast-iron press is taller than I am. The lever’s black except where Agnes’s hands have polished it.',
  'L’encre de la gravure est encore humide. Je reconnais la baie, la route et les maisons. Pas un chat dehors.':
    'The ink on the print is still wet. I recognise the bay, the road and the houses. There’s nobody out.',
  'Sur la route, Agnes a ajouté un fourgon gros comme une miette. J’arrive même à voir que le siège du conducteur est vide.':
    'Agnes has added a van the size of a crumb on the road. I can even see that the driver’s seat is empty.',
  'À côté du fourgon, Agnes a gravé une silhouette en manteau, pas plus haute qu’un cil.':
    'Beside the van Agnes has engraved a figure in a coat, no taller than an eyelash.',
  'Sur les blocs de bois rangés debout, Agnes a tout gravé à l’envers. J’ai mis un moment à trouver le phare, là-bas à l’est.':
    'Agnes has carved everything in reverse on the woodblocks standing in rows. It took me a while to find the lighthouse, over in the east.',
  'Agnes fait ses essais sur les chutes de buis. En fouillant dans le panier, j’ai trouvé un œil, une plume et un autre œil.':
    'Agnes tries things out on scraps of boxwood. Rummaging in the basket I found an eye, a feather and another eye.',
  'Entrer dans l’atelier de tissage':
    'Go into the weaving shed',
  'Sur le métier à tisser, Murdo a installé une selle et un compteur de vélo. Le compteur indique 4 112 kilomètres.':
    'Murdo’s fitted a bicycle saddle and a counter to his loom. He’s up to 4,112 kilometres.',
  'Depuis octobre, Murdo a fait quatre cents kilomètres sans quitter la pièce.':
    'Murdo’s done four hundred kilometres since October without leaving the room.',
  'Le compteur marque tout juste 5 000 kilomètres. Murdo a scotché une bougie d’anniversaire à côté.':
    'The counter reads exactly 5,000 kilometres. Murdo’s taped a birthday candle beside it.',
  'Sur les bobines, je lis des noms de lieux. Sur la plus grosse, "Pluie, lundi".':
    'The bobbins have place names on them. The biggest one says ‘Rain, Monday’.',
  'D’après ses cassettes, Murdo a tissé neuf mètres avec Mozart, sept avec Brahms et deux avec Wagner. Le deux est souligné.':
    'From his tapes, Murdo wove nine metres with Mozart, seven with Brahms and two with Wagner. The two is underlined.',
  'Des couvertures pliées par couleur. Sur la grise, un papier, "Una, à emporter".':
    'Blankets folded by colour. There’s a note on the grey one, “Una, to take with her”.',
  'La couverture grise n’est plus là. Sur l’étagère, il reste le papier "Una, à emporter".':
    'The grey blanket’s gone. The slip of paper saying ‘Una, to take with her’ is still on the shelf.',
  'Entrer chez Rhona':
    'Go into Rhona’s',
  'Par la grande fenêtre, je vois un piquet de clôture. Le reste de la baie est dans la brume.':
    'From the big window overlooking the bay I can see one fence post. The rest is lost in the mist.',
  'La baie a disparu sous la pluie. Rhona a essuyé un coin de la vitre, juste à la hauteur de ses yeux.':
    'The bay’s disappeared in the rain. Rhona’s wiped a patch of glass clear, just at her eye level.',
  'On voit toute la baie. Au bout, sur la pointe, une petite lumière s’allume et s’éteint.':
    'You can see the whole bay. Right at the end, on the point, a small light goes on and off.',
  'Dans le tiroir, les cuillères sont rangées par taille, comme des instruments de chirurgie.':
    'The spoons in the drawer are laid out by size, like surgical instruments.',
  'Une bande de sparadrap tient le tiroir à cuillères fermé. On a écrit "occupé" dessus.':
    'A strip of sticking plaster holds the spoon drawer shut. Someone’s written ‘Occupied’ on it.',
  'Le tiroir est ouvert. Au milieu des cuillères, il y a un peu de paille et une plume rousse.':
    'The drawer’s open. In among the spoons there’s a little straw and a ginger feather.',
  'Sous les manteaux, on distingue encore les pieds d’une chaise.':
    'I can just make out the legs of a chair under all those coats.',
  'La pile de manteaux a grandi. Même les pieds de la chaise ont disparu.':
    'The pile of coats has grown. Even the legs of the chair have disappeared.',
  'Les manteaux sont au crochet. Il y a maintenant une deuxième chaise à table, avec une tasse devant.':
    'The coats are on their hook. There’s a second chair at the table now, with a cup in front of it.',
  'Rhona a rempli un carnet par an. Au dos de celui de 1961, je lis "hiver long, douze bébés".':
    'Rhona filled a notebook every year. On the spine of the 1961 one she’s written ‘long winter, twelve babies’.',
  'La radio ne capte plus que la météo marine. Rhona lui répond.':
    'The radio only picks up the shipping forecast now. Rhona talks back to it.',
  '"Phare, à pied seulement, une demi-heure." Dessous, au crayon, "une heure avec Rhona, elle s’arrête pour les oiseaux".':
    '“Lighthouse, on foot only, half an hour.” Under it, in pencil, “an hour with Rhona, she stops for birds”.',
  'Deux planches enjambent le ruisseau. Pour qu’on ne glisse pas, quelqu’un y a cloué un paillasson marqué "Bienvenue".':
    'Two planks cross the burn. Someone’s nailed a ‘Welcome’ mat to them to stop us slipping.',
  'Le feu s’allume une seconde sur six. Ni escalier ni gardien. Sur la porte, "En cas de panne, prévenir Rhona".':
    'The light comes on for one second in six. No stairs, no keeper. The door says ‘In case of failure, tell Rhona’.',
  'Dans l’armoire rouge, des gâteaux et un coffret pour la monnaie. J’ai attendu un peu avant de me servir.':
    'In the red cupboard I found cakes and a little box for the money. I waited a bit before helping myself.',
  'Un sablé':
    'A piece of shortbread',
  'J’ai mis mes pièces dans le coffret, à côté d’un bouton de manteau.':
    'I put my coins in the box beside a coat button.',
  'Un carré au chocolat':
    'A brownie',
  'J’ai mis une livre dans le coffret et repris la monnaie. Un mouton me regardait, alors j’ai recompté.':
    'I put a pound in the box and took my change. A sheep was watching me, so I counted it again.',
  'Une boîte sur deux est vide. Sur un couvercle, je lis "Peu d’œufs cette semaine. Voir le docteur Fraser."':
    'Half the tins are empty. There’s a note on one lid. ‘Short of eggs this week. See Dr Fraser.’',
  'Un carré d’avoine':
    'A flapjack',
  'Ce carré d’avoine est sans œufs. Je l’ai mangé sous la pluie et il a mieux résisté que moi.':
    'No eggs in it. I ate it in the rain, and it held up better than I did.',
  'Il y a un bouton de manteau parmi les pièces. Après avoir payé, je l’ai remis bien en vue.':
    'There’s a coat button among the coins. Once I’d paid I put it back on top where it could be seen.',
  'Les boîtes sont pleines. Sur le coffret, un mot pour la personne qui a laissé le bouton. "Merci, le manteau est réparé."':
    'The tins are full. There’s a note on the cash box for whoever left the button. ‘Thank you, the coat’s mended.’',
  'Du pain aux bananes':
    'Banana bread',
  'J’ai payé d’avance pour toute la semaine. Ensuite, j’ai pensé au ferry.':
    'I paid in advance for the whole week. Then I thought about the ferry.',
  'J’ai laissé une livre sans reprendre la monnaie. Le mouton était témoin.':
    'I left a pound and didn’t take my change. The sheep saw it all.',
  'Une armoire à gâteaux, et pas une maison en vue. Le pain aux bananes est encore tiède.':
    'A cake cupboard, and not a house in sight. The banana bread’s still warm.',
  'J’ai laissé mes pièces et regardé des deux côtés de la route. Ça fait une heure que je n’ai croisé personne.':
    'I left my coins and looked both ways along the road. I haven’t passed anyone in an hour.',
  'Mes cinquante pence ont rejoint un franc et dix pfennigs au fond du coffret.':
    'My fifty pence joined a franc and ten pfennigs at the bottom of the box.',
  'La pluie tambourine sur le toit de l’armoire. Pas une empreinte dans la boue, et le gâteau est encore tiède.':
    'Rain’s drumming on the cupboard roof. Not a footprint in the mud, and the cake’s still warm.',
  'J’ai payé ma tranche et attendu un peu, au cas où quelqu’un viendrait. Puis j’en ai repris une, et je l’ai payée aussi.':
    'I paid for my slice and waited a bit, in case someone came. Then I had another, and paid for that one too.',
  'J’ai laissé un mot. "C’est très bon. Qui êtes-vous ?" La pluie a effacé la moitié de la question.':
    'I left a note. ‘It’s lovely. Who are you?’ The rain washed away half the question.',
  'Le gâteau est encore tiède. Au dos d’un mot laissé en janvier, quelqu’un a répondu "Moins de sucre qu’avant".':
    'The cake’s still warm. On the back of a note from January someone’s written back, ‘Less sugar than before’.',
  'Des traces de pas vont jusqu’à la maison en ruine. Je cherche celles du retour.':
    'Footprints lead to the ruined house. I’m looking for the ones coming back.',
  'J’ai laissé un sablé sur le rebord, face à la maison en ruine. Ça m’a paru poli.':
    'I left a piece of shortbread on the ledge, facing the ruined house. It seemed polite.',
  'Sur la porte, on a écrit "Fermez bien, le mouton sait ouvrir". Il manque la moitié du gâteau.':
    'The notice on the door says ‘Shut it properly, the sheep can open it’. Half the cake’s gone.',
  'Un mouton m’a regardé manger jusqu’à la dernière miette.':
    'A sheep watched me eat it, down to the last crumb.',
  'J’ai bien refermé la porte. À peine le dos tourné, j’ai entendu la poignée bouger.':
    'I shut the door firmly. The moment I turned my back I heard the handle move.',
  'On a posé un verrou neuf. Juste en dessous, à hauteur de museau, la peinture est toute léchée.':
    'There’s a new bolt. Just below it, at nose height, the paint’s been licked clean.',
  'J’ai fait coulisser le verrou vers la gauche sans un bruit. Le mouton regardait.':
    'I slid the bolt to the left without a sound. The sheep was watching.',
  'J’ai mangé mon carré d’avoine dans le fourgon, vitres fermées.':
    'I ate my flapjack in the van, with the windows up.',
  'La pancarte a changé. "Fermez bien, l’agneau apprend vite."':
    'There’s a new sign. ‘Shut it properly, the lamb’s a quick learner.’',
  'J’ai payé mon gâteau. L’agneau a goûté mon lacet et il n’a rien payé.':
    'I paid for my cake. The lamb tried my shoelace and didn’t pay a thing.',
  'J’ai mangé ma tranche d’une main en tenant le verrou de l’autre.':
    'I ate my slice with one hand and held the bolt shut with the other.',
  'C’est quoi, cette lumière ?':
    'What’s that light?',
  'Au bout de la pointe ? C’est {veilleuse}. Un petit phare sans gardien. J’y vais à pied tous les dimanches, parce qu’on ne peut pas y aller autrement. Prends un bonnet.':
    'At the end of the point? That’s {veilleuse}. A wee lighthouse, no keeper. I walk out every Sunday, because there’s no other way to get there. Take a hat.',
  'la Veilleuse':
    'the Night Light',
  'Ouvrir l’armoire':
    'Open the cupboard',
  'Choisir un gâteau':
    'Choose a cake',
  'Refermer':
    'Shut it',
  'Sur chaque boîte d’œufs, on a écrit le nom de la poule. La boîte du docteur Fraser est vide.':
    'Each egg box has the hen’s name on it. Dr Fraser’s is empty.',
  'Tu vends des œufs ?':
    'You sell eggs?',
  '~Ils sont dans la caisse au bord de la route. J’ai mis le nom des poules sur les boîtes, pour les compliments. Pour les réclamations, c’est moi.':
    'They’re in the crate by the road. I’ve put the hens’ names on the boxes, for compliments. Complaints come to me.',
  'C’est la casquette du facteur ?':
    'Is that the postman’s cap?',
  'Elle sèche. Hors saison, c’est lui qui a la chambre du fond. Il ne m’a jamais parlé de la vue, il part avant le jour et il rentre après.':
    'It’s drying. Off season, the back room is his. He’s never said a word about the view. He’s away before it’s light and back after dark.',
  'Tu loues une chambre ?':
    'You’ve a room to let?',
  '~Celle du fond, depuis que je suis à la retraite. Les gens viennent pour la vue et ils ont de la pluie. Alors je leur prends la tension, c’est compris dans le prix.':
    'The one at the back, ever since I retired. People come for the view and they get rain. So I take their blood pressure, it’s included in the price.',
  'Entrer au café':
    'Go into the café',
  'Fermé. Sur la porte, "De retour à Pâques". En dessous, au crayon, "Ne nourrissez pas le goéland. Il ment."':
    'Closed. On the door, “Back at Easter”. Below it, in pencil, “Do not feed the gull. He is lying.”',
  'L’ardoise propose soupe, frites ou soupe avec frites. Tout en bas, en petit, "haggis végétarien, s’il vous plaît".':
    'The menu offers soup, chips or soup with chips. In tiny letters at the bottom, ‘vegetarian haggis, please’.',
  'Tout en haut de l’ardoise, en jaune, "Taco de haggis végétarien". La soupe est descendue d’une ligne.':
    'In yellow at the top of the board, ‘Vegetarian haggis taco’. The soup’s moved down a line.',
  'Près de la friteuse, il y a une seule frite dans une soucoupe. Devant, un petit carton plié indique "Réservé".':
    'There’s a single chip on a saucer by the fryer. A little folded card in front of it says ‘Reserved’.',
  'Des frites pour deux. Donnie n’attend personne, mais Gordon passe et repasse devant la fenêtre.':
    'Chips for two. Donnie isn’t expecting anyone, but Gordon keeps going past the window.',
  'La fenêtre ferme avec une ficelle et trois nœuds. Gordon sait en défaire deux.':
    'The window is held shut with string and three knots. Gordon can undo two of them.',
  'Donnie a fait un quatrième nœud à la ficelle de la fenêtre. J’ai retrouvé la ficelle par terre.':
    'Donnie’s tied a fourth knot in the window string. I found it on the floor.',
  'À voir le sucrier sur la nappe, j’aurais dit une table ronde. Mais il y a une pédale de batterie qui dépasse.':
    'With the sugar bowl on the cloth I’d have said it was a round table. Only there’s a drum pedal sticking out.',
  'La nappe est partie. C’était bien une batterie, et Gordon s’est installé sur la grosse caisse.':
    'The cloth’s gone. It was a drum kit after all, and Gordon’s made himself at home on the bass drum.',
  'Attacher le flotteur au toit':
    'Tie the float to the roof',
  'J’ai accroché le flotteur au coin du toit. Il a survécu à la mer, on verra s’il survit à ma conduite.':
    'I tied the float to the corner of the roof. It survived the sea. We’ll see if it survives my driving.',
  'Attacher le fanion au toit':
    'Tie the flag to the roof',
  'Un fanion de casier, de la part d’Iain. Il veut me voir arriver avant de siffler.':
    'A creel flag, from Iain. He wants to see me coming before he whistles.',
  'Attacher le géranium au toit':
    'Tie the geranium to the roof',
  'Un géranium, avec un mot d’Effie. "Il n’a jamais vu l’autre côté de l’île."':
    'A geranium, with a note from Effie. “It’s never seen the other side of the island.”',
  'Attacher le moulin au toit':
    'Tie the windmill to the roof',
  'Catriona a fait un moulin à vent avec une carte marine. Chaque fois qu’il tourne, elle note que le fourgon roule.':
    'Catriona’s made a pinwheel out of a nautical chart. Every time it turns she notes that the van’s on the move.',
  'Attacher la chaise au toit':
    'Tie the chair to the roof',
  'La chaise de la librairie. Una l’a vendue lundi, et je viens d’apprendre à qui.':
    'The chair from the bookshop. Una sold it on Monday, and I’ve just found out who to.',
  'Attacher la poutre au toit':
    'Tie the beam to the roof',
  'Le bout de poutre de Calum ne rentre pas dans le fourgon. Il faut en sortir une bonne partie des livres.':
    'Calum’s bit of beam won’t fit in the van. I’ll have to take out a good part of the books.',
  'Attacher l’antenne au toit':
    'Tie the aerial to the roof',
  'Une antenne d’Hector, faite avec un cintre. Quand il pleut, on peut toujours y pendre un manteau.':
    'An aerial from Hector, made from a coat hanger. If it rains, you can always hang a coat on it.',
  'La radio s’est allumée toute seule. Un bout de bande dépasse. Elle a avalé une cassette.':
    'The radio has come on by itself. There’s a bit of tape sticking out. It has swallowed a cassette.',
  'Ma radio grésille.':
    'My radio’s crackling.',
  'Gare-toi devant ma porte. Je répare tout, mais je ne promène pas mes tournevis sous la pluie.':
    'Park outside my door. I’ll mend anything, but I don’t take my screwdrivers for walks in the rain.',
  'J’ai ouvert ta radio pendant que tu lisais les étiquettes. J’en ai sorti une cassette d’Ishbel, je l’ai rembobinée au crayon. Il me reste une vis, mais la radio marche mieux sans.':
    'I opened up your radio while you were reading the labels. Fished out one of Ishbel’s tapes and wound it back with a pencil. I’ve a screw left over, but the radio works better without it.',
  'Chercher une station':
    'Look for a station',
  'Éteindre la radio':
    'Turn the radio off',
  '"Avis de grand vent sur les îles. Les habitants sont priés de…"':
    '“Strong winds over the islands. Residents are asked to…”',
  '"Avis de grand vent sur les îles. Les habitants sont priés de rentrer leur linge."':
    '“Strong winds over the islands. Residents are asked to take in their washing.”',
  '"Et le numéro gagnant de ce soir est le quarante…"':
    '“And tonight’s winning number is forty…”',
  '"Et le numéro gagnant de ce soir est le quarante-sept. Personne ne l’avait."':
    '“And tonight’s winning number is forty-seven. Nobody had it.”',
  '"Le meurtrier, mesdames et messieurs, n’était autre que…"':
    '“The murderer, ladies and gentlemen, was none other than…”',
  '"Le meurtrier, mesdames et messieurs, n’était autre que le facteur."':
    '“The murderer, ladies and gentlemen, was none other than the postman.”',
  '"Pour des scones bien hauts, il suffit d’ajouter…"':
    '“For nice tall scones, all you need to add is…”',
  '"Pour des scones bien hauts, il suffit d’ajouter de la patience. La recette complète, demain."':
    '“For nice tall scones, all you need to add is patience. The full recipe tomorrow.”',
  '"Et maintenant, un message pour Lossay, de la part de…"':
    '“And now a message for Lossay, from…”',
  '"Et maintenant, un message pour Lossay, de la part d’Ishbel. Elle vous demande d’aller doucement dans les descentes."':
    '“And now a message for Lossay, from Ishbel. She asks you to go easy on the hills.”',
  'Kilmoran, août 74':
    'Kilmoran, August 74',
  'Hector m’a rendu la cassette d’Ishbel. La bande est encore un peu frisée.':
    'Hector’s given me back Ishbel’s cassette. The tape’s still a bit curly.',
  'Sur la cassette d’Ishbel, j’entends la mer, un bal derrière une porte et, tout près du micro, des verres qui trinquent.':
    'On Ishbel’s tape I can hear the sea, a dance band behind a door and, right up against the mike, glasses clinking.',
  'Brahms, pour pédaler':
    'Brahms, for pedalling',
  'Murdo m’a donné sa cassette de Brahms. Il la connaît par les pieds.':
    'Murdo gave me his Brahms tape. His feet know it by heart.',
  'J’entends le métier de Murdo battre la mesure derrière la berceuse de Brahms.':
    'I can hear Murdo’s loom keeping time in the background of the Brahms lullaby.',
  'Selon, les répétitions':
    'Selon, the rehearsals',
  'Donnie m’a donné la cassette de son groupe. Il en a encore tout un tas chez sa mère.':
    'Donnie gave me his band’s tape. He’s still got a whole pile of them at his mother’s.',
  'Sur la face A, ils ont laissé un silence à la place de chaque solo de Donnie. Sur la face B, il est rentré.':
    'On side A they left a silence for each of Donnie’s solos. On side B he’s back.',
  'C’est quoi, cette cassette ?':
    'What’s this tape?',
  '~C’est mon groupe, "Selon". Sur la face A, ils ont répété sans moi. Chaque fois que tu n’entends plus rien, c’est mon solo de batterie. Sur la face B, je suis rentré.':
    'That’s my band, Selon. They rehearsed without me on side A. Every time it goes quiet, that’s my drum solo. On side B I’m back.',
  'La radio':
    'The radio',
  'La bibliothèque de Lossay est une fourgonnette verte. Je l’ai laissée au bout de la jetée le jour où je n’ai plus réussi à en descendre.':
    'The Lossay library is a green van. I left it at the end of the pier the day I couldn’t get out of it any more.',
  'Les gens ne viennent pas aux livres, alors on va chez eux. Tu prêtes, tu reprends, tu notes sur la fiche. Le reste, c’est de la route et du thé.':
    'People don’t come to the books, so we go to them. You lend, you take back, you write it on the card. The rest is road and tea.',
  'Vous étiez deux à répondre à l’annonce. L’autre voulait savoir si le chauffage marchait. Il marche dans les montées. Merci de venir.':
    'Two of you answered the advert. The other one wanted to know if the heater worked. It does going uphill. Thank you for coming.',
  '"Feu blanc, quatre minutes, pas de moteur. À ajouter dans la prochaine édition." Sous sa signature, Catriona a mis son âge et l’adresse de l’école.':
    '‘White light, four minutes, no engine. Please add to the next edition.’ Catriona’s signed it and put her age and the school’s address underneath.',
  'Quand le bateau est reparti, j’ai regardé ma valise. Elle avait l’air d’attendre le suivant.':
    'When the boat left, I looked at my suitcase. It seemed to be waiting for the next one.',
  'Sur le piquet, on a peint "600 m". En dessous, quelqu’un a gravé "Un mile" au couteau. Douze personnes ont signé.':
    'Someone’s painted ‘600 m’ on the post. Underneath, someone else has carved ‘One mile’ with a knife. Twelve people have signed it.',
  'Dans le bocal bien fermé, une boîte d’allumettes au sec, avec une mouette sur l’étiquette. Il manque une allumette.':
    'A box of matches kept dry in a sealed jar, with a gull on the label. One match is missing.',
  '~À 23 h 10 ? Moi aussi. Papa a noté l’heure et m’a dit d’aller dormir. Je l’ai mis comme témoin.':
    'At ten past eleven? Me too. Dad noted the time and told me to go to bed. I’ve put him down as a witness.',
  'Seònaid avait le mal de mer sur la jetée. Et Iain, il l’a mise sur un rocher, la nuit, avec une lanterne. Il aurait pu lui donner un manteau.':
    'Seònaid got seasick on the pier. And Iain put her on a rock, at night, with a lantern. He could have given her a coat.',
  'La caisse affiche "6 œufs". Quelqu’un a ajouté "ou 7" au feutre, à même la vitre.':
    'On the screen of the till, “6 eggs”. Under it, in felt pen on the glass, “or 7”.',
  'Un colis pour le gardien du phare attend ici depuis avril. Quelqu’un a écrit dessus "ne pas pencher".':
    'A parcel for the lighthouse keeper. It’s been here since April. Somebody’s written “do not tilt” on it.',
  'Les couvertures sont pliées et rangées par couleur. Sur la grise, un papier dit "Una, à emporter".':
    'Blankets folded by colour. There’s a note on the grey one, “Una, to take with her”.',
};
