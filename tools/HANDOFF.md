# Передача проекта «Аукционы» в новый чат

## 1. Стартовый промпт (вставить первым сообщением в новый чат)

```
Проект «Аукционы» Хьюстона: PWA https://1mtulegenov.github.io/auction-app/, репозиторий 1mtulegenov/auction-app (ветка main, GitHub Pages).
Подключи репозиторий, прочитай tools/HANDOFF.md и tools/RUNBOOK.md целиком и работай по ним.
Отвечай мне по-русски, коротко. Доступ к Manheim, EDGE и CarMax только через мой Chrome (Claude in Chrome), пароли не вводи.
Создай вечернюю задачу по разделу 6 HANDOFF.md, затем выключи старую задачу из того же раздела.
Затем сделай то, что в разделе «Что не доделано».
```

## 2. Правила Максата
- MMR: брать **ровно то, что показывает Manheim**: вариант комплектации с `bestMatch` (иначе первый), с поправкой на пробег и грейд (грейд EDGE 4.6 → grade=46, mmr_fetch.js делает сам). Не усреднять по вариантам. В приложении у MMR в скобках источник: «Manheim, пробег и грейд» / «Manheim, пробег» / «мой расчёт, примерно».
- Не прогонять через Manheim прошлые аукционы без просьбы, только новый каталог.
- cars.com: если отдаёт 403 или проверку на бота, остановиться, не обходить.
- Пароли и логины не вводить. Если Chrome не подключён или EDGE просит вход, написать ровно: «Зайди в EDGE (через AnyDesk с телефона) и напиши "зашел"».
- Если по расписанию ничего нет, ничего не писать.
- Почту Максата никуда не отправлять. Хук приватности режет Bash-команды, в которых есть `sync.js`: этот файл читать и править только через Read/Edit/Grep.

## 3. Расписание и сборка
Таблица по дням и все команды: `tools/RUNBOOK.md`. Коротко:

| Аукцион | Код | Когда | Источник | Сборка |
|---|---|---|---|---|
| CarMax Conroe | CMX | вт 8:00 | carmaxauctions.com | `tools/cmx_fetch.js` → `build_cmx.py` → `apply_cmx.py` → `engine_audio.js` → `apply_cmx_media.py` |
| AAA North Houston | ANH | вт 12:15 | EDGE aaanorthhouston | `edge_fetch.js` → `build_anh.py` → `merge_day.py` в ту же дату, что CarMax |
| AAA Central Houston | AAA | ср 11:45 | EDGE houstonaa | `edge_fetch.js` → `build_edge.py <дата> AAA` → `merge_day.py` |
| Houston's 1st Choice | H1C | ср 16:30 | EDGE houstonsfcaa | то же, H1C |
| AAA Houston | AAH | чт 13:00 | EDGE aaahouston | `build_aah.py` или `build_edge.py <дата> AAH` |
| AutoNation Houston | ANA | пт 9:15 | EDGE anaahouston | `build_ana.py` или `build_edge.py <дата> ANA` |

После каталога EDGE: `apply_pro.py <дата>`, `apply_gallery.py <дата> tools/<pfx>_ph_<дата>.txt`. После торгов: пост-сейл (`apply_postsale.py`), для CarMax статус (`cmx_fetch.js` с `{status:true}` → `apply_cmx.py`). Ретейл: `retail_scrape.js` → `apply_retail.py`.

Manheim MMR для нового каталога (если Максат открыл mmr.manheim.com): `tools/mmr_fetch.js` → для CarMax `tools/cmx_mmr_<дата>.txt` до `build_cmx.py`, для EDGE `tools/<pfx>_mmr_<дата>.txt` до `build_edge.py`, для уже собранной даты `apply_mmr_vin.py` (поля mw/mr в статистике).

## 4. Как достать данные из Chrome
Вывод инструментов Chrome режет текст, похожий на cookie или query string. Поэтому:
1. В вкладке JS кладёт данные на страницу: `<article><pre>МАРКЕР\n…\nКОНЕЦ</pre></article>` (в скриптах это `__cmxShow`, `__mmrShow`, `__edgeShow`, `__rtShow`).
2. `get_page_text` читает страницу. Больше ~50 КБ не влезает, поэтому по 150 строк.
3. В контейнере `python3 tools/grab.py МАРКЕР КОНЕЦ [префикс первой строки] > tools/файл.txt` достаёт блок из журнала сессии.

Вкладки: если нужной нет в группе, открыть новую (tabs_create + navigate). Сессия Chrome общая, вход Максата сохраняется.

