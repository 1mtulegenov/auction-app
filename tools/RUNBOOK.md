# Еженедельное расписание и автозагрузка

Новый чат: начни с tools/HANDOFF.md (правила, скрипты, выкладка tools/deploy.sh, что не доделано).

Аукционы повторяются каждую неделю. Запуск каждый вечер в ~19:00 по Хьюстону (вс–пт).

| Вечер (CT) | Пост-сейл за сегодня | Каталог на завтра |
|---|---|---|
| Пн | — | CarMax Conroe (вт 8:00): tools/build_cmx.py, API carmaxauctions.com, скрипт tools/cmx_fetch.js; MMR: если открыт mmr.manheim.com — tools/mmr_fetch.js (bestMatch, поправка на пробег и грейд), иначе оценка по похожим; AAA North Houston (вт 12:15, Conroe): пре-сейл EDGE aaanorthhouston, код аукциона ANH, сборка по образцу build_ana.py |
| Вт | AAA North Houston (EDGE postsale aaanorthhouston); CarMax: итоги без цен (см. ниже) | AAA Central Houston (AAA, ср 11:45) + Houston's 1st Choice (H1C, ср 16:30): пре-сейл EDGE houstonaa, houstonsfcaa |
| Ср | AAA + H1C (EDGE postsale houstonaa, houstonsfcaa). H1C идёт с 16:30: если к 19:00 пост-сейл неполный, догрузить в чт вечером | AAA Houston (AAH), чт: пре-сейл EDGE aaahouston, tools/build_aah.py |
| Чт | AAH (EDGE postsale aaahouston) | AutoNation (ANA), пт: пре-сейл EDGE anaahouston, tools/build_ana.py |
| Пт | ANA (EDGE postsale anaahouston) | — |
| Вс | Еженедельно: перепроверить пост-сейлы прошлой недели (офферы, которые потом продались) и обновить data/<дата>.json | — |

Пост-сейл: JS в вкладке EDGE, `/components/report/postsale/ajax/<slug>/<y>/<m>/<d>?per_page=250&page=N`, строка `run:цена:S|I` → tools/postsale_<дата>.txt → `python3 tools/apply_postsale.py <дата>`.
Каталог EDGE: пре-сейл + vdp_api_details (floor, book, announcements, consignor) → tools/<auc>_raw/ann/detail_<дата>.txt → build_*.py.
После: data/index.json (version = sha1 data/20*.json, updated), запись в data/changelog.json, sw.js VERSION, commit, push, сообщение Максату.
Неходячие линии: AAA линия 7, AAH линия T, ANA линия T; CarMax — по пометке NO RUNNER.
Нужен вход в EDGE в Chrome Максата. Если не вошёл — попросить войти.
Время: CRON_TZ=America/Chicago, 18:47.


Праздники: если аукцион переносят (День благодарения 2026: AAA Houston с чт 26.11 на ср 25.11, 13:00), все аукционы дня грузятся в одну дату, заголовок перечисляет все. В tools/notify.mjs в SCHED добавить разовую запись `{ day: 'ГГГГ-ММ-ДД', t: 'ЧЧ:ММ', name }` и `{ skip: 'дата по расписанию' }`. Пост-сейл всех аукционов дня делается вечером того же дня, в день-пропуск торгов нет.
apply_gallery.py берёт код аукциона из имени файла (aah_ph_… → AAH): номера лотов у H1C и AAH совпадают (D-0006), без этого фото перепутаются.

## Каталог EDGE (любой аукцион): edge_fetch.js + build_edge.py
Во вкладке edgepipeline.com (без await): `const B='https://1mtulegenov.github.io/auction-app/';eval(await (await fetch(B+'tools/edge_fetch.js',{cache:'no-store'})).text());__edgeFetch('<slug>','<y>/<m>/<d>')`.
Ждать `window._done` (число), затем `__edgeShow('raw'|'detail'|'ann', i)` + get_page_text по кускам (E<k><i> … ENDE) → tools/<pfx>_raw|detail|ann_<дата>.txt (pfx = код аукциона маленькими: aaa, h1c, anh, aah, ana).
Галерея: `__edgeShow('ph', i)` (маркер Eph<i>) → tools/<pfx>_ph_<дата>.txt; после merge_day запусти `python3 tools/apply_gallery.py <дата> tools/<pfx>_ph_<дата>.txt` (все фото лота, поле pp).
`python3 tools/build_edge.py <дата> <AUC>` → tools/<pfx>_out_<дата>.json; `python3 tools/merge_day.py <дата> tools/<pfx>_out_<дата>.json "Заголовок дня"` (первый вызов создаёт data/<дата>.json); `python3 tools/apply_pro.py <дата>`; новую дату вставить в начало data/index.json; потом ретейл.
Неходячие линии и слаги заданы в CFG в build_edge.py (AAA: линии 7 и 77). H1C на EDGE без MMR и отчётов: оценка только по похожим лотам.

## CarMax: фото и звук двигателя
После сборки каталога, в вкладке carmaxauctions.com: для каждого stock GET /api/media/subject/<stock> -> tools/cmx_media_<дата>.txt (stock|audio-uuid|имена фото, FP3Q первым).
Звук: вставить tools/engine_audio.js, __eaRun(stocks, 10) (первые 10 с не берём) -> tools/engine_audio_<дата>.txt.
Затем python3 tools/apply_cmx_media.py <дата>: в лоты пишутся pp (галерея), au (запись), auk (оценка звука). Карточка показывает кнопку ▶ и короткую оценку, в деталях плеер.

