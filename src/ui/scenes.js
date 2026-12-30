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
      jacket: say('La route de Mourmansk, tracée à l’encre sur les cartes et au crayon sur les murs du poste.', 'The Murmansk run, in ink on the charts and in pencil on the mess walls.'),
      left: say('Le photographe avait demandé qu’on se tourne vers lui.', 'The photographer asked the men to face him.'),
      right: say('Un seul homme continua de regarder la mer. C’était son quart.', 'One man kept his eyes on the water. It was his watch.'),
      end: say('On rapporta la carte à terre.', 'They took the chart ashore.'),
      last: say('Il fallut repeindre le poste deux fois pour faire disparaître la route.', 'It took two coats of paint to get the route off the wall.'),
      mark: say('Papa, de dos, p. 63. Regarde les oreilles.', 'Dad, back to camera, p. 63. Look at the ears.'),
    },
    harengs: {
      art: 'van-hareng', page: 28,
      jacket: say('De port en port, les filles suivent le banc de harengs. Les photographes suivent les filles.', 'The girls follow the shoals from port to port. The photographers follow the girls.'),
      left: say('Les trois femmes de gauche viennent des îles.', 'The three women on the left are from the islands.'),
      right: say('Le temps de poser, elles auraient vidé un demi-baril.', 'They could have gutted half a barrel in the time it took to pose.'),
      end: say('À Noël, les mains étaient enfin guéries.', 'By Christmas their hands had healed.'),
      last: say('En janvier, on les appelait déjà pour juin.', 'In January the letters came asking them back for June.'),
      mark: say('La troisième à gauche. Ma grand-mère.', 'Third from the left. My granny.'),
    },
    moteurs: {
      art: 'objet-cle', page: 46,
      jacket: say('Les pannes les plus courantes, en douze planches détachables.', 'The most common faults, in twelve pull-out diagrams.'),
      left: say('Planche VII. L’injecteur démonté.', 'Plate VII. The injector in pieces.'),
      right: say('Disposez chaque pièce sur un linge blanc, dans l’ordre du démontage.', 'Lay the parts on a white cloth in the order you removed them.'),
      end: say('En cas de doute, consulter la planche VII.', 'If in doubt, refer to plate VII.'),
      last: say('Pour obtenir une planche de rechange, écrire à l’éditeur.', 'For a replacement diagram, write to the publisher.'),
      mark: say('La planche est chez ma fille. La tache était déjà là.', 'My daughter has the diagram. The stain was there already.'),
    },
    abilene: {
      art: 'vache-brune', page: 84,
      jacket: say('Trois mille bêtes. Deux rivières en crue. À Abilene, un train de marchandises attend.', 'Three thousand head of cattle. Two rivers in flood. A freight train waits at Abilene.'),
      left: say('Cent douze bêtes vendues au fort. Soixante-seize emportées par la rivière.', 'A hundred and twelve sold at the fort. Seventy-six swept away in the river.'),
      right: say('Sur l’autre rive, une génisse rousse regardait partir le troupeau.', 'Across the river a red heifer stood watching the herd go.'),
      end: say('À Abilene, le commis compta deux mille huit cent onze têtes.', 'At Abilene the clerk counted two thousand eight hundred and eleven head.'),
      last: say('Il mouilla la pointe de son crayon et tira un trait sous le compte.', 'He licked the tip of his pencil and ruled a line under the total.'),
      mark: say('2 811 + 112 + 76 = 2 999. Et la rousse ?', '2,811 + 112 + 76 = 2,999. What about the red one?'),
    },
    canyon: {
      art: 'objet-sifflet', page: 36,
      jacket: say('Sept hommes descendent dans le canyon. À la nuit, un garçon siffle encore son cheval.', 'Seven men ride into the canyon. At nightfall a boy is still whistling for his horse.'),
      left: say('Le garçon siffla deux fois, comme pour le faire venir à l’auge.', 'The boy whistled twice, the way he did at feeding time.'),
      right: say('Le canyon lui rendit quatre coups de sifflet. Puis plus rien.', 'Four whistles came back from the canyon. Then nothing.'),
      end: say('Le garçon remit le licol à son clou.', 'The boy hung the halter back on its nail.'),
      last: say('Le cheval poussa la porte de la cuisine.', 'The horse nudged the kitchen door open.'),
      mark: say('Pour le prochain qui voudra savoir.', 'For the next one who wants to know.'),
    },
    roses: {
      art: 'aubepine', page: 14,
      jacket: say('Un calendrier de taille pour les jardins exposés au vent.', 'A pruning calendar for gardens exposed to the wind.'),
      left: say('En bord de mer, attendez la fin de mars.', 'On the coast, wait until late March.'),
      right: say('Choisissez un œil tourné vers l’extérieur du buisson.', 'Choose a bud facing outwards.'),
      end: say('Essuyez les lames du sécateur.', 'Wipe the blades of the secateurs.'),
      last: say('Une poche profonde cousue au tablier vous évitera de les chercher dans l’herbe.', 'A deep apron pocket will save you hunting for them in the grass.'),
      mark: say('Fin mars. Elle avait raison.', 'Late March. She was right.'),
    },
    baleine: {
      art: 'objet-coquillage', page: 18,
      jacket: say('Tout le bourg s’est levé avant le jour. Il y a quelque chose de plus gros que le ferry sur la plage.', 'The whole town is up before dawn. Something bigger than the ferry is on the beach.'),
      left: say('La maîtresse tenait le bout de la ficelle.', 'The teacher held one end of the string.'),
      right: say('Elle cria de tirer. À l’autre bout, on ne l’entendait pas.', 'She called out to pull. Nobody at the other end could hear her.'),
      end: say('La marée du soir emporta la baleine.', 'The evening tide carried the whale away.'),
      last: say('Le lundi, sur le tableau noir, il restait dix-neuf mètres de ficelle.', 'On Monday nineteen metres of string still hung from the blackboard.'),
      mark: say('Il nous manque la queue. Classe de Kilmoran.', 'We’re short of the tail. Kilmoran School.'),
    },
    phares: {
      art: 'phare', page: 72,
      jacket: say('Les gardiens ont photographié ce qu’on ne voit jamais du rivage.', 'The keepers took photographs of the things you never see from shore.'),
      left: say('Mercredi. La relève apporte le courrier et six journaux.', 'Wednesday. The relief brings the post and six papers.'),
      right: say('Nous en lisons un par jour, dans l’ordre. Le dimanche, nous savons déjà qui a gagné.', 'We read one a day, in order. By Sunday we already know who won.'),
      end: say('Dernière relève avant l’automatisation.', 'Last relief before automation.'),
      last: say('Sur la photographie, le gardien descend avec le journal du lendemain sous le bras.', 'In the photograph the keeper is coming down with tomorrow’s paper under his arm.'),
      mark: say('Fer doux. Sans vapeur.', 'Cool iron. No steam.'),
    },
    coeur: {
      art: 'signe-lettre', page: 54,
      jacket: say('Tous les jeudis, à la même heure, une enveloppe vide arrive à Édimbourg.', 'Every Thursday at the same hour an empty envelope arrives in Edinburgh.'),
      left: say('Elle reconnut son écriture au premier coup d’œil.', 'She knew his hand at once.'),
      right: say('Il se trompait toujours de numéro. Elle avait fini par déménager au douze.', 'He always got the number wrong. In the end she moved to number twelve.'),
      end: say('Le jeudi suivant, on sonna.', 'The following Thursday the bell rang.'),
      last: say('Il avait gardé toutes les lettres. Il les lui lut sur le palier.', 'He had kept all the letters. He read them to her on the landing.'),
      mark: say('Demander la suite. Discrètement.', 'Ask about the sequel. Quietly.'),
    },
  };
}

