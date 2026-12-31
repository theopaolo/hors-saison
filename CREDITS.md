# Credits

The island comes from the holiday memories and photographs of Theo.

## Made with AI

Hors-saison is made with generative AI. The models are Claude Opus 5.6, GPT Astra 6.3, Mistral 5 and Gemini Neon. They were used for:

- the code
- the drawings, which the programs in `tools/draw` paint one by one
- the music, note by note in `tools/sound/score.py`
- the texts, in French and in English
- the film, shot in the game by `tools/trailer`

The commits only name Claude Opus 5.6. They do not record what each of the other three models did.

People recorded the instruments, the sounds and the voice listed below.

## Music

The score of Hors-saison was written for the game with AI. The notes are in `tools/sound/score.py`, with the main tune in ABC notation at the top. What the radio of the van plays and the cassettes are in `tools/sound/score_tapes.py`. One of them is the cradle song of Johannes Brahms, opus 49 no. 4 (1868), which is in the public domain.

The instruments are real recordings, note by note, from two libraries given to the public domain. Licence of every file below: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

- **VCSL**, the Versilian Community Sample Library, Versilian Studios LLC and contributors: https://github.com/sgossner/VCSL
- **VSCO 2 Community Edition**, recorded by Sam Gossner and Simon Dalzell, cut by Elan Hickler / Soundemote, Versilian Studios LLC: https://github.com/sgossner/VSCO-2-CE

| In the score | What was recorded | Library | Folder |
| --- | --- | --- | --- |
| felt piano | Knight upright piano, two dynamics, and the noise of its keys coming back | VCSL | `Chordophones/Zithers/Upright Piano, Knight` (`Sustains`, `Releases`) |
| small harp | folk harp, two dynamics | VCSL | `Chordophones/Composite Chordophones/Folk Harp` |
| dulcimer | strumstick, plucked by finger | VCSL | `Chordophones/Composite Chordophones/Strumstick/Finger` |
| psaltery | bowed psaltery, plucked and bowed | VCSL | `Chordophones/Zithers/Psaltery, Bowed and Plucked` (`Pluck`, `LongBow`) |
| the lamp | hand chimes | VCSL | `Idiophones/Struck Idiophones/Hand Chimes` |
| Effie's music box | kalimba, Kenya | VCSL | `Idiophones/Plucked Idiophones/Kalimba, Kenya` |
| reed | Hohner Super 64 chromatic harmonica | VCSL | `Aerophones/Free Aerophones/Harmonica-Hohner-Super64/Sustains/Normal` |
| whistle | baroque tenor recorder | VCSL | `Aerophones/Edge-blown Aerophones/Baroque Tenor Recorder/Sustain` |
| cello and low drones | solo double bass, soft bow, no vibrato, played high on the neck | VSCO 2 CE | `Strings/Solo Contrabass/SusNV` |
| plucked bass | solo double bass | VSCO 2 CE | `Strings/Solo Contrabass/Pizz` |
| viola | solo violin, tuned down | VSCO 2 CE | `Strings/Solo Violin/Arco Vib` |

The exact files are chosen by the patterns in `BAND`, at the top of `tools/sound/score_band.py`. The room, a small stone chapel, is computed in the same file.

## Sounds

Everything here is CC0 or in the public domain, as marked on the page of each recording.
`tools/sound/sources.json` has the exact file names, `tools/sound/fetch.py` downloads them, `van.py`, `place.py`, `alive.py`, `foley.py` and `shore.py` cut them.
The USC recordings (the gold tapes, the Red Library and the SSE Library) are the old effects library of the USC film school and Sunset Editorial. The field recordings come from radio aporee.

