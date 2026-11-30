// CarMax Conroe: каталог, floor price, фото/звук, итоги. Запускать во вкладке carmaxauctions.com (Максат вошёл).
// Загрузка (javascript_tool):
//   const B='https://1mtulegenov.github.io/auction-app/tools/';eval(await (await fetch(B+'cmx_fetch.js',{cache:'no-store'})).text());await __cmxRun()
// Затем по очереди: __cmxShow('cat'|'floor'|'media'|'status', i) + get_page_text, i = 0,1,… пока есть строки
// (по 150 строк, маркеры CX<вид><i> … CXEND). В контейнере: python3 tools/grab.py CXcat0 CXEND > часть, склеить.
//   cat    -> tools/cmx_<дата>.txt        run|vin|год|марка|модель|компл.|пробег|привод|объём|цвет|пометки;|Select|branding|title status|время|топливо|id|stock|nimg
//   floor  -> tools/cmx_floor_<дата>.txt  run|stock|floor
//   media  -> tools/cmx_media_<дата>.txt  stock|audio-uuid|фото через запятую (FP3Q первым)
//   status -> tools/cmx_status_<дата>.txt run|stock|vin|floor|1/0   (только после торгов: __cmxRun({status:true}))
// Звук двигателя: tools/engine_audio.js, __eaRun(window._cxAudio, 10).
(() => {
  const clean = v => v == null ? '' : String(v).replace(/[|\n]/g, ' ');
  window.__cmxRun = async (opt = {}) => {
    const all = [];
    for (let p = 1; p < 10; p++) {
      const r = await (await fetch('/api/shopping/v2/auctions/search', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ facets: [{ name: 'auctioneventtype', values: ['SequentialSale'] }, { name: 'weblocationnames', values: [opt.loc || 'Conroe'] }],
          excludeFacets: [], page: p, pageSize: 100, ranges: [], sort: { name: 'makes_model', direction: 'asc' }, text: '', userIdSpecific: false, withUpdates: false }) })).json();
      const it = r.results || r.items || []; all.push(...it); if (it.length < 100) break;
    }
    window._cmx = all;
    const cat = all.map(x => [x.runLane + '/' + x.runNumber, x.vin, x.year, x.make, x.model, x.trim, x.mileage, x.drivetrain, x.displacement, x.exterior_color,
      (x.announcements || []).join(';'), x.isCarMaxSelect ? 1 : 0, x.title && x.title.titleBranding, x.title && x.title.titleStatus,
      String((x.auction && x.auction.auctionEventDateTime) || x.auctionDate).slice(0, 16), x.fuelType, x.auction && x.auction.id, x.stockNum, x.imageCount].map(clean).join('|'));
    const eid = all[0] && all[0].auction && all[0].auction.auctionEventId; window._eid = eid;
    const rl = await (await fetch('/api/auction-event/v1/auction-events/' + eid + '/run-list-items')).json();
    const arr = (Array.isArray(rl) ? rl : Object.values(rl).find(Array.isArray) || []).filter(x => !x.isDeleted);
    const stk = x => (x.externalReferences.find(e => e.key === 'StockNum') || {}).value;
    const floor = arr.map(x => x.lane + '/' + x.runNumber + '|' + stk(x) + '|' + (x.floorPrice ? x.floorPrice.amount : ''));
    const stocks = arr.map(stk), media = []; let k = 0;
    await Promise.all([...Array(8)].map(async () => { while (k < stocks.length) { const s = stocks[k++]; try {
      const j = await (await fetch('/api/media/subject/' + s)).json(), its = j.items || [];
      const a = its.find(x => x.type === 'audio');
      const ph = its.filter(x => x.type === 'image').map(x => x.name.replace(/\.jpg$/i, '')); ph.sort((p, q) => (q === 'FP3Q') - (p === 'FP3Q'));
      media.push(s + '|' + (a ? a.name.replace(/\.m4a$/, '') : '') + '|' + ph.join(','));
    } catch (e) { media.push(s + '||'); } } }));
    window._cxAudio = media.filter(l => l.split('|')[1]).map(l => l.split('|')[0]);
    let status = [];
    if (opt.status) {
      const byStock = new Map(all.map(x => [String(x.stockNum), x])); k = 0; const out = new Array(arr.length);
      await Promise.all([...Array(6)].map(async () => { while (k < arr.length) { const i = k++, x = arr[i], s = stk(x); let sold = '';
        try { const j = await (await fetch('/api/shopping/auctions/vehicle?stockNum=' + s)).json(); sold = j.isSold ? 1 : 0; } catch (e) {}
        out[i] = [x.lane + '/' + x.runNumber, s, (byStock.get(String(s)) || {}).vin || '', x.floorPrice ? x.floorPrice.amount : '', sold].join('|'); } }));
      status = out;
    }
    window._cx = { cat, floor, media, status };
    return JSON.stringify({ n: all.length, dates: [...new Set(all.map(x => String(x.auctionDate).slice(0, 10)))], eid, floor: floor.length, media: media.length, audio: window._cxAudio.length, status: status.length });
  };
  window.__cmxShow = (kind, i = 0) => {
    const L = window._cx[kind].slice(i * 150, i * 150 + 150);
    document.body.innerHTML = '<article><pre id=cx></pre></article>';
    document.getElementById('cx').textContent = 'CX' + kind + i + '\n' + L.join('\n') + '\nCXEND';
    return L.length;
  };
})();
