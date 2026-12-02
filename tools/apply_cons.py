#!/usr/bin/env python3
"""Продавец у машин, которые уже были на торгах (поле past): прошлый продавец (p.cn) и текущий (lot.cons).
    python3 tools/apply_cons.py <дата> [tools/cons_<дата>.txt]
Файл (из tools/cons_fetch.js): дата|AUC|лот|продавец — дописывает продавца в лоты прошлых дат (data/<дата>.json).
Потом для лотов <даты> с past ставит p.cn из прошлых каталогов. Приложение показывает «тот же продавец» / «другой продавец».
H1C продавцов на EDGE почти не показывает: там cn/cons пустые, приложение пишет «продавец неизвестен»."""
import json, sys
date = sys.argv[1]
RA = {'AAA Central': 'AAA', 'H1C': 'H1C', 'AAA Houston': 'AAH', 'AutoNation': 'ANA', 'AAA North Houston': 'ANH', 'AAA North': 'ANH', 'CarMax': 'CMX', 'CarMax Conroe': 'CMX'}
cache, dirty = {}, set()
def day(d):
    if d not in cache:
        try: cache[d] = json.load(open('data/%s.json' % d))
        except FileNotFoundError: cache[d] = None
    return cache[d]
def lot(d, auc, run):
    D = day(d)
    return next((l for l in D['lots'] if l['auc'] == auc and l['run'] == run), None) if D else None
if len(sys.argv) > 2:
    n = 0
    for line in open(sys.argv[2]):
        q = line.rstrip('\n').split('|')
        if len(q) < 4 or not q[3]: continue
        l = lot(q[0], q[1], q[2])
        if l is not None and not l.get('cons'): l['cons'] = q[3]; dirty.add(q[0]); n += 1
    print('прошлые лоты: продавец добавлен', n)
D = day(date); a = b = same = diff = 0
for l in D['lots']:
    for p in l.get('past') or []:
        a += 1
        h = lot(p['d'], RA.get(p['a'], p['a']), p.get('run')) if p.get('run') else None
        cn = h.get('cons') if h else None
        if cn: p['cn'] = cn; b += 1
        else: p.pop('cn', None)
        if cn and l.get('cons'):
            x, y = cn.strip().lower(), l['cons'].strip().lower()
            if x.startswith(y) or y.startswith(x): same += 1
            else: diff += 1
dirty.add(date)
for d in dirty: json.dump(cache[d], open('data/%s.json' % d, 'w'), ensure_ascii=False, separators=(',', ':'))
print(date, 'прошлых появлений', a, 'с продавцом', b, 'тот же', same, 'другой', diff)
