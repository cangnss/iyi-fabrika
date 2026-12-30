#!/bin/sh
# Builds everything and starts it in the background: it goes on when the
# terminal is closed, until ./stop.sh.
#
#     ./start.sh
cd "$(dirname "$0")" || exit 1
PATH="$HOME/.local/bin:/opt/homebrew/sbin:/opt/homebrew/bin:/usr/local/sbin:/usr/sbin:$PATH"
PORT=${PORT:-3000}
# Settings of this computer, and what nobody else should know: see README.
[ -f .env ] && { set -a; . ./.env; set +a; }
export SITE_URL="${SITE_URL:-http://localhost:$PORT}"
export DATABASE_URL="sqlite3:./db/development.sqlite3?journal_mode=wal&synchronous=normal&busy_timeout=5000"

command -v iyi >/dev/null || { echo "iyi bulunamadı: https://iyi.dev"; exit 1; }
command -v kurt >/dev/null || { echo "Kurt bulunamadı: https://github.com/iyikurt/kurt"; exit 1; }
command -v mosquitto >/dev/null || { echo "Mosquitto bulunamadı. Kurmak için: brew install mosquitto"; exit 1; }

mkdir -p bin data
if [ -f data/pids ]; then
  while read -r pid name; do
    case "$(ps -o command= -p "$pid" 2>/dev/null)" in
      *"$name"*) echo "Zaten çalışıyor ($name). Önce: ./stop.sh"; exit 1 ;;
    esac
  done <data/pids
fi
if curl -s -o /dev/null "http://127.0.0.1:$PORT/"; then
  echo "$PORT kapısını başka bir program kullanıyor. Başka bir kapı için: PORT=3001 ./start.sh"
  exit 1
fi

for name in machines collector recorder; do
  echo "derleniyor: $name"
  iyi build -o "bin/$name" "programs/$name.iyi" >data/build.log 2>&1 || { cat data/build.log; exit 1; }
done
fresh=; [ -f db/development.sqlite3 ] || fresh=yes
kurt db:migrate >data/build.log 2>&1 || { cat data/build.log; exit 1; }
if [ -n "$fresh" ]; then
  # The first machines. Not again later, or one renamed would come back.
  kurt db:seed >data/build.log 2>&1 || { cat data/build.log; exit 1; }
fi

mosquitto=$(command -v mosquitto)
if [ "$(uname)" = Linux ]; then
  # Ubuntu 26.04 lets the one in /usr/sbin read its settings from
  # /etc/mosquitto alone; the rule does not reach a copy.
  cp "$mosquitto" bin/mosquitto && mosquitto=bin/mosquitto
fi
cat >data/mosquitto.conf <<CONF
listener 18840 127.0.0.1
allow_anonymous true
user $(id -un)
persistence true
persistence_location $PWD/data/
autosave_interval 60
max_queued_messages 0
CONF

: >data/pids
run() { # NAME-IN-PS COMMAND...
  shown=$1; shift
  nohup "$@" >>"data/$shown.log" 2>&1 </dev/null &
  echo "$! $shown" >>data/pids
}
run mosquitto "$mosquitto" -c data/mosquitto.conf
sleep 1
run machines bin/machines "$DATABASE_URL"
run recorder bin/recorder machines.json "$DATABASE_URL"
sleep 1
run collector bin/collector machines.json data/outbox "$DATABASE_URL"
echo "derleniyor: site (ilk seferde biraz sürer)"
: >data/kurt.log
run kurt kurt dev -b 127.0.0.1 -p "$PORT"
# A Mac goes to sleep when nobody touches it, and everything with it.
if command -v caffeinate >/dev/null; then
  run caffeinate caffeinate -i
fi

waited=0
until curl -s -o /dev/null "http://127.0.0.1:$PORT/"; do
  sleep 1
  waited=$((waited + 1))
  if [ $waited -ge 180 ] || grep -q "the build failed" data/kurt.log; then
    echo "Site açılmadı. Son kayıtlar:"
    tail -30 data/kurt.log
    ./stop.sh
    exit 1
  fi
done
while read -r pid name; do
  kill -0 "$pid" 2>/dev/null || { echo "$name durdu:"; tail -5 "data/$name.log"; }
done <data/pids

echo
echo "Çalışıyor: http://localhost:$PORT"
echo "Terminali kapatabilirsin. Durdurmak için: ./stop.sh"
