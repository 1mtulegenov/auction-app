// Продавец (consignor) прошлых появлений машины: из пост-сейла EDGE за ту дату. Запуск во вкладке edgepipeline.com (без await):
//   const B='https://1mtulegenov.github.io/auction-app/';eval(await (await fetch(B+'tools/cons_fetch.js',{cache:'no-store'})).text());__consFetch(['2026-12-02']);'started'
// Берёт лоты указанных дат с полем past, собирает прошлые (дата, аукцион, лот) и ищет Consignor в пост-сейле той даты.
// Готово, когда window._consOut — строка: "дата|AUC|лот|продавец" по строкам. Показ: __consShow() (маркеры CNS … CNE).
// H1C продавцов на EDGE почти не показывает: у таких строк продавец пустой.
(() => {
  const SLUG = { AAA: 'houstonaa', H1C: 'houstonsfcaa', AAH: 'aaahouston', ANA: 'anaahouston', ANH: 'aaanorthhouston' };
  const RA = { 'AAA Central': 'AAA', H1C: 'H1C', 'AAA Houston': 'AAH', AutoNation: 'ANA', 'AAA North Houston': 'ANH', 'AAA North': 'ANH', CarMax: 'CMX', 'CarMax Conroe': 'CMX' };
  window.__consFetch = (dates) => { window._consOut = null; (async () => {
    const B = 'https://1mtulegenov.github.io/auction-app/data/', need = new Map();
    for (const d of dates) {
      const D = await (await fetch(B + d + '.json', { cache: 'no-store' })).json();
      for (const l of D.lots) for (const p of (l.past || [])) {
        const a = RA[p.a] || p.a; if (!SLUG[a] || !p.run) continue;
        const k = p.d + '|' + a; if (!need.has(k)) need.set(k, new Set()); need.get(k).add(p.run);
      }
    }
    const XH = { headers: { 'X-Requested-With': 'XMLHttpRequest' } }, out = [];
    for (const [k, runs] of need) {
      const [d, a] = k.split('|'), ymd = d.replace(/-/g, '/'), got = {};
      for (const sl of [SLUG[a] + '-all', SLUG[a]]) {
        for (let p = 1; p < 12; p++) {
          const h = await (await fetch('/components/report/postsale/ajax/' + sl + '/' + ymd + '?per_page=250&page=' + p, XH)).text();
          const v = [...new DOMParser().parseFromString(h, 'text/html').querySelectorAll('div.vehicle')];
          for (const x of v) { const t = x.innerText.replace(/\s+/g, ' ');
            const run = ((t.match(/([A-Z0-9]+ ?-\d{4})\s+\w{3}, \d\d\/\d\d\/\d\d/) || [])[1] || '').replace(' ', '');
            const c = ((t.match(/Consignor:(.*?) [A-Z0-9]+ ?-\d{4}/) || [])[1] || '').trim();
            if (run && c) got[run] = c; }
          if (v.length < 250) break;
        }
        if (Object.keys(got).length) break;
      }
      for (const r of runs) out.push([d, a, r, (got[r] || '').replace(/\|/g, '/')].join('|'));
    }
    window._consOut = out.join('\n');
  })().catch(e => { window._consOut = 'ERR ' + e; }); };
  window.__consShow = () => { document.body.innerHTML = '<article><pre>CNS\n' + window._consOut + '\nCNE</pre></article>'; return window._consOut.split('\n').length; };
})();
