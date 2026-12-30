#!/bin/sh
# Stops what ./start.sh started.
cd "$(dirname "$0")" || exit 1
[ -f data/pids ] || { echo "Çalışan bir şey yok."; exit 0; }
while read -r pid name; do
  # A number may belong to another program by now.
  case "$(ps -o command= -p "$pid" 2>/dev/null)" in
    *"$name"*) kill "$pid" 2>/dev/null && echo "durdu: $name" ;;
  esac
done <data/pids
: >data/pids
