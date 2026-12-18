// Manheim MMR по VIN для лотов одной даты. Запускать во вкладке mmr.manheim.com (Максат вошёл).
// Правило Максата: брать ровно то, что показывает Manheim: вариант с bestMatch (иначе первый), без усреднения по комплектациям.
//   const B='https://1mtulegenov.github.io/auction-app/';eval(await (await fetch(B+'tools/mmr_fetch.js',{cache:'no-store'})).text());await __mmrRun('2026-12-08','CMX')
// Второй аргумент — код аукциона (CMX, ANH, AAA, H1C, AAH, ANA) или '' для всех лотов даты. Можно передать массив [[vin,пробег,run],…].
// Потом __mmrShow(i) + get_page_text (маркеры MM<i> … MMEND, по 150 строк), в контейнере python3 tools/grab.py MM0 MMEND.
// Поправка на пробег и грейд (грейд EDGE 4.6 -> grade=46), как показывает Manheim. Элемент массива: [vin, пробег, run, грейд].
// Строка: run|vin|MMR с поправкой на пробег и грейд|retail|база без поправок|1 если грейд учтён
//   CarMax: tools/cmx_mmr_<дата>.txt нужен формат vin|mmr|retail -> cut -d'|' -f2-4
//   EDGE (build_edge.py): tools/<pfx>_mmr_<дата>.txt формат run|MMR|retail|base|1 -> awk -F'|' '{print $1"|"$3"|"$4"|"$5"|1"}'
//   уже собранная дата (поля mw/mr для статистики): python3 tools/apply_mmr_vin.py <дата> файл
(() => {
  window.__mmrRun = async (date, auc = '', conc = 6) => {
    let L = date;
    if (!Array.isArray(date)) {
      const D = await (await fetch('https://1mtulegenov.github.io/auction-app/data/' + date + '.json', { cache: 'no-store' })).json();
      L = D.lots.filter(l => l.vin && (!auc || l.auc === auc)).map(l => [l.vin, l.o || 0, l.run, l.g]);
    }
    const out = new Array(L.length); let k = 0;
    await Promise.all([...Array(conc)].map(async () => { while (k < L.length) { const i = k++, [v, o, run, g] = L[i]; const gr = Math.round(parseFloat(g) * 10);
      try {
        const j = await (await fetch('/getValuation/vin/' + v + '?country=US' + (o > 1 ? '&odometer=' + o : '') + (gr >= 10 && gr <= 50 ? '&grade=' + gr : ''))).json();
        const its = j.items || [], it = its.find(x => x.bestMatch) || its[0];
        if (!it) { out[i] = run + '|' + v + '|||'; continue; }
        const ap = it.adjustedPricing || {};
        const w = (ap.wholesale && ap.wholesale.average) || (it.wholesale && it.wholesale.average) || 0;
        const r = (ap.retail && ap.retail.average) || (it.retail && it.retail.average) || 0;
        out[i] = [run, v, Math.round(w), Math.round(r), Math.round((it.wholesale && it.wholesale.average) || 0), (ap.adjustedBy && ap.adjustedBy.Grade) ? 1 : 0].join('|');
      } catch (e) { out[i] = run + '|' + v + '|ERR||'; } } }));
    window._mm = out;
    return [out.length, out.filter(l => /\|[1-9]\d*\|/.test(l)).length];
  };
  window.__mmrShow = (i = 0) => {
    const L = window._mm.slice(i * 150, i * 150 + 150);
    document.body.innerHTML = '<article><pre id=mm></pre></article>';
    document.getElementById('mm').textContent = 'MM' + i + '\n' + L.join('\n') + '\nMMEND';
    return L.length;
  };
})();