function readerCard(reader) {
  const hint = {
    una: 'Whatever Calum brings back. Leave the folded corner as it is.',
    calum: 'Westerns. Read the last two pages first. The horse has to get home.',
    effie: 'Sea stories in large print. I was saving the Marjory for January. She made me open the van again.',
    iain: 'Sea battles, with maps. Hide the pencils when he comes by. He drew the sinking of the Bismarck on my oilcloth.',
  };
  return el('aside', {}, picture('portrait-' + reader.id), el('div', {}, el('strong', {}, reader.name),
    line(say(CARDS.find(c => c.id === reader.id).hand, hint[reader.id]))));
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
    const previous = book.children[dir > 0 ? 1 : 0];
    const a = el('section', { className: 'page left' }, ...left);
    const b = el('section', { className: 'page right' }, ...right);
    book.replaceChildren(a, b);
    if (dir && previous) {
      audio.hand('page');
      const back = (dir > 0 ? a : b).cloneNode(true);
      back.classList.add('back');
      const leaf = el('div', { className: 'leaf ' + (dir > 0 ? 'fwd' : 'bwd'), inert: true, ariaHidden: true }, previous, back);
      book.append(leaf);
      Promise.allSettled(leaf.getAnimations().map(anim => anim.finished)).then(() => leaf.remove());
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

  function openShelf({ reader, choices = [], returned = [], onLend, date, verb }) { // verb: when you only take it with you, and nothing is stamped yet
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
    pick(offered[0]?.book || Object.keys(BOOKS)[0]);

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
    const title = say('Le Trois-mâts Marjory', 'The Barque Marjory');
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
              line(words + end.slice(1)), picture('goeland-pose', 'plate'), line(say('Une mouette cria. Le Marjory quitta le quai.', 'A gull cried. The Marjory slipped her moorings.')), el('small', {}, '2'),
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
          spread(say('Attends, les pages sont attachées. Le couteau à beurre, là.', 'Wait, the pages are joined. The butter knife, there.'), [...page, line(say('140 · 141', '140 · 141'), 'sound')], [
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
            line(say('« À la mer ! » cria le capitaine. Personne ne bougea.', '“Lower away!” cried the captain. Nobody moved.')),
            line(say('Il avait encore la bouche pleine de pain grillé.', 'His mouth was still full of toast.')), el('small', {}, '141'),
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
          : say('À neuf ans, oui. À huit ans, j’avais pied. Ma sœur déplaçait la corde à chaque marée, tout doucement.', 'At nine, aye. At eight I could touch the bottom. My sister moved the rope a wee bit every tide.');
        tape(reply, say('Glasgow · pour le soir', 'Glasgow · for bedtime'), [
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
          : say('« Départ de Lossay à huit heures dix. »', '“Departing Lossay at ten past eight.”');
        const side = say('Face B', 'Side B');
        remember(side, caption.textContent);
        beat(arrival ? 3200 : 1850, () => {
          if (chair) audio.hand('lie',{rate:1.48});
          caption.textContent = chair ? say('Le même grincement, un peu plus aigu.', 'The same creak, a little higher.')
            : say('« Prochain départ pour chez Papi, tout de suite. »', '“Next sailing to Granda’s, right now.”');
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
