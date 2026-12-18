#!/usr/bin/env python3
"""Manheim MMR в уже собранную дату по VIN (поля mw — MMR с поправкой на пробег и грейд, mr — ретейл Manheim, mg=1 — грейд учтён).
Вход: вывод tools/mmr_fetch.js (run|vin|mmr|retail|base).  Для статистики «Расчётный MMR против Manheim».
    python3 tools/apply_mmr_vin.py 2026-12-08 tools/mm_2026-12-08.txt"""
import json, sys
d, f = sys.argv[1], sys.argv[2]
M = {}
for l in open(f):
    q = l.rstrip('\n').split('|')
    if len(q) >= 4 and q[2].isdigit() and int(q[2]) > 0:
        M[q[1]] = (int(q[2]), int(q[3] or 0), len(q) > 5 and q[5] == '1')
p = 'data/%s.json' % d
D = json.load(open(p))
n = 0
for x in D['lots']:
    if x.get('vin') in M:
        x['mw'], x['mr'], g = M[x['vin']]; n += 1
        if g:
            x['mg'] = 1  # Manheim учёл грейд
            if x.get('w') == x['mw'] and 'с поправкой на пробег;' in (x.get('src') or ''): x['src'] = x['src'].replace('с поправкой на пробег;', 'с поправкой на пробег и грейд;', 1)
        else: x.pop('mg', None)
json.dump(D, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
print('mw/mr:', n, 'из', len(D['lots']))