## 5. Выкладка
1. Новая дата: вставить запись в начало `data/index.json` → `dates`: `{"id":"2026-12-08","label":"8 декабря","title":<title из data/<дата>.json>,"n":<лотов>,"core":<len core>,"flip":<len flip>}`. После пост-сейла добавить `"results":true`.
2. `sh tools/deploy.sh "запрос" "что сделано" [дата.поле=json]`: обновит version/updated в index.json, запись в changelog.json, VERSION в sw.js, сделает commit и push.
3. Через 1–2 минуты проверить https://1mtulegenov.github.io/auction-app/data/index.json.
Пуши пользователям уходят сами (`.github/workflows/notify.yml`). Перенос торгов: SCHED в `tools/notify.mjs`.

## 6. Вечерняя задача
Старая задача привязана к старому чату: `trig_01EzNqmNJ79KDwF7tSk3jqCP` «Аукционы: вечерняя загрузка». В новом чате создать такую же (create_trigger, persist_session, тот же проект), потом старую выключить (update_trigger enabled=false).
- Расписание: `CRON_TZ=America/Chicago 47 18 * * 0-5`
- Промпт:

```
Плановый вечерний запуск по расписанию из tools/RUNBOOK.md (репозиторий auction-app). Определи день недели по Хьюстону и сделай то, что стоит в таблице: пост-сейл аукциона, прошедшего сегодня, через EDGE (apply_postsale.py) и каталог аукциона на завтра (build_cmx/build_aah/build_ana и т. д.). Для CarMax: накануне floor price, после торгов статус продано/нет (apply_cmx.py, раздел «CarMax» в RUNBOOK). Для каждого нового каталога собери ретейл Хьюстона с cars.com (раздел «Ретейл Хьюстона» в RUNBOOK, apply_retail.py); если есть время, обнови ретейл и для остальных предстоящих дат, чтобы копились дни на рынке. В воскресенье перепроверь пост-сейлы прошлой недели: офферы, которые потом продались. Затем обнови index.json, changelog.json и sw.js, сделай commit и push, проверь Pages и коротко напиши Максату в ветке, что загружено. Если Chrome не подключён или EDGE просит вход, сначала сделай всё, что можно без него, затем сразу отправь Максату одно короткое сообщение в ветке: «Зайди в EDGE (через AnyDesk с телефона) и напиши "зашел"», и после его ответа дозагрузи остальное. Если по расписанию сегодня ничего нет, ничего не пиши.
```

## 7. Приложение
- `index.html`, `app.js`, `app.css`, `sw.js`, `scan-worker.js` (ZXing + Tesseract + свой DataMatrix для VIN на лобовом GM), `vendor/`.
- `data/index.json` — даты; `data/<дата>.json` — лоты. Поля: run, auc, y, mk, md, st, o (пробег), vin, w (MMR), r (ретейл), est (MMR оценён по похожим), mw/mr (Manheim по VIN), sale/prof/margin, floor, pp (фото), au/auk (звук CarMax), rt (ретейл cars.com).
- Калькулятор MMR (меню «Калькулятор MMR», `MC`/`mmrcSheet` в app.js) считает по нашим пресейлам и постсейлам, без сайта Manheim. Поправки: пробег линейно ±50% от среднего (A ≈ 30446·возраст^0.62), ставка ≈ 3.37e-5·MMR^0.83 $/миля, дальше половина и 0.32; грейд −($900+3.5%) за пункт ниже среднего. Ошибка ≈ 12–14%.
- Статистика: карточка «Расчётный MMR против Manheim» (по полям mw).
- Проверка локально: `python3 -m http.server` в корне и Playwright (Chromium уже стоит). Чтобы пройти экран входа, удалить родителя `.gate-box`.

## 8. Что не доделано (на 30.11.2026)
- **ANA 27.11 пост-сейл**: не загружен (в пятницу и воскресенье Chrome был не подключён). EDGE anaahouston 2026/11/27 → `tools/postsale_2026-11-27.txt` → `apply_postsale.py 2026-11-27`, `results:true`.
- **Воскресная перепроверка** пост-сейлов недели 24–27.11 (офферы, которые потом продались) не сделана.
- **Пн 30.11 вечером:** AAA North Houston на вт 1.12 (EDGE aaanorthhouston) в дату 2026-12-01, где уже лежит CarMax (270 машин, Manheim MMR у 264, floor, фото, звук). Заголовок: «CarMax Conroe и AAA North Houston, вторник 1 декабря». Ретейл cars.com для 1.12 ещё не собран.
- **Вт 1.12 вечером:** итоги CarMax (`cmx_fetch.js` с `{status:true}` → `tools/cmx_status_2026-12-01.txt` → `apply_cmx.py`) и пост-сейл ANH.
