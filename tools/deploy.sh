#!/bin/sh
# Выкладка данных: index.json (version, updated) + запись в changelog.json + sw.js VERSION + commit + push.
# Использование: sh tools/deploy.sh "запрос Максата" "что сделано" [дата.поле=json ...]
#   пример: sh tools/deploy.sh "добавь кармакс" "CarMax 1 декабря, 270 машин" 2026-12-01.results=true
# Новую дату в data/index.json добавь до запуска (см. tools/HANDOFF.md, раздел «Новая дата в index.json»).
set -e
cd "$(dirname "$0")/.."
python3 tools/deploy.py "$@"
V=$(python3 -c "import json;print(json.load(open('data/index.json'))['version'])")
OLD=$(sed -n "s/^const VERSION = '\(.*\)';/\1/p" sw.js)
TAIL=$(printf %s "$OLD" | cut -c11-)
[ -n "$TAIL" ] || TAIL=$(date +%s | tail -c 6)
NEW="$V$TAIL"
[ "$NEW" = "$OLD" ] && NEW="$V$(date +%s | tail -c 6)"
sed -i "s/^const VERSION = .*/const VERSION = '$NEW';/" sw.js
git add -A data tools sw.js
git commit -qm "${2:-Обновление данных}

Co-Authored-By: Claude <noreply@anthropic.com>"
for i in 1 2 3 4; do timeout 60 git push -q origin main && break; sleep $((i*2)); done
git log --oneline -1
