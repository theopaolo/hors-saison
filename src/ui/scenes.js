import { BOOKS, CARDS, ROUNDS } from '../story.js';
import { join, say } from '../language.js';
import { artUrl } from '../world/paint.js';
import { el } from './dom.js';
import './scenes.css';

const picture = (name, className = '') => el('img', { className, src: artUrl(name), alt: '', draggable: false });
const line = (textContent, className = '') => el('p', { className, textContent });
const action = (label, onclick) => el('button', { type: 'button', onclick }, label);

// The jacket, a spread, the last two pages and what comes back in January.
function shelfBooks() {
  return {
    convois: {
      art: 'objet-compas', page: 62,
      jacket: say('Sur les cartes, la route de Mourmansk est tracée à l’encre. Sur la cloison du poste d’équipage, elle est au crayon.', 'On the charts the route to Murmansk is drawn in ink. On the bulkhead in the crew’s quarters it’s in pencil.'),
      left: say('Pour la photographie, on pria les hommes de se retourner.', 'The men were asked to turn round for the photograph.'),
      right: say('Un seul resta de dos, les yeux sur la mer. Il était de quart.', 'One man kept his back to the camera and his eyes on the sea. He was on watch.'),
      end: say('Au retour, on débarqua les cartes.', 'On their return the charts were taken ashore.'),
      last: say('Sur la cloison, la route de Mourmansk reparut sous la première couche de peinture.', 'On the bulkhead the route to Murmansk showed through the first coat of paint.'),
      mark: say('Papa, de dos, p. 63. Regarde les oreilles.', 'Dad, back to camera, p. 63. Look at the ears.'),
    },
    harengs: {
      art: 'van-hareng', page: 28,
      jacket: say('De port en port, les filles suivent les bancs de harengs. Les photographes suivent les filles.', 'The girls follow the shoals of herring from port to port. The photographers follow the girls.'),
      left: say('Les trois femmes à gauche viennent des îles. Pour la photo, elles ont posé leurs couteaux.', 'The three women on the left are from the islands. They’ve put down their knives for the photograph.'),
      right: say('Le temps que le photographe règle son appareil, elles auraient vidé un demi-baril de harengs.', 'In the time it took him to set up his camera they could have gutted half a barrel of herring.'),
      end: say('À Noël, les coupures sur leurs mains avaient enfin cicatrisé.', 'By Christmas the cuts on their hands had finally healed.'),
      last: say('Dès janvier, on leur écrivait pour savoir si elles reviendraient en juin.', 'In January the letters came asking if they’d be back in June.'),
      mark: say('Ma grand-mère, la troisième en partant de la gauche.', 'My granny, third from the left.'),
    },
    moteurs: {
      art: 'objet-cle', page: 46,
      jacket: say('Douze planches détachables pour repérer les pannes courantes et y remédier.', 'Twelve pull-out diagrams for tracing and correcting common faults.'),
      left: say('Planche VII. Vue éclatée de l’injecteur.', 'Plate VII. Exploded view of the injector.'),
      right: say('À mesure que vous démontez l’injecteur, alignez les pièces sur un linge blanc.', 'As you dismantle the injector, lay the parts in a row on a white cloth.'),
      end: say('Pour le remontage, suivez l’ordre inverse. En cas de doute, reportez-vous à la planche VII.', 'Reassemble in reverse order. If in doubt, refer to plate VII.'),
      last: say('Pour obtenir une nouvelle planche, envoyez son numéro à l’éditeur.', 'For a replacement plate, write to the publisher quoting the plate number.'),
      mark: say('La planche est chez ma fille. La tache était déjà là.', 'My daughter has the diagram. The stain was there already.'),
    },
    abilene: {
      art: 'vache-brune', page: 84,
      jacket: say('Un train de marchandises attend trois mille bêtes à Abilene. Pour y mener le troupeau, il reste deux rivières en crue à franchir.', 'A freight train waits at Abilene for three thousand head of cattle. The herd still has two rivers to cross, both in flood.'),
      left: say('Au fort, ils avaient vendu cent douze bêtes. La rivière venait de leur en prendre soixante-seize.', 'They’d sold a hundred and twelve head at the fort. The river had just taken another seventy-six.'),
      right: say('Sur l’autre rive, une génisse rousse regardait partir le troupeau.', 'Across the river a red heifer stood watching the herd go.'),
      end: say('À Abilene, le commis compta deux mille huit cent onze têtes de bétail.', 'At Abilene the clerk counted two thousand eight hundred and eleven head of cattle.'),
      last: say('Il passa la mine de son crayon sur sa langue et tira un trait sous le total.', 'He ran the tip of his pencil over his tongue and ruled a line under the total.'),
      mark: say('2 811 + 112 + 76 = 2 999. Et la rousse ?', '2,811 + 112 + 76 = 2,999. What about the red one?'),
    },
    canyon: {
      art: 'objet-sifflet', page: 36,
      jacket: say('Sept hommes descendent dans le canyon. À la nuit tombée, un garçon siffle encore pour appeler son cheval.', 'Seven men ride into the canyon. At nightfall a boy is still whistling for his horse.'),
      left: say('Le garçon siffla deux fois, comme il le faisait le soir en remplissant l’auge.', 'The boy whistled twice, the way he did every evening as he filled the trough.'),
      right: say('Le canyon lui rendit quatre coups de sifflet. Il attendit le bruit des sabots.', 'Four whistles came back from the canyon. He waited for the sound of hoofbeats.'),
      end: say('Le garçon raccrocha le licol à son clou.', 'The boy hung the halter back on its nail.'),
      last: say('Le cheval poussa la porte de la cuisine.', 'The horse nudged the kitchen door open.'),
      mark: say('Pour le prochain qui voudra savoir.', 'For the next one who wants to know.'),
    },
    roses: {
      art: 'aubepine', page: 14,
      jacket: say('Quand et comment tailler vos rosiers si votre jardin est exposé au vent.', 'When and how to prune roses in a windswept garden.'),
      left: say('En bord de mer, attendez la fin du mois de mars pour tailler vos rosiers.', 'On the coast, wait until the end of March to prune your roses.'),
      right: say('Choisissez un bourgeon tourné vers l’extérieur du rosier et coupez juste au-dessus.', 'Choose an outward-facing bud and cut just above it.'),
      end: say('La taille terminée, essuyez les lames du sécateur.', 'When you’ve finished pruning, wipe the blades of your secateurs.'),
      last: say('Cousez une poche profonde à votre tablier. Vous n’aurez plus à chercher le sécateur dans l’herbe.', 'Sew a deep pocket into your apron. You’ll never have to hunt for your secateurs in the grass again.'),
      mark: say('Fin mars. Elle avait raison.', 'Late March. She was right.'),
    },
    baleine: {
      art: 'objet-coquillage', page: 18,
      jacket: say('Avant même le lever du jour, tout Stornoway est sur la plage. Ce qui vient de s’y échouer est plus gros que le ferry.', 'Before daybreak all of Stornoway is on the beach. Whatever’s washed up is bigger than the ferry.'),
      left: say('La maîtresse tenait un bout de la ficelle contre le nez de la baleine.', 'The teacher held one end of the string against the whale’s nose.'),
      right: say('"Tirez !" cria-t-elle. Du côté de la queue, les enfants ne l’entendaient pas.', '“Pull!” she called. The children down by the tail couldn’t hear her.'),
      end: say('La marée du soir emporta la baleine.', 'The evening tide carried the whale away.'),
      last: say('Le lundi matin, il restait dix-neuf mètres de ficelle accrochés au tableau noir.', 'On Monday morning nineteen metres of string still hung from the blackboard.'),
      mark: say('Pour la queue, il faudrait agrandir la cour. Classe de Kilmoran.', 'We need a bigger playground for the tail. Kilmoran School.'),
    },
    phares: {
      art: 'phare', page: 72,
      jacket: say('Les gardiens ont photographié ce qu’on ne voit pas du rivage. Les légendes sont tirées de leurs journaux de bord.', 'The keepers photographed what you can’t see from shore. The captions come from their logbooks.'),
      left: say('Mercredi. La relève nous a apporté le courrier et six journaux.', 'Wednesday. The relief brought us the post and six newspapers.'),
      right: say('Nous en lisons un par jour, en commençant par le plus vieux. Pour les résultats du football, nous trichons.', 'We read one a day, oldest first. We cheat for the football scores.'),
      end: say('Dernière relève avant l’automatisation.', 'Last relief before automation.'),
      last: say('Le gardien descend l’escalier, le journal du lendemain sous le bras.', 'The keeper comes down the steps with tomorrow’s paper under his arm.'),
      mark: say('Fer doux. Sans vapeur.', 'Cool iron. No steam.'),
    },
    coeur: {
      art: 'signe-lettre', page: 54,
      jacket: say('À Édimbourg, une femme reçoit chaque jeudi une enveloppe vide.', 'Every Thursday, a woman in Edinburgh receives an empty envelope.'),
      left: say('Elle aurait reconnu entre mille sa façon d’écrire le chiffre deux.', 'She’d have known the way he wrote the figure two anywhere.'),
      right: say('Il s’obstinait à lui écrire au numéro douze. Elle avait fini par y emménager.', 'He insisted on addressing his letters to number twelve. In the end she’d moved in.'),
      end: say('Le jeudi suivant, on sonna.', 'The following Thursday the bell rang.'),
      last: say('Il avait gardé toutes les lettres depuis le premier jeudi. Il les lui lut sur le palier.', 'He’d kept every letter since that first Thursday. He read them to her on the landing.'),
      mark: say('Demander la suite. Discrètement.', 'Ask about the sequel. Quietly.'),
    },
  };
}