| Recording | By | Licence | Source |
| --- | --- | --- | --- |
| G14-16-Old Truck with Sputtering Idle | USC Cinema / Sunset Editorial collection | CC0 1.0 | [GOLD_TAPE_14_Trucks](https://archive.org/details/GOLD_TAPE_14_Trucks) |
| G31-14-Car Door | USC Cinema / Sunset Editorial collection | CC0 1.0 | [GOLD_TAPE_31_Doors](https://archive.org/details/GOLD_TAPE_31_Doors) |
| G31-26-Squeaky Car Window and Door | USC Cinema / Sunset Editorial collection | CC0 1.0 | [GOLD_TAPE_31_Doors](https://archive.org/details/GOLD_TAPE_31_Doors) |
| G31-44-Car Door Opening Twice | USC Cinema / Sunset Editorial collection | CC0 1.0 | [GOLD_TAPE_31_Doors](https://archive.org/details/GOLD_TAPE_31_Doors) |
| G53-16-Water Drip | USC Cinema / Sunset Editorial collection | CC0 1.0 | [GOLD_TAPE_53_54_Water](https://archive.org/details/GOLD_TAPE_53_54_Water) |
| G54-04-Pier Lap | USC Cinema / Sunset Editorial collection | CC0 1.0 | [GOLD_TAPE_53_54_Water](https://archive.org/details/GOLD_TAPE_53_54_Water) |
| Greatstone, Kent, UK - Gulls On A Windy Day | radio aporee contributor | Public domain | [aporee_12919_15140](https://archive.org/details/aporee_12919_15140) |
| Prainha, Ceará, Brazil - Walking on the beach Prainha | Marina Mapurunga | Public domain | [aporee_15214_17747](https://archive.org/details/aporee_15214_17747) |
| Suchy Las, road surrounding the landfill site - raven passing | maciej janasik | Public domain | [aporee_16619_19308](https://archive.org/details/aporee_16619_19308) |
| Anglers Country Park, Wakefield, West Yorkshire WF4 2EB, UK - Reservoir Geese | RorySmith | Public domain | [aporee_26858_30968](https://archive.org/details/aporee_26858_30968) |
| Dartington, Devon, UK - soundcamp2015dartington river wood pigeon | TonyW | Public domain | [aporee_27782_32015](https://archive.org/details/aporee_27782_32015) |
| 50440 Digulleville, France - Wind thru window van | Nicolas Germain | Public domain | [aporee_30689_35295](https://archive.org/details/aporee_30689_35295) |
| Hornby Island, BC, Canada - Ravens | Matt Rogalsky | Public domain | [aporee_32986_37899](https://archive.org/details/aporee_32986_37899) |
| Trégastel, France - Sea, Wind & Rain | Yponomeutaneko ! | Public domain | [aporee_34700_39896](https://archive.org/details/aporee_34700_39896) |
| Fen Covert, Halesworth IP19 9NF, UK - Tawny owl in the darkening wood | Peter Cusack | Public domain | [aporee_40802_46577](https://archive.org/details/aporee_40802_46577) |
| Flughafenstraße 3A, 27809 Lemwerder, Germany - Old marine diesel engine | Benjamin Trimoreau | Public domain | [aporee_41147_46957](https://archive.org/details/aporee_41147_46957) |
| Hovedgade 1L, 3730 Nexø, Denmark - Flying oystercatcher | Benjamin Trimoreau | Public domain | [aporee_41244_47060](https://archive.org/details/aporee_41244_47060) |
| Trachilos, Crete, wind in electric wires | alas23/sala | Public domain | [aporee_44454_50543](https://archive.org/details/aporee_44454_50543) |
| Small waves by the sea | locationsoundlondon | Public domain | [aporee_47382_53838](https://archive.org/details/aporee_47382_53838) |
| Konsul-Smidt-Straße 8T, 28217 Bremen, Germany - Jangling masts | bradley.davies90 | Public domain | [aporee_50172_57246](https://archive.org/details/aporee_50172_57246) |
| Unnamed Road, 5291 Miren, Slovenia - Pine forest in the wind | Bojan Marusic | Public domain | [aporee_51715_59066](https://archive.org/details/aporee_51715_59066) |
| Chickens Chatting, Bredenbury, Herefordshire, UK - On The Farm | david.j.pitt | Public domain | [aporee_52839_60371](https://archive.org/details/aporee_52839_60371) |
| Inside a shop at Great Malvern Worcestershire, UK - Inside a Shop | david.j.pitt | Public domain | [aporee_52846_60378](https://archive.org/details/aporee_52846_60378) |
| Walking on Shingle, Thorpeness, Suffolk, UK - Shingle | david.j.pitt | Public domain | [aporee_53891_61612](https://archive.org/details/aporee_53891_61612) |
| 2am King St, Aldeburgh, Suffolk, UK - Gulls | david.j.pitt | Public domain | [aporee_53971_61695](https://archive.org/details/aporee_53971_61695) |
| Arivaca Desert (Arizona) - Cows’ choir around a pound in the desert | Felix BLUME | Public domain | [aporee_54279_62059](https://archive.org/details/aporee_54279_62059) |
| Pilis, Lithuania, tawny owl | alas23/sala | Public domain | [aporee_54348_62170](https://archive.org/details/aporee_54348_62170) |
| Shap, UK - Moaning wind | Justin Bennett | Public domain | [aporee_55329_63227](https://archive.org/details/aporee_55329_63227) |
| Wooden gate creaks, strong winds, Westwood Marsh, 8J3Q+2H Halesworth, UK - Creaking wooden gate in strong wind, beautiful sunset | Peter Cusack | Public domain | [aporee_55554_63501](https://archive.org/details/aporee_55554_63501) |
| 48 Rue Dinetard, 31500 Toulouse, France - grazing sheep | kaoss012 | Public domain | [aporee_56389_64494](https://archive.org/details/aporee_56389_64494) |
| Grey seal cries with sea and peopleGreat Yarmouth, UK - Grey seal cries with sea and people | Peter Cusack | Public domain | [aporee_58972_67674](https://archive.org/details/aporee_58972_67674) |
| Footsteps in the damp sandy gravel of the St Magnikirche precinct, Hinter d. Magnikirche 6, 38100 Braunschweig, Germany - Footsteps in the damp sandy gravel of the St Magnikirche precinct | Peter Cusack | Public domain | [aporee_59302_68062](https://archive.org/details/aporee_59302_68062) |
| Colonel's House (west side), Kłodzko, Poland - 937 distant dog barking | Piotrek Zyla | Public domain | [aporee_60406_69378](https://archive.org/details/aporee_60406_69378) |
| North Berwick, UK - windy windy waves | woodyZ | Public domain | [aporee_61182_70377](https://archive.org/details/aporee_61182_70377) |
| Wind gusts through heather and bilberry bushes on the Snake Pass and planes roar overheadGlossop, UK - Wind gusts through heather and bilberry bushes on the Snake Pass and planes roar overhead | Peter Cusack | Public domain | [aporee_61675_70932](https://archive.org/details/aporee_61675_70932) |
| Jetty in Harbour, Sjøgata 41, 9008 Tromsø / Romsa, North Norway / Sápmi - Creaking Jetty | anguscarlyle | Public domain | [aporee_64136_73985](https://archive.org/details/aporee_64136_73985) |
| Hamna, Romsa / Tromsø, North Norway / Sápmi - Walking on pebbles and rocks | anguscarlyle | Public domain | [aporee_65137_75231](https://archive.org/details/aporee_65137_75231) |
| 42 Mt Zero Rd, Halls Gap VIC 3381, Australia - Rain on a tin roof of old shed | Duane Null | Public domain | [aporee_66172_76498](https://archive.org/details/aporee_66172_76498) |
| Winter walk - my steps on frosty grass and icy patchesHalesworth, UK - Winter walk - my steps on frosty grass and icy patches | Peter Cusack | Public domain | [aporee_66363_76730](https://archive.org/details/aporee_66363_76730) |
| C. Aranda, 20, 30540 Blanca, Murcia, Spain - pot boiling on stove | The LFTT Library | Public domain | [aporee_66389_76758](https://archive.org/details/aporee_66389_76758) |
| Navidale, Helmsdale, Scotland, UK - Navidale Evening | Simon Opit | Public domain | [aporee_66848_77326](https://archive.org/details/aporee_66848_77326) |
| Fen Covert beside the woodland pool, audio stream April 17/18 2021, 7JW5+PF Halesworth, UK - Mallard ducks in the pool | Peter Cusack | Public domain | [aporee_66878_77373](https://archive.org/details/aporee_66878_77373) |
| Sheep grazing amongst the solar panelsAhrensfelde, Germany - Sheep grazing amongst the solar panels | Peter Cusack | Public domain | [aporee_67672_78333](https://archive.org/details/aporee_67672_78333) |
| Argyll and Bute, Scotland, United Kingdom - Port Ban Beach | woodyZ | Public domain | [aporee_71808_83867](https://archive.org/details/aporee_71808_83867) |
| Petersburg Borough, Alaska, United States - Least Sandpipers Feeding | isaiahbowenkarlyn | Public domain | [aporee_72026_84111](https://archive.org/details/aporee_72026_84111) |
| CHAINMvmt, CU_Chains, Rustling, On Wood | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| COMCam, CU_Sitacon ST 3, Vintage Camera, Click | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| DOORWood, CU_Shop, Open, Close, Bells Jingle | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| DRWRWood_Drawer, Antique, Open, Close | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| FOLYProp, MCU_Thermos, Open, Close | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| FOLYProp, CU_Ink Stamp, Stamping | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| FEETHmn_Footsteps, On Wood, Simulated | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| FEETHmn-MCU_Footsteps, On Grass | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| FEETHmn, CU_Cold Puddle, Splashes | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| FEETHmn, CU_Footsteps, Leaves | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| FEETHmn, CU_Footsteps, Rocky Surface | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| FEETHmn, MCU_Footsteps On Concrete | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| MECHLtch, MCU_Jewerly Box, Unlatch, Latch | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| MECHRtch, CU_Wrench | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| METLFric, CU_Valve Squeaks | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| OBJBag, CU_Paper, Rummage Through | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| OBJBag, CU_Paper, Fold, Unfold | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| OBJBook_Book, Page, Turn 01 | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| OBJBook_Book, Page, Turn 02 | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| OBJBook_Book, Page, Turn 03 | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| OBJBook_Book, Page, Turn 04 | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| OBJBook_Book, Page, Turn 05 | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| OBJBook_Book, Page, Turn 06 | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| OBJBook_Comic Book, Drop to Floor | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| OBJBook, CU_Magazine, Page Flip | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| OBJCont, CU_Box, Cardboard, Lift Flaps, Close, Open, Slow, Fast | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| OBJCont, CU_Lunchbox, Metal, Open, Close | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| OBJFash, CU_Jacket, Put On, Zip, Unzip, Take Off | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| OBJFurn, CU_Chair, Couch, Sit Down | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| OBJWrite_Pencil, Writing | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| RAINClth-CU_On Umbrella | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| WATRFoun-CU_Huge, Sprays, Splashes, Distant Traffic | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| FEETHmn-CU_Footsteps, Snow, Crunchy | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| FEETHmn-MCU_Running, Rocky Road | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| COMRadio_Tuning, AM Radio | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| RAINGlas-CU_On Car Roof | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| RAIN, CU_Heavy | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| RUBRFric-MCU_Rubber Squeaking | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| VEHInt, CU_Truck, Driving, Speeding | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| VEHMech, CU_Windshield Wipers, Interior | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| WOODImpt, CU_Sticks, Popsicle, Drop | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| WOODImpt, CU_Board Hits | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| CLOTHFlp, CU_Flag, Large, Flapping | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| METLImpt, CU_Back Porch Railing Hit 01 | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| METLImpt, CU_Back Porch Railing Hit 02 | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| ANMLDog, CU_Large Dog, Barking | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| WATRSplsh, CU_Water, Splash, Small | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| WINGBird, MCU_Pigeon, Flap Away, Simulated | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| roundthesofa_01_gaskell_64kb | LibriVox, Elizabeth Gaskell | Public domain | [roundthesofa_nb_librivox](https://archive.org/details/roundthesofa_nb_librivox) |
| Dartington, Devon, UK - soundcamp2015dartington wren | TonyW | Public domain | [aporee_27784_32017](https://archive.org/details/aporee_27784_32017) |
| Linden, Randburg, 2195, South Africa - My Purring Cat | Neville Smithers | Public domain | [aporee_32981_37894](https://archive.org/details/aporee_32981_37894) |
| WP9R+W4 Ajaccio, France - the mooring rope. | kaoss012 | Public domain | [aporee_61199_70394](https://archive.org/details/aporee_61199_70394) |
| Zbrudzewo, Poland - bales of hay covered with tarpaulin | maciej janasik | Public domain | [aporee_66248_76597](https://archive.org/details/aporee_66248_76597) |
| Ladysmith Road, Edinburgh EH9 3EU, UK - Tin can in the street | Simon Opit | Public domain | [aporee_66840_77317](https://archive.org/details/aporee_66840_77317) |
| Kylestrome, Lairg, Scotland, UK - Kylesku Ambience | Simon Opit | Public domain | [aporee_66847_77325](https://archive.org/details/aporee_66847_77325) |
| Watermolenweg 2, 7481 VL Haaksbergen, Nederland - Woodstove, quiet and gentle | Jillis Molenaar | Public domain | [aporee_67305_77870](https://archive.org/details/aporee_67305_77870) |
| Caminho do Porto da Lage, Pitões das Junias, Portugal - Mountain Stream: Water Between Stones | Tiago CarvE | Public domain | [aporee_69234_80476](https://archive.org/details/aporee_69234_80476) |
| R23-02-Creaky Wooden Floor 2 | USC Cinema / Sunset Editorial collection | CC0 1.0 | [Red_Library_Creaks](https://archive.org/details/Red_Library_Creaks) |
| R30-22-Wood Door Hardware Variety | USC Cinema / Sunset Editorial collection | CC0 1.0 | [Red_Library_Doors](https://archive.org/details/Red_Library_Doors) |
| R10-09-Heavy Boots on Wooden Floor | USC Cinema / Sunset Editorial collection | CC0 1.0 | [Red_Library_Footsteps_1](https://archive.org/details/Red_Library_Footsteps_1) |
| R10-31-Walking in Water | USC Cinema / Sunset Editorial collection | CC0 1.0 | [Red_Library_Footsteps_2](https://archive.org/details/Red_Library_Footsteps_2) |
| DOORWood_Wooden door opens and closes | USC Cinema / Sunset Editorial collection | CC0 1.0 | [SSE_Library_DOORS](https://archive.org/details/SSE_Library_DOORS) |
| CLOCKTick-CU_Clocks, Ticking, Slowly | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| FOLYProp, CU_Seashell, Clatter 01 | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| FOLYProp, CU_Seashell, Clatter 05 | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |
| FOLYProp, CU_Seashell, Clatter 07 | Nicholas A. Judy | CC0 1.0 | [designers-choice-complete](https://archive.org/details/designers-choice-complete) |

Made from nothing: the exhaust pipe of the van and of the post van, the horn, the gearbox, the ticking of the hot engine, the slipping belt, the tubes of the cattle grid, the tin roof under the feet of the gulls, the lamp of the lighthouse, the thud of the boots, the seat springs, the tea being poured.

## Fonts

| Font | By | Licence | Source |
| --- | --- | --- | --- |
| Cabin, roman and italic | The Cabin Project Authors, 2018 | [SIL OFL 1.1](src/fonts/cabin-OFL.txt) | [impallari/Cabin](https://github.com/impallari/Cabin) |
| Reenie Beanie | James Grieshaber, Typeco, 2010 | [SIL OFL 1.1](src/fonts/reenie-beanie-OFL.txt) | [Google Fonts](https://fonts.google.com/specimen/Reenie+Beanie) |

## Code

The 3D is drawn with [three.js](https://threejs.org), under the MIT licence.

The build copies these three licences into `licences/`, next to the game. `vite.config.js` has the list.