## CarMax: итоги и floor price
CarMax цены продажи не публикует. В открытой вкладке carmaxauctions.com:
- floor: GET /api/auction-event/v1/auction-events/{eventId}/run-list-items (eventId — из performance entries на странице vehicledetail любого лота) -> floorPrice.amount, runNumber, lane, StockNum.
- продана или нет: GET /api/shopping/auctions/vehicle?stockNum=N -> isSold.
Накануне торгов: tools/cmx_floor_<дата>.txt (run|stock|floor), после торгов: tools/cmx_status_<дата>.txt (run|stock|vin|floor|1/0), затем python3 tools/apply_cmx.py <дата>.

## Заметки перекупа/мастера
База по поколениям: tools/pro_notes.py. Сборщики (build_cmx/aah/ana) сами вызывают tools/apply_pro.py <дата>; для любой другой сборки запусти его вручную. Нет модели в базе — допиши запись E(...) в pro_notes.py.

## Пуши
- Новый аукцион, новые машины в той же дате, пост-сейл (первый и обновления) и сохранённые поиски по новым машинам: .github/workflows/notify.yml сам при пуше data/index.json. Проверка без отправки: DRY=1 node tools/notify.mjs.
- «Скоро аукцион» за ~45 мин до начала: .github/workflows/soon.yml по расписанию SCHED в tools/notify.mjs. Поменялось время или аукцион — поправь SCHED.

## Ретейл Хьюстона (cars.com) и дни на рынке
После загрузки нового аукциона, во вкладке www.cars.com (javascript_tool, без await — иначе таймаут 45 с):
```
const B='https://1mtulegenov.github.io/auction-app/';eval(await (await fetch(B+'tools/retail_scrape.js',{cache:'no-store'})).text());const D=await (await fetch(B+'data/<дата>.json',{cache:'no-store'})).json();const g=[...new Map(D.lots.filter(l=>l.y&&l.mk&&l.md).map(l=>[l.y+'|'+l.mk+'|'+l.md,[l.y+'|'+l.mk+'|'+l.md,l.mk,l.md,l.y]])).values()];window.__rtOut=null;__rtRun(g,5);'started'
```
- `{cache:'no-store'}` обязателен: иначе браузер подставит старый скрипт.
- Ждать `window.__rtOut` (~1.5 мин на 300 групп), затем `__rtShow(i)` + get_page_text по кускам (RT<i>…ENDRT), склеить в tools/retail_<дата>.txt.
- `python3 tools/apply_retail.py <дата>` → lot.rt; tools/retail_hist.json копит id объявлений, исчезнувшие дают «дни на рынке» (dom появляется, когда по модели ≥3 ушедших).
- В запросах только ZIP 77002 (центр Хьюстона), не домашний.
- BMW «3-Series» ищется по всем 3xx моделям cars.com, Mercedes «C300» → C-Class, «E63 AMG» → AMG E 63. Если cars.com в середине отвечает 403 или nomodel, перезагрузить скрипт (кэш списка моделей) и повторить только пустые группы с par 1–2.

## AAA North Houston (ANH, Conroe, вт 12:15)
EDGE slug aaanorthhouston (пре-сейл aaanorthhouston-all). Пре-сейл + vdp_api_details/condition_report/announcements тем же JS, что для ANA → tools/anh_raw|detail|ann_<дата>.txt.
`python3 tools/build_anh.py <дата> && python3 tools/merge_day.py <дата> tools/anh_out_<дата>.json "CarMax Conroe и AAA North Houston, вторник …" && python3 tools/apply_pro.py <дата>`, потом ретейл.
MMR на EDGE у ANH нет (оценка по похожим и PMR). Неходячие: Non-Runner или drivable=No в отчёте (линия D у Credit Acceptance почти вся такая).

## Продавец у повторных машин (поле past)
Сборщики сами пишут в past продавца прошлого лота (cn), если он был в каталоге. После сборки любой даты: `python3 tools/apply_cons.py <дата>`.
Если у прошлых лотов продавца нет: во вкладке EDGE `tools/cons_fetch.js` (`__consFetch(['<дата>'])`, ждать `window._consOut`, `__consShow()`, маркеры CNS…CNE) → tools/cons_<дата>.txt → `python3 tools/apply_cons.py <дата> tools/cons_<дата>.txt`.
В карточке: «Тот же продавец» / «Другой продавец: был …, сейчас …». H1C продавцов на EDGE не показывает, у старых дат (до 12.11) продавец есть только в пост-сейле и не всегда.

## Перенос данных из Chrome в контейнер (если grab.py не видит журнала сессии)
В облачной сессии журнала нет, поэтому `grab.py` не работает. Тогда:
- большие выгрузки (каталог EDGE: _all/_dl/_an/_ph) — JS в вкладке собирает один текст `###raw\n…\n###detail\n…\n###ann\n…\n###ph\n…\n###end` и скачивает его Blob-ссылкой в «Загрузки» как `<pfx>_<дата>.txt` (Chrome может спросить «Разрешить несколько скачиваний» — попросить Максата нажать «Разрешить»); затем device_stage_files `C:\Users\user\Downloads\<pfx>_<дата>.txt` и разрезать по маркерам в tools/<pfx>_{raw,detail,ann,ph}_<дата>.txt;
- маленькие (MMR, пост-сейл, статус CarMax) — компактной строкой на страницу (`<article><pre>`), get_page_text, переписать в файл и сверить контрольные суммы, посчитанные в вкладке.
После сборки любой даты: `python3 tools/past_add.py <дата>` (прошлые появления без продажи) и `python3 tools/apply_cons.py <дата>` (продавец тогда/сейчас).