function readerCard(reader) {
  return el('aside', {}, picture('portrait-' + reader.id), el('div', {}, el('strong', {}, reader.name),
    line(CARDS.find(c => c.id === reader.id).hand)));
}

export function createScenes({ audio, journal, settings }) {
  const shelf = el('nav');
  const book = el('div', { className: 'book', ariaLive: 'polite' });
  const actions = el('footer');
  const dialog = el('dialog', { id: 'scenes' }, shelf, book, actions);
  document.body.append(dialog);

  let timer;
  function later(ms, run) {
    clearTimeout(timer);
    timer = setTimeout(() => { if (dialog.open) run(); }, ms);
  }
  dialog.onclose = () => { if (!dialog.open) clearTimeout(timer); };
  dialog.onclick = e => { if (e.target === dialog) dialog.close(); };

  function start(label, ...covers) {
    clearTimeout(timer);
    dialog.ariaLabel = label;
    shelf.replaceChildren(...covers);
    book.replaceChildren();
  }

  function show(left, right, buttons, dir = 0) {
    clearTimeout(timer);
    const [turned, covered] = dir > 0 ? [...book.children].slice(0, 2).reverse() : book.children;
    const a = el('section', { className: 'page left' }, ...left);
    const b = el('section', { className: 'page right' }, ...right);
    book.replaceChildren(a, b);
    if (dir && turned) {
      audio.hand('page');
      const back = (dir > 0 ? a : b).cloneNode(true);
      back.classList.add('back');
      const leaf = el('div', { className: 'leaf ' + (dir > 0 ? 'fwd' : 'bwd'), inert: true, ariaHidden: true }, turned, back);
      covered.classList.add('covered'); // the old page stays until the leaf lies on it
      covered.inert = covered.ariaHidden = true;
      book.append(covered, leaf);
      Promise.allSettled(leaf.getAnimations().map(anim => anim.finished)).then(() => { covered.remove(); leaf.remove(); });
    }
    actions.replaceChildren(...buttons, action(say('Ranger', 'Put away'), () => dialog.close()));
    if (!dialog.open) dialog.showModal();
    buttons[0].focus();
    return [a, b];
  }

  function step(d) {
    if (!dialog.open) return;
    const all = [...dialog.querySelectorAll('button:enabled')];
    all[(all.indexOf(document.activeElement) + d + all.length) % all.length].focus();
    audio.hand('touch');
  }
  function confirm() {
    if (dialog.open && dialog.contains(document.activeElement)) document.activeElement.click();
  }
  dialog.onkeydown = e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    e.stopPropagation();
    const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1, q: -1, a: -1, z: -1, w: -1, s: 1, d: 1 }[e.key];
    if (d) {
      e.preventDefault();
      step(d);
    } else if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
  };

  function openShelf({ reader, choices = [], returned = [], onLend, date, verb, first }) { // verb: when you only take it with you, and nothing is stamped yet
    const books = shelfBooks();
    const offered = reader ? choices.slice(0, 3) : [];
    const title = id => BOOKS[id].title;
    const covers = Object.keys(BOOKS).map(id => {
      const button = action(picture('livre-' + id), () => pick(id));
      button.value = id;
      button.title = button.ariaLabel = title(id);
      if (offered.some(c => c.book === id)) button.className = 'offer';
      return button;
    });
    start(say('Le rayon', 'Bookshelf'), ...covers);
    pick(offered[0]?.book || (BOOKS[first] && first) || Object.keys(BOOKS)[0]);

    function pick(id) {
      audio.hand('book');
      for (const cover of covers) cover.ariaPressed = String(cover.value === id);
      const choice = offered.find(c => c.book === id);
      const copy = books[id];
      let page = 0;
      let stamped = false;
      function turn(next) {
        const dir = Math.sign(next - page);
        page = next;
        const buttons = [];
        let left, right;
        if (page === 0) {
          left = [picture('livre-' + id, 'jacket')];
          right = [el('h2', {}, title(id)), el('em', {}, id === 'moteurs' ? say('collectif', 'Various authors') : BOOKS[id].author), line(copy.jacket)];
          if (reader) right.push(readerCard(reader));
          buttons.push(action(say('Feuilleter', 'Open book'), () => turn(1)));
        } else {
          const last = page === 2;
          left = [el('small', {}, title(id)), picture(copy.art, 'plate'), line(last ? copy.end : copy.left)];
          right = [line(last ? copy.last : copy.right)];
          if (last && returned.includes(id)) right.push(line(copy.mark, 'pencil'));
          right.push(el('small', {}, last ? say('Fin', 'The end') : String(copy.page + 1)));
          if (last) buttons.push(action(say('Page précédente', 'Previous page'), () => turn(1)));
          else buttons.push(action(say('Dernière page', 'Last page'), () => turn(2)));
          buttons.push(action(say('Couverture', 'Cover'), () => turn(0)));
        }
        if (choice) {
          buttons.push(action(verb || say('Prêter à ', 'Lend to ') + reader.name, () => {
            dialog.close();
            onLend(choice);
          }));
          if (stamped) right.push(el('b', { className: 'imprint' }, date || ROUNDS[0].date));
          else if (!verb) buttons.push(action(say('Tamponner', 'Stamp'), () => {
            stamped = true;
            audio.hand('stamp');
            turn(page);
          }));
        } else if (reader && page === 0) right.push(el('small', {}, say('Consultation sur place', 'Browse only')));
        const [a, b] = show(left, right, buttons, dir);
        a.onclick = () => turn(page ? page - 1 : 1);
        b.onclick = () => turn(page === 2 ? 1 : page + 1);
        if (page === 2 && id === 'canyon' && returned.includes(id)) b.classList.add('dogear');
      }
      turn(0);
    }
  }

  function remember(name, text) {
    if (journal.history.at(-1)?.text !== text) journal.history.push({name, text});
  }

  function read({ choice, done }) {
    const title = say('Le Trois-mâts Marjory', 'The Three-Masted Marjory');
    const chapter = choice === 0;
    const turn = say('Tourner la page', 'Turn the page');
    const back = say('Page précédente', 'Previous page');
    start(title);
    audio.hand('book');

    function spread(words, page, buttons, dir = 0, pose = 'livre') {
      const voice = line(words, 'voice');
      remember('Effie',words);
      const [a, b] = show([picture('effie-fauteuil-' + pose, 'effie'), voice], page, buttons, dir);
      if (buttons.length > 1) a.onclick = buttons[1].onclick;
      b.onclick = buttons[0].onclick;
      return voice;
    }

    function finish(result) {
      return action(say('Marquer la page', 'Mark the page'), () => {
        dialog.close();
        done(result);
      });
    }

    if (chapter) {
      let rushed = false;
      function first(dir = 0) {
        const words = say('Le port de Bristol, par un matin de mai…', 'Bristol harbour, on a May morning…');
        const end = say('…sentait le café jusque sur la passerelle.', '…smelt of coffee all the way up to the bridge.');
        let waited = false;
        const voice = spread(say('Je t’écoute.', 'I’m listening.'), [el('h2', {}, title), line(words), el('small', {}, '1')], [
          action(turn, () => {
            if (!waited && !rushed) {
              rushed = true;
              audio.hand('fold');
              voice.textContent = say('Doucement ! Là, sous mon doigt. Tu as sauté le café.', 'Steady! Here, under my finger. You skipped the coffee.');
              remember('Effie',voice.textContent);
              return;
            }
            spread(say('La mouette, c’est toi qui la fais.', 'You do the gull.'), [
              line(words.slice(0, -1) + ', ' + end.slice(1)), picture('goeland-pose', 'plate'), line(say('Au premier cri de la mouette, le Marjory s’écarta du quai.', 'At the gull’s first cry the Marjory drew away from the quay.')), el('small', {}, '2'),
            ], [finish({ page: 139, waited, rushed }), action(back, () => first(-1))], 1, 'parle');
          }),
        ], dir);
        later(3200, () => {
          waited = true;
          voice.textContent = end;
          remember('Effie',end);
          book.querySelector('.effie').src = artUrl('effie-fauteuil-parle');
        });
      }
      first();
      return;
    }

    const page = [el('h2', {}, say('Le canot à la mer', 'Lower the boat')), el('i', { className: 'match' }), el('small', {}, '140')];
    function uncut() {
      spread(say('L’allumette est encore là.', 'The match is still there.'), page, [
        action(turn, () => {
          audio.hand('fold');
          spread(say('Attends, les pages sont attachées. Le couteau à beurre, là.', 'Wait, the pages are joined. The butter knife, there.'), [...page, line('140–141', 'sound')], [
            action(say('Passer le couteau', 'Pass the knife'), () => {
              audio.hand('put');
              spread(say('Tiens le livre bien à plat.', 'Hold the book flat.'), [...page, el('i', { className: 'knife' })], [
                action(say('Tenir le livre', 'Hold the book'), () => {
                  audio.hand('glass');
                  cut();
                }),
              ], 0, 'livre-2');
            }),
          ], 0, 'parle');
        }),
      ]);
    }
    function cut(dir = 0) {
      spread(say('À toi. Fais la grosse voix.', 'Your turn. Do the deep voice.'), [...page, line(say('Le couteau tinte sur la soucoupe.', 'The knife clinks on the saucer.'), 'sound')], [
        action(turn, () => {
          spread(say('Tiens. Le capitaine a pris ton accent.', 'Well. The captain’s got your accent.'), [
            line(say('"Le canot à la mer !" cria le capitaine. Personne ne bougea.', '“Lower the boat!” cried the captain. Nobody moved.')),
            line(say('Le capitaine avala sa bouchée de pain grillé et répéta son ordre.', 'The captain swallowed his mouthful of toast and gave the order again.')), el('small', {}, '141'),
          ], [finish({ page: 141, cut: true }), action(back, () => cut(-1))], 1, 'parle');
        }),
      ]);
    }
    uncut();
  }

  function record({ choice, done }) {
    const voyage = choice === 0;
    const question = voyage ? say('Ton premier voyage ?', 'Your first crossing?') : say('Tu savais nager ?', 'Could you swim?');
    let chair, arrival, take = 0;
    start(say('La cassette d’Iain', 'Iain’s tape'));

    function tape(words, caption, buttons, rolling = true) {
      remember(words === question ? say('Moi', 'Me') : 'Iain', words);
      const reels = el('div', { className: 'cassette' + (rolling ? ' rolling' : '') },
        el('span', {}, say('Pour la petite', 'For the wee one')), el('i'), el('i'));
      show([picture(rolling ? 'portrait-iain-2' : 'portrait-iain', 'iain'), line(words, 'voice')],
        [el('h2', {}, say('Face A', 'Side A')), reels, line(caption, 'sound')], buttons);
    }

    function stop() {
      audio.hand('switch');
      tape(say('Coupe. Cette fois, attends que je te fasse signe.', 'Stop. This time wait till I give you the nod.'),
        say('Déclic.', 'Click.'), [
          action(say('Attendre son signe', 'Wait for his nod'), () => ready(true)),
        ], false);
    }
    const cut = () => action(say('Couper', 'Stop'), stop);
    function ready(again) {
      const red = action(say('Enregistrer', 'Record'), () => {
        ++take;
        chair = arrival = false;
        audio.hand('switch');
        timetable();
      });
      red.className = 'record';
      tape(again ? say('Là. Vas-y. Tu peux te rapprocher, sans rien dire.', 'Now. Go on. You can come closer. Don’t say a word.') : say('C’est le rouge. Je regarde où ?', 'The red one. Where do I look?'),
        again ? say('Iain hoche la tête.', 'Iain nods.') : say('La pluie contre la vitre.', 'Rain against the window.'), [red], false);
    }

    function timetable() {
      const buttons = [];
      if (!chair) buttons.push(action(say('Rapprocher la chaise', 'Pull up a chair'), () => {
        chair = true;
        audio.hand('lie');
        timetable();
      }));
      buttons.push(action(question, ask), cut());
      const departure = say('Départ de Lossay à huit heures dix.', 'Departing Lossay at ten past eight.');
      const voice = arrival ? join(departure, say(' Arrivée à neuf heures vingt. Coupe, tu veux ?', ' Arriving at twenty past nine. Can you stop it?')) : departure;
      tape(voice, chair ? say('La chaise racle le sol.', 'The chair scrapes the floor.') : say('Déclic.', 'Click.'), buttons);
      if (!arrival) later(3600, () => {
        arrival = true;
        timetable();
      });
    }

    function ask() {
      tape(question, say('Iain prend son souffle.', 'Iain draws breath.'), [cut()]);
      later(1600, () => {
        const reply = voyage
          ? say('Papa avait dit qu’on dormirait à bord. J’avais déjà mon pyjama sous mon pantalon en quittant la maison.', 'Dad said we’d sleep aboard. I had my pyjamas on under my trousers before we even left the house.')
          : say('À neuf ans, oui. À huit ans, je le croyais, mais j’avais pied. Ma sœur déplaçait la corde à chaque marée, tout doucement.', 'At nine, aye. At eight I thought I could, but my feet touched the bottom. My sister moved the rope a wee bit every tide.');
        tape(reply, say('Glasgow, pour le soir', 'Glasgow, for bedtime'), [
          action(say('Garder cette prise', 'Keep this take'), () => {
            audio.hand('switch');
            dialog.close();
            done({ chair, arrival, take, voyage });
          }), action(say('Recommencer', 'Try again'), stop),
        ]);
      });
    }
    ready(false);
  }

  function listen() {
    const {chair, arrival} = journal.readings.iain;
    start(say('La cassette d’Iain', 'Iain’s tape'));
    const repeat = action(say('Rembobiner', 'Rewind'), () => {
      audio.hand('window',{rate:1.55});
      play();
    });
    // Read at your own pace, or at the pace of the tape
    function beat(ms, run) {
      if (!settings.manual) return later(ms, run);
      const go = action(say('Suite', 'Next'), () => {
        go.remove();
        repeat.focus();
        run();
      });
      actions.prepend(go);
      go.focus();
    }
    function play() {
      const caption = line(say('Déclic.', 'Click.'), 'sound');
      const reels = el('div', {className:'cassette rolling'},
        el('span',{},say('Pour Papi', 'For Granda')),el('i'),el('i'));
      const voice = line(say('Écoute bien le début.', 'Listen to the start.'), 'voice');
      show([picture('portrait-iain-2','iain'),voice],
        [el('h2',{},say('Face B', 'Side B')), reels, caption], [repeat]);
      audio.hand('switch');
      later(540, () => {
        if (chair) audio.hand('lie');
        caption.textContent = chair ? say('Une chaise racle le plancher.', 'A chair scrapes across the floor.')
          : say('"Départ de Lossay à huit heures dix."', '“Departing Lossay at ten past eight.”');
        const side = say('Face B', 'Side B');
        remember(side, caption.textContent);
        beat(arrival ? 3200 : 1850, () => {
          if (chair) audio.hand('lie',{rate:1.48});
          caption.textContent = chair ? say('Le même grincement, un peu plus aigu.', 'The same creak, a little higher.')
            : say('"Prochain départ pour chez Papi, tout de suite."', '“Next sailing to Granda’s, right now.”');
          voice.textContent = chair ? say('Elle a traîné sa petite chaise jusqu’à la poste. Pour la suite.', 'She dragged her wee chair all the way to the post office. For the next bit.')
            : say('Elle est montée dans le panier à linge. Elle attend qu’on largue les amarres.', 'She climbed into the washing basket. Waiting for us to cast off.');
          remember(side, caption.textContent);
          remember('Iain', voice.textContent);
          journal.listened = true;
          later(2600, () => { reels.classList.remove('rolling'); audio.hand('switch'); });
        });
      });
    }
    play();
  }

  return { dialog, openShelf, read, record, listen, step, confirm };
}
