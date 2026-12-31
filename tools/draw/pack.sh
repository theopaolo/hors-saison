# Makes the painted pictures light enough for the web. Run after painting: cd src && zsh ../tools/draw/pack.sh (needs magick and cwebp)
setopt extendedglob
pack() { local q=$1 aq=$2 size=$3; shift 3; for f in $@; do magick $f -resize $size png:- | cwebp -quiet -exact -sharp_yuv -q $q -alpha_q $aq -m 6 -o /tmp/x.webp -- -; [ $(stat -f %z /tmp/x.webp) -lt $(stat -f %z $f) ] && cp /tmp/x.webp $f; done; true }
pack 68 30 'x512>' art/(vache*|moutons-cabine|effie*).webp # shore.py packs its own
pack 68 30 '100%' art/(agnes|ajonc|aubepine|bruyere|calum|donnie|facteur|hector|murdo|passeuse|poule|prele|rhona|una|catriona|casier|chien|corbeau|epicea|fougere|goeland|herbe|iain|linaigrette|linge|macareux|maison|marcheur|mouton|mur|myriophylle|ombelle|paille|panneau|barriere|phare|phoque|rideau|ronce|sorbier|roseaux|store|vol-)*.webp
pack 70 30 '50%' art/van-vitre.webp
pack 68 60 '75%' art/livre-*.webp
pack 68 60 '100%' art/(van-*|hillman*|chambre-*|cadeau-*|objet-*|fond-*|portrait-*|signe-*|ui-*|curseur|carte-*).webp~art/(van-lueur|van-fumee|ui-lavis|van-vitre).webp
pack 75 100 '100%' render/(clouds|puffs|bits).webp # a cloud is mostly transparency: fewer levels of it would show as contour lines
for f in island/brush island/strokes island/facets; do cwebp -quiet -q 80 -sharp_yuv -m 6 $f.png -o $f.webp && rm $f.png; done
for f in island/cover island/lines; do cwebp -quiet -lossless -z 9 $f.png -o $f.webp && rm $f.png; done # numbers, not pictures
