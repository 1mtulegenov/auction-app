#!/usr/bin/env python3
"""Достать блок данных, который показан в Chrome и прочитан через get_page_text.

Вывод инструментов Chrome режет текст, похожий на cookie/query string, поэтому данные
кладутся на страницу: document.body.innerHTML='<article><pre>MARK\n...\nEND</pre></article>',
читаются get_page_text, а потом этот скрипт вытаскивает их из журнала сессии (JSONL) или из
сохранённых больших ответов (tool-results/*.txt).

  python3 tools/grab.py START END [ПРЕФИКС_ПЕРВОЙ_СТРОКИ] > tools/файл.txt
  пример: python3 tools/grab.py MMS MME 5J8TB3H > tools/cmx_mmr_2026-12-08.txt

Берётся последнее совпадение (с префиксом, если он задан). Ищет в ~/.claude/projects/**.
"""
import glob, json, os, re, sys

a, b = sys.argv[1], sys.argv[2]
pre = sys.argv[3] if len(sys.argv) > 3 else ''
files = glob.glob(os.path.expanduser('~/.claude/projects/**/*.jsonl'), recursive=True) + \
        glob.glob(os.path.expanduser('~/.claude/projects/**/tool-results/*.txt'), recursive=True)
files.sort(key=os.path.getmtime)
best = None
for f in files:
    t = open(f, errors='ignore').read()
    if f.endswith('.txt'):
        try:
            t = ''.join(x.get('text', '') for x in json.loads(t))
        except Exception:
            pass
        ms = re.findall(re.escape(a) + r'\n(.*?)\n' + re.escape(b), t, re.S)
    else:
        ms = [json.loads('"' + m + '"') for m in re.findall(re.escape(a) + r'\\n(.*?)\\n' + re.escape(b), t)
              if '\\"' not in m[:200]]
    ms = [m for m in ms if m.startswith(pre) and "'" not in m[:80]]
    if ms:
        best = ms[-1]
if best is None:
    sys.exit('не найдено: %s … %s' % (a, b))
sys.stdout.write(best.rstrip('\n') + '\n')
sys.stderr.write('%d строк\n' % best.count('\n'))
