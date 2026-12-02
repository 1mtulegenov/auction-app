#!/usr/bin/env python3
"""Дополняет поле past у лотов даты появлениями той же машины (VIN) в прошлых каталогах, где она не продалась
(итоги дня есть, а машины в пост-сейле нет → s='nosale'). Уже записанные появления не трогает.
    python3 tools/past_add.py <дата>"""
import glob, json, os, sys
date = sys.argv[1]
AN = {'AAA': 'AAA Central', 'H1C': 'H1C', 'AAH': 'AAA Houston', 'ANA': 'AutoNation', 'CMX': 'CarMax', 'ANH': 'AAA North'}
D = json.load(open('data/%s.json' % date))
byvin = {}
for f in sorted(glob.glob('data/20*.json')):
    d = os.path.basename(f)[:10]
    if d >= date: continue
    X = json.load(open(f))
    if not X.get('results'): continue
    for l in X['lots']:
        v = l.get('vin')
        if v and len(v) == 17: byvin.setdefault(v, []).append((d, l))
n = m = 0
for l in D['lots']:
    P = l.get('past') or []
    have = {(p['d'], p.get('run')) for p in P}
    for d, h in byvin.get(l.get('vin'), []):
        if (d, h['run']) in have: continue
        s = h.get('ss') or ('sold' if h.get('fact') else 'nosale')
        if s == 'none': s = 'nosale'
        e = {'d': d, 'a': AN.get(h['auc'], h['auc']), 'run': h['run'], 'p': h.get('fact') or h.get('bnf'), 's': s}
        if h.get('cons'): e['cn'] = h['cons']
        P.append(e); m += 1
    if P and not l.get('past'): n += 1
    if P: l['past'] = sorted(P, key=lambda p: p['d'])
json.dump(D, open('data/%s.json' % date, 'w'), ensure_ascii=False, separators=(',', ':'))
print(date, 'добавлено появлений', m, 'новых лотов с историей', n, 'всего с историей', sum(1 for l in D['lots'] if l.get('past')))
