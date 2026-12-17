// Пост-сейл EDGE одной датой по нескольким аукционам. Во вкладке edgepipeline.com (без await):
//   const B='https://1mtulegenov.github.io/auction-app/';eval(await (await fetch(B+'tools/ps_fetch.js',{cache:'no-store'})).text());__psFetch('2026-12-16',['AAA','H1C']);'started'
// Готово, когда window._psOut — массив строк "AUC|run|цена|S/I|описание|цвет|пробег|грейд". Показ: __psShow(i) (маркеры PS<i> … ENDPS), по 300 строк.
(() => {
  const SLUG = { AAA: 'houstonaa', H1C: 'houstonsfcaa', AAH: 'aaahouston', ANA: 'anaahouston', ANH: 'aaanorthhouston' };
  const XH = { headers: { 'X-Requested-With': 'XMLHttpRequest' } };
  window.__psFetch = (date, aucs) => { window._psOut = null; (async () => {
    const ymd = date.replace(/-/g, '/'), out = [];
    for (const a of aucs) {
      const seen = new Set();
      for (const sl of [SLUG[a] + '-all', SLUG[a]]) {
        for (let p = 1; p < 15; p++) {
          const h = await (await fetch('/components/report/postsale/ajax/' + sl + '/' + ymd + '?per_page=250&page=' + p, XH)).text();
          const v = [...new DOMParser().parseFromString(h, 'text/html').querySelectorAll('div.vehicle')];
          for (const x of v) {
            const t = x.textContent.replace(/\s+/g, ' ').trim();
            const run = ((t.match(/([A-Z0-9]+ ?-\d{4})\s+\w{3}, \d\d\/\d\d\/\d\d/) || [])[1] || '').replace(' ', '');
            const pr = (t.match(/Sold Price: \$([\d,]+)/) || [])[1];
            if (!run || !pr || seen.has(run)) continue; seen.add(run);
            const ifq = /If\?:Yes/.test(t) ? 'I' : 'S';
            const desc = (t.split(' CR:')[0] || '').trim();
            const col = (t.match(/ (\S+)\(ext\)/) || [])[1] || '';
            const odo = ((t.match(/Odo:([\d,]+)/) || [])[1] || '').replace(/,/g, '');
            const g = (t.match(/Grade:([\d.]+)/) || [])[1] || '';
            out.push([a, run, pr.replace(/,/g, ''), ifq, desc.replace(/\|/g, '/'), col, odo, g].join('|'));
          }
          if (v.length < 250) break;
        }
        if (seen.size) break;
      }
    }
    window._psOut = out;
  })().catch(e => { window._psOut = ['ERR ' + e]; }); };
  window.__psShow = (i) => { const s = window._psOut.slice(i * 300, i * 300 + 300);
    document.body.innerHTML = '<article><pre>PS' + i + '\n' + s.join('\n') + '\nENDPS</pre></article>'; return [window._psOut.length, s.length]; };
})();
