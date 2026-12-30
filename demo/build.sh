#!/bin/sh
# Makes the demo for GitHub Pages in docs/ out of the pages of the running
# site: run ./start.sh first. demo.js stands in for the server there. It signs
# in as a manager, and asks for the account unless FABRIKA_EMAIL and
# FABRIKA_PASSWORD are set.
#
#     demo/build.sh
cd "$(dirname "$0")/.." || exit 1
PATH="$HOME/.local/bin:$PATH"
SITE=http://127.0.0.1:${PORT:-3000}
curl -sf -o /dev/null "$SITE/" || { echo "Site çalışmıyor. Önce: ./start.sh"; exit 1; }
[ -n "$FABRIKA_EMAIL" ] || { printf 'Yönetici e-postası: '; read -r FABRIKA_EMAIL; }
[ -n "$FABRIKA_PASSWORD" ] || { printf 'Parola: '; stty -echo; read -r FABRIKA_PASSWORD; stty echo; echo; }
JAR=$(mktemp) || exit 1
trap 'rm -f "$JAR"' EXIT
TOKEN=$(curl -s -c "$JAR" "$SITE/giris" | sed -n 's/.*name="authenticity_token"[^>]*value="\([^"]*\)".*/\1/p' | head -1)
# The password goes through a pipe: a command's words can be read by others.
printf %s "$FABRIKA_PASSWORD" | curl -s -o /dev/null -b "$JAR" -c "$JAR" --data-urlencode "authenticity_token=$TOKEN" \
  --data-urlencode "user[email]=$FABRIKA_EMAIL" --data-urlencode "user[password]@-" "$SITE/giris"
[ "$(curl -s -o /dev/null -w '%{http_code}' -b "$JAR" "$SITE/kullanicilar")" = 200 ] || { echo "Giriş yapılamadı, ya da bu hesap yönetici değil."; exit 1; }
FIRST=$(curl -s -b "$JAR" "$SITE/makineler/liste" | sed -n 's/^[^[]*\[{"id":\([0-9][0-9]*\).*/\1/p')
[ -n "$FIRST" ] || { echo "Sitede hiç makine yok. Önce bir makine ekle."; exit 1; }

NOTE='<div class="alert alert-info alert-soft" id="demo"><span>Bu bir demo: sunucu yok, veriyi tarayıcın üretiyor ve eklediğin makineleri yalnızca sen görürsün. Gerçeğinde veri Modbus ve MQTT ile gelir. <a class="link" href="https:\/\/github.com\/cangnss\/iyi-fabrika">Kaynak kodu<\/a><\/span><\/div>'
page() { # PATH FILE
  curl -sf -b "$JAR" "$SITE$1" |
    # Without who is signed in, and the pages that need a server.
    sed -e '/data-site/,/\/site/d' -e 's/<input[^>]*name="authenticity_token"[^>]*>//' \
      -e '/^ *<script>$/,/<\/script>/d' \
      -e 's/href="\/makineler\/yeni"/href="yeni.html"/g' \
      -e 's/href="\/duruslar"/href="duruslar.html"/g' \
      -e 's/href="\/duruslar?makine=[0-9]*"/href="duruslar.html"/g' \
      -e 's/data-token="[^"]*"//' \
      -e 's/href="\/makineler"/href="makineler.html"/g' \
      -e 's/action="\/makineler[^"]*"/action="makineler.html"/g' \
      -e 's/href="\/"/href="index.html"/g' \
      -e 's/href="\/\([a-z]\)/href="\1/g' -e 's/src="\/\([a-z]\)/src="\1/g' \
      -e 's/<script src="assets\/fabrika.js">/<script src="assets\/demo.js"><\/script>&/' \
      -e "s/<main[^>]*>/&$NOTE/" >"docs/$2" || exit 1
}
mkdir -p docs/assets/fonts
page / index.html
page /makineler makineler.html
page /duruslar duruslar.html
page /makineler/yeni yeni.html
sed -e 's/>Makine ekle/>Makineyi düzenle/g' -e 's/>Ekle</>Kaydet</' docs/yeni.html >docs/duzenle.html
page "/makineler/$FIRST/canli" canli
sed -e 's/data-id="[0-9]*"/data-id=""/' -e 's/<span id="title">[^<]*</<span id="title">Makine</' -e 's/<li id="here">[^<]*</<li id="here">Makine</' -e 's/<title>.*<\/title>/<title>Canlı veri – iyi-fabrika<\/title>/' \
  -e 's/href="[^"]*" id="edit"/href="duzenle.html" id="edit"/' docs/canli >docs/canli.html && rm docs/canli
cp public/icon.svg docs/
kurt css:build --minify >/dev/null && cp public/assets/app.css docs/assets/ && kurt css:build >/dev/null
cp public/assets/fabrika.js public/assets/grid.js public/assets/machines.js public/assets/board.js public/assets/live.js public/assets/stops.js demo/demo.js docs/assets/
cp public/assets/fonts/* docs/assets/fonts/
: >docs/.nojekyll
echo "Demo hazır: docs/index.html"
