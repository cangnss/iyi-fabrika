#!/bin/sh
# Makes the demo for GitHub Pages in docs/ out of the pages of the running
# site: run ./start.sh first. demo.js stands in for the server there.
#
#     demo/build.sh
cd "$(dirname "$0")/.." || exit 1
SITE=http://127.0.0.1:${PORT:-3000}
curl -sf -o /dev/null "$SITE/" || { echo "Site çalışmıyor. Önce: ./start.sh"; exit 1; }
FIRST=$(curl -s "$SITE/makineler" | sed -n 's/.*data-id="\([0-9][0-9]*\)".*/\1/p' | head -1)
[ -n "$FIRST" ] || { echo "Sitede hiç makine yok. Önce bir makine ekle."; exit 1; }

NOTE='<p class="demo">Bu bir demo: sunucu yok, veriyi tarayıcın üretiyor ve eklediğin makineleri yalnızca sen görürsün. Gerçeğinde veri Modbus ve MQTT ile gelir. <a href="https:\/\/github.com\/cangnss\/iyi-fabrika">Kaynak kodu<\/a><\/p>'
page() { # PATH FILE
  curl -sf "$SITE$1" |
    sed -e 's/<input[^>]*name="authenticity_token"[^>]*>//' \
      -e '/^ *<script>$/,/<\/script>/d' \
      -e 's/href="\/makineler\/yeni"/href="yeni.html"/g' \
      -e 's/href="\/makineler"/href="makineler.html"/g' \
      -e 's/action="\/makineler[^"]*"/action="makineler.html"/g' \
      -e 's/href="\/"/href="index.html"/g' \
      -e 's/href="\/\([a-z]\)/href="\1/g' -e 's/src="\/\([a-z]\)/src="\1/g' \
      -e 's/<script src="assets\/fabrika.js">/<script src="assets\/demo.js"><\/script>&/' \
      -e "s/<main>/<main>$NOTE/" >"docs/$2" || exit 1
}
mkdir -p docs/assets/fonts
page / index.html
# Nobody's own machines go out with it: demo.js writes the list.
page /makineler makineler.html
sed -e '/<ul class="park"/,/<\/ul>/d' -e 's/<\/main>/<ul class="park" id="park"><\/ul><\/main>/' docs/makineler.html >docs/list && mv docs/list docs/makineler.html
page /makineler/yeni yeni.html
sed -e 's/<h1>Makine ekle/<h1>Makineyi düzenle/' -e 's/<title>Makine ekle/<title>Makineyi düzenle/' -e 's/ aria-current="page"//' -e 's/>Ekle</>Kaydet</' docs/yeni.html >docs/duzenle.html
page "/makineler/$FIRST/canli" canli
sed -e 's/data-id="[0-9]*"/data-id=""/' -e 's/<h1 id="title">.*<\/h1>/<h1 id="title">Makine<\/h1>/' -e 's/<title>.*<\/title>/<title>Canlı veri – iyi-fabrika<\/title>/' \
  -e 's/href="[^"]*" id="edit"/href="duzenle.html" id="edit"/' docs/canli >docs/canli.html && rm docs/canli
cp public/icon.svg docs/
cp public/assets/app.css public/assets/fabrika.js public/assets/board.js public/assets/live.js demo/demo.js docs/assets/
cp public/assets/fonts/* docs/assets/fonts/
: >docs/.nojekyll
echo "Demo hazır: docs/index.html"
