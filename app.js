'use strict';
/* Аукционы Хьюстона — мобильное приложение (PWA). © 2026 Maxat Tulegenov. All rights reserved. Данные: data/index.json и data/<дата>.json */
const FEES = { auc: 700, dealer: 0, ...LS0('fees-v1', {}) };
function LS0(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
const feeTotal = () => (+FEES.auc || 0) + (+FEES.dealer || 0);
let FEE = feeTotal();
// пересчёт прибыли и макс. ставки под расходы пользователя (в данных они посчитаны со сбором $700)
function applyFees(d) {
  d.lots.forEach(x => {
    if (x.prof0 === undefined) { x.prof0 = x.prof; x.max0 = x.max; }
    if (x.prof0 != null && x.sale != null && x.w != null) x.prof = x.sale - x.w - FEE;
    if (x.max0 != null && x.sale != null && x.margin) { const budget = x.margin >= 1500 ? 13500 : 5000; x.max = Math.max(0, Math.min(x.sale - FEE - x.margin, budget - FEE)); }
    // неходячие: прибыль и ставку не считаем, показываем только MMR
    if (isInop(x)) { x.prof = null; x.max = null; x.stat = null; }
  });
  // неходячие не попадают в подборку: она отбирается по прибыли
  if (d.map) ['core', 'flip'].forEach(g => { if (d[g]) d[g] = d[g].filter(k => d.map[k] && !isInop(d.map[k])); });
}
const AUC = { AAH: 'AAA Houston', AAA: 'AAA Central', H1C: 'H1C', ANA: 'AutoNation', CMX: 'CarMax Conroe', ANH: 'AAA North Houston' };
const SEVEN = /^(Toyota|Honda|Hyundai|BMW|Volkswagen|Kia|Mercedes)/i;
const MAXB = /^(Toyota|Honda|Hyundai|BMW|Volkswagen|Kia|Mercedes|Audi)/i;
const COLOR = { BLACK: T('чёрный'), WHITE: T('белый'), GRAY: T('серый'), GREY: T('серый'), SILVER: T('серебристый'), RED: T('красный'), BLUE: T('синий'), BROWN: T('коричневый'), TAN: T('бежевый'), BEIGE: T('бежевый'), GOLD: T('золотистый'), GREEN: T('зелёный'), PURPLE: T('фиолетовый'), BURGUNDY: T('бордовый'), MAROON: T('бордовый'), ORANGE: T('оранжевый'), YELLOW: T('жёлтый'), TEAL: T('бирюзовый') };
function noinopLabel(x) {
  const t = ((x.whyn || '') + ' ' + (x.flag || '') + ' ' + (x.ar || '') + ' ' + (x.a || '')).toLowerCase();
  if (/или (нет|без) ключа/.test(t)) return T('Не на ходу или нет ключа');
  const key = /(нет|без) ключа|no key|keys: missing/.test(t), run = /не на ходу|no runner|non-runner|inop/.test(t);
  return key && run ? T('Не на ходу, нет ключа') : key ? T('Нет ключа') : T('Не на ходу');
}
const CLS = { salvage: ['bad', T('Salvage, rebuilt или без тайтла')], noinop: ['bad', T('Не на ходу или нет ключа')], hist: ['warn', T('Пометка на чистом тайтле')], clean: ['good', T('Без пометок')] };
const STAT = { 'Основная': 's-main', 'Флип': 's-flip', 'Дорого': 's-exp' };
const SS = { sold: T('Продана'), offer: T('На оффере'), none: T('Не продана'), gone: T('Снята'), rerun: T('Снова на торгах') };
const HOT_R0 = /двигател|коробк|раздатк|дифференциал|не на ходу|engine|transmission|motor|trans\b|drivetrain/i, HOT_OK = /зелёный свет|гаранти|guarant|gty|green light|engine runs|eng starts|вернуть при проблеме/i;
const ANN_MARK = /rental|fleet|repo\b|lemon|theft|canadian/i;
const HOT_R = { test: t => HOT_R0.test(t) && !HOT_OK.test(t) };
const HOT_Y = /град|рам|кузов|structural|frame|hail|крыш|подушк|airbag|утоплен|flood|salvage|rebuilt|тотал|odometer|tmu/i;

const $ = s => document.querySelector(s);
const E = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// откуда MMR: Manheim (с какими поправками) или наша примерная оценка по похожим
const wSrc = x => x.est ? T('мой расчёт, примерно') : x.mw && x.mw === x.w ? (x.mg ? T('Manheim, пробег и грейд') : T('Manheim, пробег')) : 'Manheim';
const wLab = x => x.w == null ? '' : ' <small class="wsrc">(' + wSrc(x) + ')</small>';
const M = v => v == null || v === '' || isNaN(v) ? '—' : (v < 0 ? '−$' : '$') + Math.abs(Math.round(Number(v))).toLocaleString('en-US');
const N = v => Number(v || 0).toLocaleString('en-US');
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};

const S = {
  index: null, date: null, d: null, cache: {},
  tab: 'home', picks: 'core',
  favs: loadFavs(), favDel: LS.get('fav-del-v1', {}), notes: LS.get('auction-notes-v1', {}), obd: LS.get('auction-obd-v1', {}),
  f: { q: '', mk: [], md: [], au: '', cl: '', st: '', y: '', o: '', p: '', quick: '' , sort: 'stat' },
  rf: { q: '', st: '', sort: 'run' },
  favSort: LS.get('fav-sort', 'run'), flSort: LS.get('flist-sort', 'manual'),
  shown: 24, deferredInstall: null
};

/* ---------- избранное ----------
   Хранится на телефоне, общее для всех дат: ключ — VIN (если есть), иначе «дата|площадка|лот».
   Старый формат fav-v1 (ключ «дата|лот») переносится один раз. */
function loadFavs() {
  let f = LS.get('fav-v2', null);
  if (!f) { f = {}; const old = LS.get('fav-v1', {}); Object.keys(old).forEach(k => { const i = k.indexOf('|'); f[k] = { d: k.slice(0, i), k: k.slice(i + 1), ts: Date.now() }; }); LS.set('fav-v2', f); }
  return f;
}
function saveFavs(local) { LS.set('fav-v2', S.favs); LS.set('fav-del-v1', S.favDel); if (!local && window.Sync && Sync.pushFavs) Sync.pushFavs(); try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {} }

/* ---------- данные ---------- */
async function getJSON(url, fresh) {
  const r = await fetch(url, { cache: fresh ? 'no-cache' : 'default' });
  if (!r.ok) throw new Error(r.status);
  return r.json();
}
async function loadIndex(fresh) {
  const idx = await getJSON('data/index.json', fresh);
  const old = LS.get('data-ver', null);
  S.index = idx;
  if (old && old !== idx.version) { S.cache = {}; toast(T('Данные обновлены: ') + fmtUpdated(idx.updated)); }
  LS.set('data-ver', idx.version);
  return idx;
}
async function getDate(id) {
  if (!S.cache[id]) {
    const d = await getJSON('data/' + id + '.json?v=' + S.index.version);
    d.map = {}; d.lots.forEach(x => { x.k = x.auc + '|' + x.run; x._d = id; d.map[x.k] = x; });
    applyFees(d); S.cache[id] = d;
  }
  return S.cache[id];
}
async function loadDate(id) {
  await getDate(id);
  S.date = id; S.d = S.cache[id]; LS.set('cur-date', id);
}
const KK_M = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'], KK_W = ['жексенбі', 'дүйсенбі', 'сейсенбі', 'сәрсенбі', 'бейсенбі', 'жұма', 'сенбі'];
function kkDate(id, long) { const t = new Date(id + 'T12:00:00'); return t.getDate() + ' ' + (long ? KK_M[t.getMonth()] : KK_M[t.getMonth()].slice(0, 3)) + (long ? ', ' + KK_W[t.getDay()] : ''); }
function weeks(s) { return LANG === 'ru' ? s : String(s || '').replace(/нед\.?/, { en: 'wk', uk: 'тиж.', es: 'sem.', kk: 'апта' }[LANG]); }
function dLabel(d) { if (LANG === 'ru') return d.label; if (LANG === 'kk') return kkDate(d.id, false); try { return new Date(d.id + 'T12:00:00').toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }); } catch (e) { return d.label; } }
function dTitle(d) {
  if (LANG === 'ru') return d.title;
  const aucs = d.lots ? [...new Set(d.lots.map(x => AUC[x.auc] || x.auc))].join(', ') : shortAuc(d.title);
  let dt = ''; if (LANG === 'kk') return aucs + ', ' + kkDate(d.id, true); try { dt = new Date(d.id + 'T12:00:00').toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' }); } catch (e) {}
  return aucs + ', ' + dt;
}
function fmtUpdated(iso) {
  try { const t = new Date(iso); return t.toLocaleString(LOCALE, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
}

/* ---------- помощники ---------- */
const slotMin = x => { const [h, m] = slot(x).split(':'); return +h * 60 + +m; };
function slot(x) { if (x.auc === 'CMX') return '8:00'; if (x.auc === 'ANA') return x.cls === 'noinop' ? '9:30' : '10:00'; if (x.auc === 'AAH') return '13:00'; if (x.auc === 'H1C') return '16:30'; return String(x.run)[0] === '7' ? '13:00' : '11:45'; }
function carName(x) { return [x.y, x.mk, x.md, x.st].filter(Boolean).join(' '); }
/* заголовок: год, марка, модель · объём и название мотора · комплектация */
const GM = /^(Chevrolet|GMC|Cadillac|Buick)$/i, FCA = /^(Ram|Dodge|Jeep|Chrysler|Fiat)$/i, TOY = /^(Toyota|Lexus|Scion)$/i, HON = /^(Honda|Acura)$/i, NIS = /^(Nissan|INFINITI)$/i, HK = /^(Hyundai|Kia|Genesis)$/i, VAG = /^(Volkswagen|Audi)$/i, FRD = /^(Ford|Lincoln|Mercury)$/i;
function engParse(x) {
  const m = String(x.tr || '').match(/(\d+\.\d)\s+(\d+)cyl\.?\s*([A-Za-z]+)?/);
  if (m) return { v: m[1], c: +m[2], f: m[3] || '' };
  const e = String(x.eng || '').match(/(\d+\.\d)/);
  return e ? { v: e[1], c: 0, f: '' } : null;
}
function engName(x, v, c, f) {
  const mk = x.mk || '', md = String(x.md || ''), y = +x.y || 0, tr = String(x.tr || '') + ' ' + (x.st || '');
  if (/diesel/i.test(f)) {
    if (FRD.test(mk)) return 'Power Stroke';
    if (GM.test(mk)) return 'Duramax';
    if (/^(Ram|Dodge)$/i.test(mk) && (v === '6.7' || v === '5.9')) return 'Cummins';
    if (NIS.test(mk) && v === '5.0') return 'Cummins';
    if (FCA.test(mk) && v === '3.0') return 'EcoDiesel';
    if (VAG.test(mk)) return 'TDI';
    return '';
  }
  if (FRD.test(mk)) {
    if (/EcoBoost/i.test(tr)) return 'EcoBoost';
    if (['1.0', '1.5', '1.6', '2.3', '2.7'].includes(v) && y >= 2013) return 'EcoBoost';
    if (v === '2.0') return /Focus|Fiesta/i.test(md) && !/ST\b/.test(tr) ? '' : y >= 2013 ? 'EcoBoost' : '';
    if (v === '3.5') return /F-?150|Expedition|Navigator|Transit/i.test(md) && y >= 2011 ? 'EcoBoost' : '';
    if (v === '5.0' && y >= 2011) return 'Coyote';
    if (v === '5.4' || v === '6.8') return 'Triton';
    if (v === '6.2' && c === 8) return 'Boss';
    if (v === '7.3' && y >= 2020) return 'Godzilla';
    if (v === '3.7' || (v === '3.3' && y >= 2018)) return 'Cyclone';
    return '';
  }
  if (GM.test(mk)) {
    if (v === '6.2' && /Corvette|Camaro/i.test(md)) return '';
    if (['5.3', '6.2', '4.3'].includes(v) && c >= 6) return y >= 2014 ? 'EcoTec3' : 'Vortec';
    if (['1.2', '1.3', '1.4', '1.5'].includes(v) && y >= 2011 && !/Spark/i.test(md)) return T('турбо');
    if (v === '4.8' || v === '6.0') return 'Vortec';
    if (v === '2.7' && c === 4) return 'TurboMax';
    if (v === '2.4' && c === 4) return 'Ecotec';
    return '';
  }
  if (FCA.test(mk)) {
    if (v === '5.7' || v === '6.4') return 'HEMI';
    if (v === '6.2' && c === 8) return 'HEMI Hellcat';
    if (v === '3.6') return 'Pentastar';
    if (v === '2.4' && y >= 2013) return 'Tigershark';
    if (v === '4.7' || v === '3.7') return 'PowerTech';
    return '';
  }
  if (TOY.test(mk)) {
    return ({ '1.8': '2ZR', '2.4': '2AZ', '2.7': '2TR', '3.5': '2GR', '4.0': '1GR', '3.3': '3MZ', '4.7': '2UZ', '4.6': '1UR', '5.7': '3UR' })[v]
      || (v === '2.5' && c === 4 ? (y >= 2019 ? 'A25A' : '2AR') : '')
      || (v === '2.0' && c === 4 ? (y >= 2019 ? 'M20A' : '3ZR') : '')
      || (v === '3.4' ? (y >= 2022 ? 'V35A турбо' : '5VZ') : '');
  }
  if (HON.test(mk)) {
    if (v === '1.5') return y >= 2016 ? 'L15B турбо' : 'L15';
    if (v === '2.3' && /RDX/i.test(md)) return 'K23 ' + T('турбо');
    return ({ '2.0': 'K20', '2.4': 'K24', '3.5': 'J35', '1.8': 'R18', '3.2': 'J32' })[v] || '';
  }
  if (NIS.test(mk)) {
    if (v === '2.5' && c === 4) return /Altima/i.test(md) && y >= 2019 ? 'PR25' : 'QR25';
    if (v === '1.5' && c === 3) return 'VC-Turbo';
    if (v === '3.0' && c === 6) return 'VR30 турбо';
    return ({ '1.8': 'MRA8', '1.6': 'HR16', '2.0': 'MR20', '3.5': 'VQ35', '3.7': 'VQ37', '4.0': 'VQ40', '3.8': 'VQ38', '5.6': 'VK56' })[v] || '';
  }
  if (HK.test(mk)) {
    if (v === '2.4') return 'Theta II';
    if (v === '2.5' && y >= 2020) return 'Smartstream';
    if (v === '1.6' && y >= 2020 && /K5|Sonata|Seltos|Kona/i.test(md)) return T('турбо');
    return ({ '1.6': 'Gamma', '1.8': 'Nu', '3.3': 'Lambda', '3.5': 'Lambda', '3.8': 'Lambda', '5.0': 'Tau' })[v] || '';
  }
  if (/^BMW$/i.test(mk)) {
    if (v === '3.0' && c === 6) return y >= 2011 ? 'турбо' : '';
    if (v === '2.0') return 'турбо';
    if (v === '4.4') return 'битурбо';
    return '';
  }
  if (VAG.test(mk)) {
    if (v === '2.0' && /Jetta|Beetle|Golf/i.test(md) && y <= 2014 && !/GLI|GTI|TSI|Turbo/i.test(tr)) return '';
    if (['1.4', '1.5', '1.8', '2.0'].includes(v) && y >= 2009) return /Audi/i.test(mk) ? 'TFSI' : 'TSI';
    if (v === '3.6') return 'VR6';
    return '';
  }
  if (/^Mercedes/i.test(mk)) { if (v === '2.0') return 'турбо'; if ((v === '4.6' || v === '4.7') && y >= 2011) return 'битурбо'; return ''; }
  if (/^Volvo$/i.test(mk) && v === '2.0') return T('турбо');
  if (/^Subaru$/i.test(mk)) return v === '2.4' ? 'Boxer турбо' : 'Boxer';
  if (/^Mazda$/i.test(mk) && (v === '2.0' || v === '2.5') && y >= 2014) return 'Skyactiv';
  return '';
}
function engineTag(x) {
  if (/^Tesla$/i.test(x.mk || '')) return T('электро');
  const p = engParse(x); if (!p || p.v === '0.0') return '';
  const inl = /^(BMW|INEOS)$/i.test(x.mk || '') || (/^Volvo$/i.test(x.mk || '') && p.c === 6);
  const lay = p.c >= 6 ? (inl && p.c === 6 ? 'I6' : 'V' + p.c) : '';
  let nm = engName(x, p.v, p.c, p.f);
  if (/\b\d\.\dT\b|Turbo/i.test(String(x.tr || '') + ' ' + (x.st || '')) && !/турбо|Turbo|EcoBoost|TSI|TFSI|TurboMax/i.test(nm)) nm = (nm ? nm + ' ' : '') + T('турбо');
  return [p.v, lay, nm, /diesel/i.test(p.f) ? T('дизель') : ''].filter(Boolean).join(' ');
}
function carTitle(x) {
  const eng = engineTag(x);
  // из комплектации убираем то, что уже сказано про мотор и кузов
  const trim = String(x.st || '').replace(/\b\d\.\d(L|T)?\b|\b[VI]\d\b|\b\d-cyl\b|\b\d-Spd\b|\b(AT|MT|CVT)\b|\(Natl\)|\b[24]dr\b|\bSdn\b|\bSedan\b/gi, ' ').replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
  return [[x.y, x.mk, x.md].filter(Boolean).join(' '), eng, trim].filter(Boolean).join('\u00a0· ');
}
function fmtDate(id) { const p = String(id || '').split('-'); return p.length === 3 ? p[2] + '.' + p[1] : ''; }
function lotUrl(x) { return x.u ? x.u : x.s ? 'https://www.edgepipeline.com/components/vehicle/detail/' + x.s : ''; }
function favKey(x) { return (x._d || S.date) + '|' + x.k; }
function isFav(x) { return !!((x.vin && S.favs[x.vin]) || S.favs[favKey(x)]); }
function noteOf(x) { const n = x.vin && S.notes[x.vin]; return n && n.text ? n : null; }
// что важно для торгов из текста заметки: «больше не смотреть», своя цена («бить до 3.8», «до 5-6», «ммр 3к»), WS (wholesale)
function noteFlags(n) {
  if (!n || !n.text) return null;
  const s = n.text, k = v => { v = parseFloat(String(v).replace(',', '.')); return v < 100 ? Math.round(v * 1000) : Math.round(v); };
  const o = {};
  if (/не\s*(с[мио]+тр|брать)|мусорк|больше\s+не/i.test(s)) o.stop = true;
  let m = s.match(/(?:бить|бьем|бьём|дать|брать|давать)[^\d.]{0,20}?(?:до|макс)?\s*(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*(\d+(?:[.,]\d+)?))?\s*(?:к|k|тыщ|тыс)?/i)
    || s.match(/(?:^|[^а-яё])до\s*(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*(\d+(?:[.,]\d+)?))?\s*(?:к|k|тыщ|тыс)?/i)
    || s.match(/ммр\s*(\d+(?:[.,]\d+)?)\s*(?:к|k)/i);
  if (m) { const v = k(m[2] || m[1]); if (v >= 300 && v <= 200000) o.bid = v; }
  if (/дешев|дёшево|не\s*дорого/i.test(s) && !o.bid) o.cheap = true;
  m = s.match(/(?:\bWS|wholesale)\s*\$?\s*(\d{3,6})/i); if (m) o.ws = +m[1];
  if (/нет\s+(на\s+месте|в\s+линии)/i.test(s)) o.away = true;
  return Object.keys(o).length ? o : null;
}
function noteWho(n) { if (!n || !n.by) return ''; const t = n.updatedAt ? new Date(n.updatedAt) : null; const when = t && !isNaN(t) ? t.toLocaleString(LOCALE, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''; return (n.cby && n.cby !== n.by ? T('Написал ') + n.cby + ', ' + T('изменил ') : T('Написал ')) + n.by + (when ? ', ' + when : ''); }
function noteStatus(n) { const Y = window.Sync && Sync.st; if (n && n.by) return noteWho(n); if (Y && Y.user) return T('Общая заметка: увидят все, кто вошёл.'); if (Y && Y.on) return T('Сейчас только на этом устройстве. Войдите через Google во вкладке «Ещё», чтобы заметку видели все.'); return T('Хранится на этом телефоне и привязана к VIN.'); }
// номер лота = линия + номер: «D-0054» → ['D', 0, 54], «11-0078» → ['', 11, 78]
function runKey(r) { const m = String(r || '').replace(/\s/g, '').match(/^([A-Za-z]*)(\d*)[-\/]?(\d*)$/); return m ? [m[1].toUpperCase(), +m[2] || 0, +m[3] || 0] : [String(r || ''), 0, 0]; }
function annText(x) { return (LANG === 'en' || LANG === 'es') ? (x.a || x.ar || '') : (x.ar || x.a || ''); }
function hl(x) { const a = annText(x); return a.split(/;\s*/).filter(Boolean).map(t => HOT_R.test(t) ? '<span class="hot-r">' + E(t) + '</span>' : HOT_Y.test(t) ? '<span class="hot-y">' + E(t) + '</span>' : E(t)).join('; '); }
function hasAnn(x) { const a = x.a || x.ar || ''; return a && !/^\s*(GREEN LIGHT|AS[- ]IS,?)\s*$/i.test(a); }
function profCls(x) { return x.prof == null ? '' : x.prof >= (x.margin || 1000) ? 'pos' : x.prof > 0 ? 'mid' : 'neg'; }
function chance(x) { if (x.max == null || !x.w) return null; const r = x.max / x.w; return r >= 1 ? ['good', T('высокий')] : r >= .85 ? ['warn', T('средний')] : ['bad', T('низкий')]; }
function lightChip(x) {
  if (x.auc === 'CMX') return (x.mech ? '<span class="chip bad">' + T('Дефект двигателя/КПП') + '</span>' : '') + (x.sel ? '<span class="chip good">CarMax Select</span>' : '') + (x.arbx ? '<span class="chip good">ARBX Plus</span>' : '');
  if (x.l === 'Green') return '<span class="chip good">' + T('Зелёный свет') + '</span>';
  if (String(x.l || '').includes('Red')) return '<span class="chip bad">' + T('Красный свет') + '</span>';
  if (x.l === 'Yellow') return '<span class="chip warn">' + T('Жёлтый свет') + '</span>';
  return '';
}
function titleChip(x) {
  if (x.ttl) return '<span class="chip ' + (x.ttlbad ? 'bad' : 'good') + '">' + E(x.ttl) + '</span>';
  if (x.cls === 'salvage') return '<span class="chip bad">' + T('Salvage / без тайтла') + '</span>';
  return '';
}
function factText(x) {
  if (!S.d.results) return '';
  if (x.fact) { const pr = x.sale != null && !isInop(x) ? x.sale - x.fact - FEE : null; return '<p class="fact"><b>' + T('Продана за ') + M(x.fact) + '</b>' + (x.w ? ', ' + Math.round(100 * x.fact / x.w) + T('% от MMR') : '') + (pr != null ? T('. Прибыль была бы ') + M(pr) : '') + (x.max != null ? (x.max >= x.fact ? T('. Наша ставка брала.') : T('. Наша ставка не брала.')) : '') + '</p>'; }
  if (x.ss) return '<p class="fact">' + E(SS[x.ss] || x.ss) + (x.ss === 'offer' && x.bnf ? ': ' + M(x.bnf) + (x.w ? ', ' + Math.round(100 * x.bnf / x.w) + T('% от MMR') : '') : '') + (x.ss === 'rerun' && x.rr ? T(', лот ') + E(x.rr) : '') + '</p>';
  return '';
}

/* ---------- неходячие: линии, где аукцион продаёт машины не на ходу ---------- */
// AAA - Central Houston: линия 7, AAA - Houston и AutoNation (пятница): линия T (правила Максата). Другие аукционы добавить сюда, когда станут известны их линии.
const INOP_LANES = { AAA: ['7'], AAH: ['T'], ANA: ['T'] };
function lane(x) { return String(x.run || '').split('-')[0].trim(); }
function inopLane(x) { return (INOP_LANES[x.auc] || []).includes(lane(x)); }
function isInop(x) { return x.cls === 'noinop' || inopLane(x); }
/* ---------- подбор для Максата: фильтр и порядок (комментарии «жене на 3–4 мес.» в карточках убраны 17.11 по просьбе Максата, машину уже купили) ----------
   Ставка в ноль = цена продажи через 3–4 мес. (наша цена продажи −4% за время и пробег) − сбор − запас на обслуживание.
   Надёжность по марке/мотору, возраст, пробег, свет, история, заметки и OBD дают комментарий и порядок в списке. */
const WIFE_RISK = [
  [/Hyundai|Kia/, /(Sonata|Optima|Santa Fe|Sorento|Sportage|Tucson|Forte|Elantra|Soul)/, y => y >= 2011 && y <= 2019, 'мотор Theta II/Nu GDI этих лет: известны задиры и отзывные клины. Проверить, делали ли отзыв (продлённая гарантия)', 2],
  [/Hyundai|Kia/, /./, y => true, 'надёжные в целом, ремонт недорогой', 0],
  [/Toyota/, /./, y => true, 'самая надёжная марка для такой задачи', -1],
  [/Honda/, /(Odyssey|Pilot|Accord|Ridgeline)/, y => y >= 2008 && y <= 2017, 'V6 с отключением цилиндров (VCM): бывает расход масла; в остальном надёжная', 0],
  [/Honda/, /(CR-V|Civic|HR-V|Fit)/, y => y >= 2014 && y <= 2020, 'вариатор CVT: менять жидкость; 1.5 турбо CR-V 2017–2019 — масло с бензином', 0],
  [/Honda/, /./, y => true, 'надёжная марка', -1],
  [/Volkswagen|Audi/, /./, y => y <= 2012, '2.0 турбо старых лет: цепь ГРМ и расход масла, ремонт $1500–3000', 2],
  [/Volkswagen|Audi/, /./, y => true, 'немец: DSG, цепь/помпа, электрика. Мелкие поломки вероятны, ремонт дороже японцев', 1],
  [/BMW/, /./, y => true, 'BMW: течи масла, охлаждение, цепь ГРМ на N20/N26. За 3–4 мес. вероятны вложения $500–1500', 2],
  [/Mercedes/, /./, y => true, 'Mercedes: дорогой сервис, электроника, пневмоподвеска на старших. Вероятны вложения', 2],
];
const WIFE_RES = { Toyota: 300, Honda: 300, Hyundai: 500, Kia: 500, Volkswagen: 700, Audi: 900, BMW: 1000, Mercedes: 1000 };
const _we = new Map();
function wifeEval(x) {
  if (_we.has(x)) return _we.get(x);
  const mk = String(x.mk || ''), md = String(x.md || ''), y = +x.y || 0, age = 2026 - y, o = +x.o || 0;
  const notes = []; let pen = 0;
  const r = WIFE_RISK.find(r => r[0].test(mk) && r[1].test(md) && r[2](y));
  if (r) { notes.push(x.risk ? x.risk.split(/(?<=[.!])\s+/).slice(0, 2).join(' ') : r[3]); pen += r[4]; }
  if (o > 180000) { notes.push('пробег ' + N(o) + ' mi: много, износ подвески и мотора'); pen += 2; }
  else if (o > 140000) { notes.push('пробег ' + N(o) + ' mi: выше среднего'); pen += 1; }
  else if (o > 500 && o < 90000) { notes.push('небольшой пробег'); pen -= 1; }
  if (age >= 16) { notes.push(y + ' год: старая, резинки и пластик стареют'); pen += 1; }
  if (String(x.l || '').includes('Red')) { notes.push('красный свет: продаётся как есть, без гарантии хода и КПП'); pen += 3; }
  else if (x.l === 'Green') pen -= 1;
  if (x.g) { const g = parseFloat(x.g); if (g < 3) { notes.push('оценка ' + x.g + ': плохое состояние'); pen += 1; } }
  if (x.ttlbad || x.cls === 'salvage') { notes.push('проблемный тайтл: продать потом сложнее'); pen += 3; }
  if (x.ar || x.a) notes.push('пометка аукциона: ' + annText(x));
  if (/rental|прокат/i.test(x.a || '')) { notes.push('прокатная: пробег в основном городской, при перепродаже небольшой дисконт'); }
  if (x.hist) { notes.push('пометка в истории: дисконт при продаже'); pen += 1; }
  if (/рам|frame/i.test(x.cr || '')) { notes.push('по отчёту повреждение рамы'); pen += 3; }
  const nf = noteFlags(noteOf(x)); if (nf && nf.stop) { notes.push('по заметке: не смотреть'); pen += 3; }
  const ob = obdOf(x), ov = ob && window.OBD && OBD.verdict(ob.codes, x.mk); if (ov) { notes.push('OBD: ' + OBD.SEV[ov.s][1]); pen += ov.s === 3 ? 3 : ov.s === 2 ? 1 : 0; }
  const res = (WIFE_RES[Object.keys(WIFE_RES).find(k => mk.startsWith(k))] || 600) + (o > 140000 ? 400 : 0);
  let max = null, sale3 = null, ok = null;
  if (x.sale != null) {
    sale3 = Math.round(x.sale * .96 / 50) * 50;
    max = Math.max(0, Math.floor((sale3 - FEE - res) / 50) * 50);
    if (x.w) { ok = max >= x.w ? 'easy' : max >= .85 * x.w ? 'tight' : 'no'; if (ok === 'no') { notes.push('в ноль выйти можно только при ставке сильно ниже MMR, шанс купить низкий'); pen += 1; } else if (ok === 'easy') pen -= 1; }
    if (x.floor && x.floor > max) notes.push('floor price ' + M(x.floor) + ' выше ставки в ноль: дешевле, скорее всего, не отдадут');
  } else notes.push('нет оценки цены продажи');
  const lv = pen >= 4 ? 'bad' : pen >= 2 ? 'warn' : 'ok';
  const score = -pen * 10 + (ok === 'easy' ? 8 : ok === 'tight' ? 3 : 0) + (x.sale ? Math.min(5, (max - (x.w || 0)) / 500) : -20);
  const out = { lv, max, sale3, res, ok, notes, score, word: lv === 'ok' ? 'подходит' : lv === 'warn' ? 'с оговорками' : 'рискованно' };
  _we.set(x, out); return out;
}
/* заметка перекупа и мастера: база по поколениям (x.risk) + то, что видно по этой машине */
function proCard(x) {
  const add = [], age = Math.max(.5, new Date().getFullYear() - (x.y || 0) + .5), mpy = x.o > 500 ? x.o / age : 0;
  if (mpy > 20000) add.push(T('Пробег большой для возраста, около ') + N(Math.round(mpy / 1000)) + T(' тыс. миль в год: трасса, доставка или такси. Смотри износ сидения водителя, руля и педалей, чтобы понять, не скручено ли.'));
  else if (mpy && mpy < 6000 && age > 3) add.push(T('Ездила мало, около ') + N(Math.max(1, Math.floor(mpy / 1000))) + T(' тыс. миль в год. Проверь, не стояла ли: дата на шинах, ржавые диски тормозов, сухие сальники и течи после долгого простоя.'));
  if (/rental|прокат/i.test(x.a || '')) add.push(T('Бывшая прокатная: ТО по регламенту, но езда жёсткая. Покупатели просят скидку, в объявлении лучше не скрывать.'));
  if (/fleet|флит/i.test(x.a || '')) add.push(T('Корпоративная (была в автопарке компании): обычно обслужена по регламенту, но салон и кузов уставшие.'));
  if (x.ttlbad || x.cls === 'salvage') add.push(T('Тайтл с пометкой: продавать дольше и дешевле на 20–40%, кредит покупателю дадут не все банки.'));
  if (x.arbx) add.push(T('ARBX PLUS: есть арбитраж на мотор и коробку, это страховка для тебя.'));
  if (x.past && x.past.length > 1) add.push(T('Гуляет по аукционам уже ') + x.past.length + T(' раз: кто-то уже смотрел и не купил. Ищи, что их отпугнуло.'));
  if (!x.risk && !add.length) return '';
  return '<div class="d-card pro"><h3>' + T('Заметка перекупа и мастера') + '</h3>' + (x.risk ? '<p>' + E(x.risk) + '</p>' : '') + (add.length ? '<ul>' + add.map(t => '<li>' + E(t) + '</li>').join('') + '</ul>' : '') + '<p class="muted">' + T('По жалобам владельцев с форумов, отзывам NHTSA и практике перепродажи в Хьюстоне. Цены ремонта ориентировочные, в прибыль не входят.') + '</p></div>';
}
function isMax() { return !!(window.Sync && Sync.isAdmin && Sync.isAdmin()); }
function wifeOn() { return S.tab === 'lots' && S.f.quick === 'seven' && isMax(); }
function wifeHtml(x, full) {
  const v = wifeEval(x);
  const head = '<b>' + T('Жене на 3–4 мес.: ') + v.word + '</b>' + (v.max != null ? '. ' + T('Бить до ') + M(v.max) + T(' (с ') + T('сбором ') + M(v.max + FEE) + ')' : '');
  if (!full) return '<div class="wife ' + v.lv + '">' + head + '<span>' + E(v.notes.join('; ')) + '</span></div>';
  return '<div class="d-card wife-d ' + v.lv + '"><h3>' + T('Подбор для Максата') + '</h3><p>' + head + '</p>'
    + (v.sale3 != null ? '<p class="muted">' + T('Продажа через 3–4 мес. ≈ ') + M(v.sale3) + ' − ' + T('сбор ') + M(FEE) + ' − ' + T('запас на обслуживание ') + M(v.res) + ' = ' + T('ставка в ноль ') + M(v.max) + (x.w ? '. MMR ' + M(x.w) : '') + '</p>' : '')
    + '<ul>' + v.notes.map(n => '<li>' + E(n) + '</li>').join('') + '</ul></div>';
}
/* ---------- карточка лота ---------- */
const VERDICT = { 'Основная': ['v-buy', T('Брать')], 'Флип': ['v-flip', T('Флип')], 'Дорого': ['v-exp', T('Дорого')] };
function statusLine(x) {
  const it = [];
  const add = (c, t) => it.push('<span class="st ' + c + '"><i></i>' + t + '</span>');
  if (x.ttl) add(x.ttlbad ? 'bad' : 'ok', E(x.ttl));
  else if (x.cls === 'salvage') add('bad', T('Salvage / без тайтла'));
  if (x.t && x.auc !== 'H1C' && x.t !== 'At Auction') add('warn', T('Тайтла нет на площадке'));
  if (inopLane(x)) add('bad', T('Неходячая, линия') + ' ' + E(lane(x)));
  else if (x.cls === 'noinop') add('bad', T('Не на ходу / нет ключа'));
  if (x.hist) { const why = annText(x).split(/;\s*/).filter(t => HOT_Y.test(t) || HOT_R.test(t) || /угон|пробег|доработ|тотал|flood/i.test(t)); add('bad', why.length ? T('История: ') + E(why.slice(0, 2).join(', ')) : /серьёзн/.test(x.hx || '') ? T('Серьёзное ДТП в истории') : T('Пометка в истории')); }
  else if (ANN_MARK.test(x.a || '')) add('warn', E(annText(x).split(/;\s*/).filter(t => !/свет|гаранти|тайтл на месте/i.test(t)).join(', ')));
  if (x.auc === 'CMX' && x.mech) add('bad', T('Дефект двигателя/КПП'));
  if (x.l === 'Green') add('ok', T('Зелёный свет')); else if (String(x.l || '').includes('Red')) add('bad', T('Красный свет')); else if (x.l === 'Yellow') add('warn', T('Жёлтый свет'));
  if (x.g) { const g = parseFloat(x.g); add(g >= 4 ? 'ok' : g < 3 ? 'bad' : 'warn', T('Оценка ') + E(x.g)); }
  const nf = noteFlags(noteOf(x));
  if (nf) {
    if (nf.stop) add('bad', T('По заметке: не смотреть'));
    if (nf.away) add('warn', T('По заметке: не было на месте'));
    if (nf.bid) add('warn', T('По заметке: бить до ') + M(nf.bid));
    else if (nf.cheap) add('warn', T('По заметке: только дёшево'));
    if (nf.ws) add('ok', 'WS ' + M(nf.ws));
  }
  if (x.floor) add(x.max != null && x.floor > x.max ? 'warn' : '', T('Floor price ') + M(x.floor) + (x.max != null && x.floor > x.max ? T(', выше ставки') : '') + (x.cons ? ' · ' + E(x.cons) : ''));
  { const fr = flRes(x); if (fr) add(fr.c, E(fr.t)); }
  const ob = obdOf(x), ov = ob && window.OBD && OBD.verdict(ob.codes, x.mk);
  if (ov) add(OBD.SEV[ov.s][0], 'OBD: ' + ob.codes.length + ' ' + T(ob.codes.length === 1 ? 'ошибка' : ob.codes.length < 5 ? 'ошибки' : 'ошибок') + ', ' + T(OBD.SEV[ov.s][1]));
  else if (ob && ob.shots.length) add('warn', T('OBD: скриншот без кодов'));
  return it.join('');
}
/* прошлые появления машины на торгах: продана / ушла на оффер / не продана */
function pastRes(p) {
  if (p.s === 'offer') return '<b class="offer">' + (p.p ? T('ушла на оффер за') + ' ' + M(p.p) : T('ушла на оффер')) + '. ' + T('Не отдали') + '</b>' + (p.p ? '' : ' · ' + T('сумма неизвестна'));
  if (p.s === 'nosale') return T('не продана');
  if (p.s === 'gone') return T('снята');
  if (p.p) return T('продана за') + ' ' + M(p.p) + ' · <span class="muted">' + T('снова выставлена: сделка сорвалась или машину перепродают') + '</span>';
  return T('итога нет в базе');
}
function pastHead(x) {
  const P = x.past, c = s => P.filter(p => p.s === s && (s !== 'sold' || p.p)).length;
  const sold = c('sold'), off = c('offer'), no = c('nosale');
  const parts = [];
  if (sold) parts.push(T('продана') + ' ' + sold + '×');
  if (off) parts.push(T('на оффер') + ' ' + off + '×');
  if (no) parts.push(T('не продана') + ' ' + no + '×');
  return T('Уже была на торгах') + ' ' + P.length + '×' + (parts.length ? ' · ' + parts.join(', ') : '');
}
function pastCons(p, x) {
  const n = s => String(s || '').trim().toLowerCase();
  if (!x) return '';
  if (p.cn && x.cons) return (n(p.cn).startsWith(n(x.cons)) || n(x.cons).startsWith(n(p.cn))) ? '<br><span class="pc same">' + T('Тот же продавец: ') + E(x.cons) + '</span>' : '<br><span class="pc diff">' + T('Другой продавец: был ') + E(p.cn) + T(', сейчас ') + E(x.cons) + '</span>';
  if (p.cn) return '<br><span class="pc">' + T('Продавец тогда: ') + E(p.cn) + T(', сейчас не указан') + '</span>';
  if (x.cons) return '<br><span class="pc">' + T('Продавец сейчас: ') + E(x.cons) + T(', тогда не указан') + '</span>';
  return '<br><span class="pc muted">' + T('Продавца аукцион не показывает') + '</span>';
}
function pastLine(p, x) { return fmtDate(p.d) + ' · ' + E(p.a) + (p.run ? ', ' + T('лот') + ' ' + E(p.run) : '') + ' — ' + pastRes(p) + (p.q ? ' · ' + T('вероятно та же машина') : '') + pastCons(p, x); }
function seenLv(x) { const n = x.past ? x.past.length : 0; return n >= 3 ? 'sv3' : n === 2 ? 'sv2' : 'sv1'; }
function pastCard(x) {
  if (!x.past || !x.past.length) return '';
  return '<div class="seen-pv"><b>' + pastHead(x) + '</b>' + x.past.slice(-3).map(p => '<span>' + pastLine(p, x) + '</span>').join('') + '</div>';
}
function hotLine(x) {
  if (x.hist) return '';
  const a = (hasAnn(x) ? annText(x) : '') || '';
  const hot = a.split(/;\s*/).filter(t => HOT_R.test(t) || HOT_Y.test(t));
  if (!hot.length && x.whyn && (HOT_R.test(x.whyn) || HOT_Y.test(x.whyn))) hot.push(x.whyn);
  return hot.length ? '<p class="warnline">' + hot.map(t => '<span class="' + (HOT_R.test(t) ? 'hot-r' : 'hot-y') + '">' + E(t) + '</span>').join(' ') + '</p>' : '';
}
/* главное фото лота с EDGE (CDN autolookout, превью 400×300) */
// номер фото на CDN EDGE растёт со временем загрузки: чем больше, тем позже машину выставили
function phId(x) { if (!x.ph) return -1; const p = x.ph.split('/'); return +(p[1] + p[2]) || -1; }
function photoUrl(x) { if (x.img) return x.img; if (!x.ph) return ''; const p = x.ph.split('/'); const sf = p.length > 3 ? p.pop() : '00'; return 'https://file3.autolookout.net/' + p.join('/') + '/O3Jlc29sdXRpb246NDAweDMwMDs=/' + sf; }
const PH_S = 'O3Jlc29sdXRpb246NDAweDMwMDs=', PH_L = 'O3Jlc29sdXRpb246MTAyNHg3Njg7';
// CarMax: номер машины в адресе главного фото; остальные снимки и запись двигателя лежат рядом на img2.carmax.com
function cmxStock(x) { const m = /\/assets\/(\d+)\//.exec(x.img || ''); return m ? m[1] : ''; }
function photoList(x) {
  if (x.img) { const st = cmxStock(x); return [x.img].concat(st && x.pp ? x.pp.map(n => 'https://img2.carmax.com/assets/' + st + '/image/' + n + '.jpg?width=1024') : []); }
  if (!x.ph) return [];
  const p = x.ph.split('/'), pre = p[0] + '/' + p[1];
  return [p.slice(0, 3).join('/') + '/' + (p[3] || '00')].concat((x.pp || []).map(s => { const q = s.split('/'); return q.length > 2 ? s : pre + '/' + s; }));
}
function phUrl(path, big) { if (/^https?:/.test(path)) return path; const p = path.split('/'); return 'https://file3.autolookout.net/' + p.slice(0, 3).join('/') + '/' + (big ? PH_L : PH_S) + '/' + (p[3] || '00'); }
function photo(x, cls, lazy) { const u = photoUrl(x); return u ? '<img class="' + cls + '" src="' + u + '" alt="" referrerpolicy="no-referrer" decoding="async"' + (lazy ? ' loading="lazy"' : '') + ' onerror="if(/\\/00$/.test(this.src)&&!this.dataset.f){this.dataset.f=1;this.src=this.src.replace(/00$/,\'01\')}else this.remove()">' : ''; }
/* сравнение floor price с ценой, за которую машину отдали сразу на аукционе (без оффера), по пост-сейлу */
function flRes(x) {
  if (!x.floor || x.ss !== 'sold' || !x.fact) return null;
  const d = x.fact - x.floor, lim = Math.max(500, Math.round(x.floor * .05));
  const c = d <= 0 ? 'ok' : d <= lim ? 'warn' : 'bad';
  const t = d < 0 ? T('Отдали сразу за ') + M(x.fact) + ', ' + M(-d).replace(/^/, '−') + T(' от floor') : d === 0 ? T('Отдали сразу за ') + M(x.fact) + T(', ровно floor') : T('Отдали сразу за ') + M(x.fact) + ', +' + M(d) + T(' к floor');
  return { c, t, d };
}
function flResTag(x) { const r = flRes(x); return r ? '<p class="fl-res ' + r.c + '">' + E(r.t) + '</p>' : ''; }
/* ретейл Хьюстона (cars.com, 50 миль): цена такой же машины с этим пробегом, разброс, сколько объявлений и дней продаётся */
function rtLine(x, full) {
  const r = x.rt; if (!r) return '';
  const dom = r.dom ? T(', продаётся ~') + r.dom + T(' дн.') : '';
  if (!full) return '<p class="rt-l">' + T('Ретейл Хьюстон ≈ ') + '<b>' + M(r.est) + '</b> · ' + r.n + T(' объявл.') + dom + '</p>';
  const gap = x.w ? r.est - x.w : null;
  return '<div class="d-card rt-d"><h3>' + T('Ретейл в Хьюстоне') + '</h3>'
    + '<div class="grid6"><div class="hl"><b>' + M(r.est) + '</b><span>' + T('такая же с пробегом ') + (x.o ? N(x.o) + ' mi' : '') + '</span></div><div><b>' + M(r.med) + '</b><span>' + T('медиана объявлений') + (r.mi ? ', ' + N(r.mi) + ' mi' : '') + '</span></div><div><b>' + M(r.lo) + '–' + M(r.hi) + '</b><span>' + T('половина объявлений в этом коридоре') + '</span></div>'
    + '<div><b>' + r.n + '</b><span>' + T('объявлений в 50 милях') + '</span></div><div><b>' + (r.dom ? r.dom + T(' дн.') : '—') + '</b><span>' + (r.dom ? T('в среднем висит объявление (по ') + r.domn + ')' : T('срок продажи: копим данные, появится через 1–2 недели')) + '</span></div>'
    + (gap != null ? '<div><b class="' + (gap > 0 ? 'pos' : 'neg') + '">' + (gap > 0 ? '+' : '') + M(gap) + '</b><span>' + T('ретейл минус MMR') + '</span></div>' : '') + '</div>'
    + '<p class="muted">' + T('Подержанные машины этого года и модели на cars.com в 50 милях от центра Хьюстона, обновлено ') + E(fmtDate(r.at)) + '. ' + (r.n < 4 ? T('Объявлений мало: цифра приблизительная.') : '') + '</p></div>';
}
/* звук двигателя CarMax: только запись, без оценки */
function sndUrl(x) { const st = cmxStock(x); return x.au && st ? 'https://img2.carmax.com/assets/' + st + '/audio/' + x.au + '.m4a' : ''; }
function sndLine(x, fd) {
  if (!sndUrl(x)) return '';
  return '<div class="snd-l"><button class="snd-b" data-au="' + E(x.k) + '"' + (fd || '') + ' aria-label="' + T('Слушать двигатель') + '">▶</button><span class="snd-t">' + T('Звук двигателя') + '</span></div>';
}
function sndCard(x) {
  const u = sndUrl(x); if (!u) return '';
  return '<div class="d-card snd-d"><h3>' + T('Звук двигателя') + '</h3><audio controls preload="none" src="' + E(u) + '"></audio></div>';
}
let sndA = null, sndBtn = null;
function playSnd(btn, x) {
  const u = sndUrl(x); if (!u) return;
  if (sndA && sndBtn === btn && !sndA.paused) { sndA.pause(); btn.textContent = '▶'; return; }
  if (sndA) { sndA.pause(); if (sndBtn) sndBtn.textContent = '▶'; }
  sndA = new Audio(u); sndBtn = btn; btn.textContent = '❚❚';
  sndA.onended = sndA.onerror = () => { btn.textContent = '▶'; };
  sndA.play().catch(() => { btn.textContent = '▶'; });
}
function thumbBox(x, fd) {
  const n = photoList(x).length; if (!n) return '';
  return '<button class="thumb-w" data-gal="' + E(x.k) + '"' + (fd || '') + ' aria-label="' + T('Фото') + ' (' + n + ')">' + photo(x, 'thumb', true) + (n > 1 ? '<i>' + n + '</i>' : '') + '</button>';
}
const LIGHT = { Green: ['g', 'Зелёный свет'], Yellow: ['y', 'Жёлтый свет'], Red: ['r', 'Красный свет'], Blue: ['b', 'Синий свет: продаётся как есть'] };
function lightDot(x) {
  if (x.auc === 'CMX') return x.mech ? '<span class="ldot r" title="' + T('Дефект двигателя/КПП') + '" aria-label="' + T('Дефект двигателя/КПП') + '"></span>' : '';
  const k = String(x.l || '').includes('Red') ? 'Red' : String(x.l || '').includes('Blue') ? 'Blue' : x.l; const v = LIGHT[k]; if (!v) return '';
  return '<span class="ldot ' + v[0] + '" title="' + T(v[1]) + '" aria-label="' + T(v[1]) + '"></span>';
}
function lotCard(x) {
  const flOn = S.tab === 'lots' && S.f.quick === 'floor' && !!x.floor;
  const n = noteOf(x), v = VERDICT[x.stat], fav = isFav(x), fd = x._d && x._d !== S.date ? ' data-fd="' + E(x._d) + '"' : '';
  return '<article class="lot' + (x.past && x.past.length ? ' seen ' + seenLv(x) : '') + '" role="button" tabindex="0" data-lot="' + E(x.k) + '"' + fd + '>'
    + '<div class="lot-top">' + lightDot(x) + '<span class="run">' + E(x.run) + '</span><span class="where">' + E(AUC[x.auc] || x.auc) + ' · ' + slot(x) + '</span>' + (v ? '<span class="verdict ' + v[0] + '">' + v[1] + '</span>' : '') + '</div>'
    + '<button class="star' + (fav ? ' on' : '') + '" data-fav="' + E(x.k) + '"' + fd + ' aria-label="' + T('В избранное') + '" aria-pressed="' + fav + '">' + (fav ? '★' : '☆') + '</button>'
    + '<div class="lot-id">' + thumbBox(x, fd) + '<div><h3>' + E(carTitle(x)) + '</h3>'
    + '<p class="sub">' + [x.o > 500 ? N(x.o) + ' mi' : '', COLOR[x.c] || String(x.c || '').toLowerCase()].filter(Boolean).map(E).join(' · ') + '</p>' + flResTag(x) + '</div></div>'
    + (isInop(x) ? '<div class="money inop"><div class="m-main"><span>MMR' + wLab(x) + '</span><b>' + M(x.w) + '</b></div><div class="m-note">' + T('Неходячая: прибыль не считаем') + '</div></div>' : '<div class="money ' + (flOn ? 'three' : 'two') + '"><div class="m-main"><span>MMR' + wLab(x) + '</span><b>' + (x.est && x.w != null ? '≈' : '') + M(x.w) + '</b></div>' + (flOn ? '<div class="m-main"><span>Floor price</span><b class="' + (x.max != null && x.floor > x.max ? 'fl-hi' : '') + '">' + M(x.floor) + '</b></div>' : '') + '<div class="m-main"><span>' + T('Ретейл') + '</span><b>' + (x.est && x.r != null ? '≈' : '') + M(x.r) + '</b></div></div>')
    + rtLine(x)
    + sndLine(x, fd)
    + '<div class="status">' + statusLine(x) + '</div>'
    + pastCard(x)
    + hotLine(x)
    + factText(x)
    + (n ? '<p class="note-pv">' + E(n.text.slice(0, 120)) + '</p>' : '')
    + '</article>';
}

/* ---------- фильтры ---------- */
const QUICK = [['', T('Все')], ['fav', T('★ Избранное')], ['pick', T('Подборка')], ['seven', T('Подбор для Максата')], ['inop', T('Неходячие')], ['clean', T('Без пометок')], ['floor', T('С floor price')], ['past', T('Были на торгах')], ['notes', T('С заметкой')], ['hid', T('Скрытые')]];
const SORTS = [['stat', T('Сначала подборка')], ['prof', T('Прибыль больше')], ['w', T('MMR меньше')], ['wd', T('MMR больше')], ['diff', T('Ретейл − MMR больше')], ['time', T('Аукцион и время')], ['mk', T('Марка, модель, год')], ['ymm', T('Год, марка, модель')], ['run', T('Run номер')], ['o', T('Пробег меньше')], ['new', T('Недавно выставленные')], ['y', T('Год новее')]];
const STAT_ORDER = { 'Основная': 0, 'Флип': 1, 'Дорого': 2, 'Вне критериев': 3, 'Нет': 4 };
const nnv = (v, d) => v == null ? d : v;
const LOT_SORT = {
  stat: (u, v) => (nnv(STAT_ORDER[u.stat], 9) - nnv(STAT_ORDER[v.stat], 9)) || (nnv(v.prof, -1e9) - nnv(u.prof, -1e9)),
  prof: (u, v) => nnv(v.prof, -1e9) - nnv(u.prof, -1e9),
  w: (u, v) => nnv(u.w, 1e9) - nnv(v.w, 1e9),
  wd: (u, v) => nnv(v.w, -1e9) - nnv(u.w, -1e9),
  run: (u, v) => { const a1 = runKey(u.run), b1 = runKey(v.run); return String(u.auc).localeCompare(String(v.auc)) || a1[0].localeCompare(b1[0]) || a1[1] - b1[1] || a1[2] - b1[2]; },
  ymm: (u, v) => (v.y || 0) - (u.y || 0) || String(u.mk || '').localeCompare(String(v.mk || '')) || String(u.md || '').localeCompare(String(v.md || '')),
  time: (u, v) => slot(u).localeCompare(slot(v)) || LOT_SORT.run(u, v),
  new: (u, v) => phId(v) - phId(u) || LOT_SORT.run(u, v),
  mk: (u, v) => String(u.mk || '').localeCompare(String(v.mk || '')) || String(u.md || '').localeCompare(String(v.md || '')) || (v.y || 0) - (u.y || 0),
  y: (u, v) => (v.y || 0) - (u.y || 0),
  o: (u, v) => nnv(u.o, 1e9) - nnv(v.o, 1e9),
  diff: (u, v) => (v.w == null ? -1e9 : v.r - v.w) - (u.w == null ? -1e9 : u.r - u.w)
};
// свой порядок (перетаскивание в списке избранного): поле o у записи избранного, синхронизируется вместе с избранным
const favOrd = f => (f && f.o != null ? f.o : 1e9);
const FAV_SORTS = () => [['manual', T('Свой порядок')]].concat(SORTS.filter(([k]) => k !== 'stat' && k !== 'new'));
function sortFavRows(rows, key) {
  const run = LOT_SORT.run;
  return rows.sort(key === 'manual' ? (a, b) => favOrd(a[1]) - favOrd(b[1]) || run(a[2], b[2]) : (a, b) => (LOT_SORT[key] || run)(a[2], b[2]) || run(a[2], b[2]));
}
function favSortSel(id, cur) {
  return '<div class="count fav-sort"><span></span><select id="' + id + '" aria-label="' + T('Сортировка') + '">' + FAV_SORTS().map(([k, l]) => '<option value="' + k + '"' + (cur === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></div>';
}
function applyFilters(list) {
  const f = S.f, q = f.q.toLowerCase().trim(), y = +f.y || 0, o = +f.o || 0, p = +f.p || 0;
  const lotQ = q.replace(/\s/g, '').toUpperCase();
  let a = list.filter(x => {
    if (q) { const hay = (x.run + ' ' + carName(x) + ' ' + engineTag(x) + ' ' + (x.vin || '')).toLowerCase(); if (!hay.includes(q) && String(x.run).replace(/[\s-]/g, '').toUpperCase() !== lotQ.replace(/-/g, '')) return false; }
    if (f.mk.length && !f.mk.includes(x.mk)) return false;
    if (f.md.length && f.md.some(k => k.startsWith(x.mk + '|')) && !f.md.includes(x.mk + '|' + x.md)) return false;
    if (f.au && x.auc !== f.au) return false;
    if (f.cl && x.cls !== f.cl) return false;
    if (f.st && x.stat !== f.st) return false;
    if (y && !(x.y >= y)) return false;
    if (o && !(x.o <= o)) return false;
    if (p && !(x.w != null && x.w <= p)) return false;
    if (f.quick === 'hid' ? !isHidden(x) : isHidden(x)) return false;
    switch (f.quick) {
      case 'fav': return isFav(x);
      case 'pick': return x.C || x.F;
      case 'seven': return !isMax() || (MAXB.test(x.mk || '') && !isInop(x));
      case 'clean': return x.cls === 'clean' && !x.hist && !x.ttlbad && !ANN_MARK.test(x.a || '');
      case 'floor': return !!x.floor;
      case 'notes': return !!noteOf(x);
      case 'past': return !!(x.past && x.past.length);
      case 'inop': return isInop(x);
    }
    return true;
  });
  if (f.quick === 'seven' && (!f.sort || f.sort === 'stat')) a.sort((p, q) => wifeEval(q).score - wifeEval(p).score); else
  a.sort(LOT_SORT[f.sort] || LOT_SORT.stat);
  return a;
}
function activeFilterCount() { const f = S.f; return ['au', 'cl', 'st', 'y', 'o', 'p'].filter(k => f[k]).length + (f.mk.length ? 1 : 0) + (f.md.length ? 1 : 0); }

/* ---------- экраны ---------- */
const ICONS = {
  my: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/></svg>',
  fav: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/></svg>',
  picks: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/></svg>',
  lots: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/></svg>',
  results: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  flist: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 5h16M4 10h16M4 15h10M4 20h7"/><path d="M17 15l1.5 3 3 .4-2.2 2 .6 3-2.9-1.5" stroke-width="1.6"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>'
};
function tabs() {
  const t = [['home', T('Главное')], ['my', T('Мой поиск')], ['fav', T('Избранное')], ['flist', T('Список')], ['lots', T('Все лоты')]];
  if (S.d && S.d.results) t.push(['results', T('Итоги')]);
  t.push(['more', T('Ещё')]);
  if (S.tab === 'results' && !(S.d && S.d.results)) S.tab = 'home';
  $('#tabbar').innerHTML = t.map(([k, l]) => '<button data-tab="' + k + '"' + (S.tab === k ? ' aria-current="page"' : '') + '>' + ICONS[k] + '<span>' + l + '</span></button>').join('');
}
function datesBar() {
  $('#dates').innerHTML = S.index.dates.map(d => '<button data-date="' + d.id + '" aria-pressed="' + (d.id === S.date) + '">' + E(dLabel(d)) + '<small>' + E(shortAuc(d.title)) + '</small></button>').join('');
  const on = $('#dates [aria-pressed="true"]'); if (on) on.scrollIntoView({ inline: 'nearest', block: 'nearest' });
}
function shortAuc(t) { t = String(t || '').split(',')[0]; const m = t.match(/CarMax|AutoNation|AAA Houston|AAA|H1C|1st Choice|Manheim|Copart|IAA|ADESA/gi); return m ? [...new Set(m)].join(' + ') : t.slice(0, 18); }

function render() {
  tabs(); datesBar();
  const v = $('#view');
  if (S.tab === 'home') v.innerHTML = home();
  else if (S.tab === 'picks') v.innerHTML = picks();
  else if (S.tab === 'fav') { v.innerHTML = skel(3); favScreen().then(h => { if (S.tab === 'fav') v.innerHTML = h; }); }
  else if (S.tab === 'flist') { v.innerHTML = skel(3); favListScreen().then(h => { if (S.tab === 'flist') v.innerHTML = h; }); }
  else if (S.tab === 'lots') { v.innerHTML = lotsScreen(); drawLots(S.keepShown ? true : undefined); }
  else if (S.tab === 'results') { v.innerHTML = resultsScreen(); drawResults(); }
  else if (S.tab === 'my') { v.innerHTML = skel(3); myScreen().then(h => { if (S.tab === 'my') v.innerHTML = h; }); }
  else if (S.tab === 'srch') { v.innerHTML = skel(2); srchScreen().then(h => { if (S.tab === 'srch') v.innerHTML = h; }); }
  else if (S.tab === 'srchres') { v.innerHTML = skel(3); srchResScreen().then(h => { if (S.tab === 'srchres') v.innerHTML = h; }); }
  else v.innerHTML = more();
  cmpBar();
}
function installTitle() { return platform() === 'desktop' ? T('Установить на компьютер') : T('Установить на телефон'); }
function installBanner() {
  if (isStandalone() || LS.get('hide-install', false)) return '';
  const dk = platform() === 'desktop';
  return '<div class="banner"><button class="banner-go" data-act="install"><b>' + installTitle() + '</b><span>' + (dk ? T('отдельное окно и иконка на рабочем столе') : T('иконка на экране, работает без интернета')) + '</span></button><button class="x" data-act="hide-install" aria-label="' + T('Скрыть') + '">×</button></div>';
}
function home() {
  const d = S.d;
  const favN = d.lots.filter(isFav).length, notesN = d.lots.filter(noteOf).length;
  const best = bestLots();
  const aucs = {}; d.lots.forEach(x => { aucs[x.auc] = aucs[x.auc] || { n: 0, t: slot(x) }; aucs[x.auc].n++; });
  return installBanner()
    + '<div class="hd"><h1>' + E(dTitle(d)) + '</h1>' + (LANG === 'ru' ? '<p>' + E(d.lead) + '</p>' : '') + '</div>' + feesCard()
    + '<div class="tiles">'
    + '<button class="tile" data-go="lots" data-quick="" data-fau=""><b>' + d.lots.length + '</b><span>' + T('лотов в каталоге') + '</span></button>'
    + '<button class="tile" data-go="picks" data-pick="core"><b>' + d.core.length + '</b><span>' + T('дороже $5 000 в подборке') + '</span></button>'
    + '<button class="tile" data-go="picks" data-pick="flip"><b>' + d.flip.length + '</b><span>' + T('для флипа до $5 000') + '</span></button>'
    + '<button class="tile" data-go="fav"><b>' + favN + '</b><span>' + T('в избранном') + (notesN ? T(', заметок ') + notesN : '') + '</span></button>'
    + '</div>'
    + (Object.keys(aucs).length > 1 ? '<h2>' + T('Площадки') + '</h2><div class="rows">' + Object.entries(aucs).map(([a, o]) => '<button class="r" data-go="lots" data-quick="" data-fau="' + a + '"><div class="l"><b>' + E(AUC[a] || a) + '</b><br><small>' + T('старт около ') + o.t + '</small></div><div class="rt"><b>' + o.n + '</b><small>' + T('лотов') + '</small></div></button>').join('') + '</div>' : '')
    + (best.length ? '<h2>' + T('Лучшие по прибыли') + '</h2><div class="list" id="bestList">' + best.map(lotCard).join('') + '</div><button class="more" data-go="picks">' + T('Вся подборка') + '</button>' : '')
    + '<p class="foot">' + T('Данные обновлены ') + E(fmtUpdated(S.index.updated)) + T('. Комиссия ') + M(FEE) + T(' на машину.') + '</p>';
}
function bestLots() { const d = S.d; return d.core.concat(d.flip).map(k => d.map[k]).filter(Boolean).sort((a, b) => (b.prof || 0) - (a.prof || 0)).slice(0, 6); }
function picks() {
  const d = S.d;
  if (S.picks === 'fav') S.picks = 'core';
  const seg = [['core', '$5 000+', d.core.length], ['flip', T('Флип'), d.flip.length]];
  let list = (d[S.picks] || []).map(k => d.map[k]).filter(Boolean);
  const aucs = [...new Set(list.map(x => x.auc))];
  const pa = S.pickAuc && aucs.includes(S.pickAuc) ? S.pickAuc : '';
  if (pa) list = list.filter(x => x.auc === pa);
  return '<div class="seg" role="group">' + seg.map(([k, l, n]) => '<button data-pick="' + k + '" aria-pressed="' + (S.picks === k) + '">' + l + ' <span class="muted">' + n + '</span></button>').join('') + '</div>'
    + (aucs.length > 1 ? '<div class="qf">' + [''].concat(aucs).map(a => '<button data-pauc="' + a + '" aria-pressed="' + (pa === a) + '">' + (a ? E(AUC[a] || a) : T('Все площадки')) + '</button>').join('') + '</div>' : '')
    + (list.length ? '<div class="list">' + list.map(lotCard).join('') + '</div>'
      : '<p class="empty">' + (S.picks === 'fav' ? T('Пока пусто. Нажмите ☆ на карточке машины, чтобы собрать свой список на торги.') : T('В подборке на эту дату машин нет.')) + '</p>');
}
// избранное со всех дат: ближайшие торги сверху
async function favScreen() {
  const by = {};
  Object.entries(S.favs).forEach(([id, f]) => { if (f && f.d) (by[f.d] = by[f.d] || []).push(f); });
  const known = new Set(S.index.dates.map(d => d.id)), key = S.favSort;
  const ids = Object.keys(by).sort().reverse();
  let h = '', n = 0;
  for (const id of ids) {
    let lots = [];
    if (known.has(id)) { try { const d = await getDate(id); lots = sortFavRows(by[id].map(f => [null, f, d.map[f.k]]).filter(r => r[2]), key).map(r => r[2]); } catch (e) {} }
    const lost = by[id].filter(f => !lots.some(x => x.k === f.k));
    if (!lots.length && !lost.length) continue;
    n += lots.length + lost.length;
    const dd = S.index.dates.find(d => d.id === id);
    h += '<h2>' + E(dd ? dLabel(dd) : fmtDate(id)) + (dd ? ' <span class="muted">' + E(shortAuc(dd.title)) + '</span>' : '') + '</h2>'
      + (lots.length ? '<div class="list">' + lots.map(lotCard).join('') + '</div>' : '')
      + lost.map(f => '<p class="muted">' + E(f.t || f.k) + (known.has(id) ? T(' — лота больше нет в каталоге') : T(' — этой даты уже нет в приложении')) + '</p>').join('');
  }
  return '<div class="hd"><h1>' + T('Избранное') + '</h1><p>' + (n ? T('Машин: ') + n + T('. Сохраняется на этом телефоне, для всех дат.') : '') + '</p></div>'
    + (n ? '<div class="fav-tools">' + favSortSel('favsort', key) + '<button class="btn fav-clear" data-act="fav-clear">' + T('Очистить избранное') + '</button></div>' : '') + (h || '<p class="empty">' + T('Пока пусто. Нажмите ☆ на карточке машины, чтобы собрать свой список на торги.') + '</p>');
}
// избранное списком: лот, машина, MMR, общая заметка (по VIN) и заметка для покупки (живёт, пока машина в избранном)
async function favListScreen() {
  const by = {};
  Object.entries(S.favs).forEach(([id, f]) => { if (f && f.d) (by[f.d] = by[f.d] || []).push([id, f]); });
  const known = new Set(S.index.dates.map(d => d.id)), key = S.flSort, man = key === 'manual';
  let h = '', n = 0;
  for (const id of Object.keys(by).sort().reverse()) {
    if (!known.has(id)) continue;
    let d; try { d = await getDate(id); } catch (e) { continue; }
    const rows = by[id].map(([fid, f]) => [fid, f, d.map[f.k]]).filter(r => r[2]);
    sortFavRows(rows, key);
    rows.sort((a, b) => (a[1].x ? 1 : 0) - (b[1].x ? 1 : 0)); // вычеркнутые внизу
    if (!rows.length) continue;
    n += rows.length;
    const dd = S.index.dates.find(x => x.id === id);
    // в один день может быть несколько аукционов: каждый своим блоком, по времени начала
    const groups = []; rows.forEach(r => { const au = r[2].auc; let g = groups.find(z => z[0] === au); if (!g) groups.push(g = [au, []]); g[1].push(r); });
    groups.sort((p, q) => slotMin(q[1][0][2]) < slotMin(p[1][0][2]) ? 1 : -1);
    const multi = groups.length > 1;
    h += '<h2>' + E(dd ? dLabel(dd) : fmtDate(id)) + ' <span class="muted">' + E(dd ? shortAuc(dd.title) : '') + '</span></h2>';
    for (const [au, rows] of groups) h += (multi ? '<h3 class="fl-auc">' + E(AUC[au] || au) + ' <span class="muted">' + T('старт около ') + slot(rows[0][2]) + ' · ' + rows.length + '</span></h3>' : '') + '<div class="flist' + (man ? ' man' : '') + '">'
      + '<div class="fl-h"><span>' + T('Лот') + '</span><span>' + T('Машина') + '</span><span>MMR</span><span>' + T('Для покупки') + '</span><span></span><span></span></div>'
      + rows.map(([fid, f, x]) => {         return '<div class="fl-r' + (f.x ? ' gone' : '') + '" data-fid="' + E(fid) + '"><button class="fl-run" data-lot="' + E(x.k) + '"' + (id !== S.date ? ' data-fd="' + E(id) + '"' : '') + '>' + E(x.run) + '</button>'
          + '<span class="fl-car">' + ((nf => nf ? (nf.stop ? ' <em class="fl-tag bad">' + T('не смотреть') + '</em>' : '') + (nf.bid ? ' <em class="fl-tag">' + T('до ') + M(nf.bid) + '</em>' : '') : '')(noteFlags(noteOf(x)))) + ((ov => ov ? ' <em class="fl-tag' + (ov.s === 3 ? ' bad' : ov.s === 1 ? ' ok' : '') + '">OBD</em>' : '')(obdOf(x) && window.OBD && OBD.verdict(obdOf(x).codes, x.mk)))  + ' ' + E(carName(x))+ '</span><span class="fl-mmr">' + (x.est && x.w ? '≈' : '') + M(x.w) + '</span>'
          + '<textarea class="fl-in buy" rows="1" data-bn="' + E(fid) + '" placeholder="' + T('Для покупки') + '">' + E(f.bn || '') + '</textarea><button class="fl-x" data-act="fl-x" data-fid="' + E(fid) + '" aria-pressed="' + !!f.x + '" title="' + (f.x ? T('Вернуть') : T('Ушла, не купили: зачеркнуть')) + '" aria-label="' + (f.x ? T('Вернуть') : T('Зачеркнуть')) + '">' + (f.x ? '↺' : '✕') + '</button><button class="fl-grip" aria-label="' + T('Перетащить') + '" title="' + T('Перетащить') + '"><i></i><i></i><i></i></button></div>'; }).join('') + '</div>';
  }
  return '<div class="hd"><h1>' + T('Список избранного') + '</h1><p>' + (n ? T('Заметка для покупки удаляется, когда машину убирают из избранного.') + ' ' + T('Порядок меняется перетаскиванием за ≡ справа.') : '') + '</p></div>'
    + (n ? favSortSel('flsort', key) : '') + (h || '<p class="empty">' + T('Пока пусто. Нажмите ☆ на карточке машины, чтобы собрать свой список на торги.') + '</p>');
}
function setNote(vin, text, x, date) {
  const prev = S.notes[vin]; text = String(text || '').trim();
  if ((prev ? prev.text : '') === text) return false;
  if (text) S.notes[vin] = Object.assign({ text, date: date || S.date, run: x ? x.run : prev && prev.run, car: x ? carName(x) : prev && prev.car, updatedAt: new Date().toISOString() }, prev && prev.cby ? { cby: prev.cby, cat: prev.cat } : {});
  else S.notes[vin] = { text: '', updatedAt: new Date().toISOString(), del: 1 };
  LS.set('auction-notes-v1', S.notes);
  if (window.Sync) Sync.pushNote(vin, S.notes[vin]);
  return true;
}
function saveListInput(t) {
  if (t.dataset.gn) { const d = S.cache[t.dataset.d] || S.d, x = d && d.map[t.dataset.k]; setNote(t.dataset.gn, t.value, x, t.dataset.d); }
  else if (t.dataset.bn) { const f = S.favs[t.dataset.bn]; if (!f) return; const v = t.value.trim(); if ((f.bn || '') === v) return; if (v) f.bn = v; else delete f.bn; f.ts2 = Date.now(); saveFavs(); }
}
// площадки дня: быстрый выбор во «Всех лотах» (тот же фильтр, что «Площадка» в фильтрах)
function aucChips() {
  const aucs = [...new Set(S.d.lots.map(x => x.auc))].sort((p, q) => slotMin(S.d.lots.find(x => x.auc === p)) - slotMin(S.d.lots.find(x => x.auc === q)));
  if (aucs.length < 2) return '';
  return '<div class="qf">' + [''].concat(aucs).map(a => '<button data-go="lots" data-fau="' + a + '" aria-pressed="' + ((S.f.au || '') === a) + '">' + (a ? E(AUC[a] || a) : T('Все площадки')) + '</button>').join('') + '</div>';
}
function lotsScreen() {
  const fc = activeFilterCount();
  return '<div class="searchbar"><input type="search" id="q" placeholder="' + T('Модель, лот или VIN') + '" value="' + E(S.f.q) + '" autocomplete="off" enterkeyhint="search" aria-label="' + T('Поиск') + '"><button id="btnFilters" class="' + (fc ? 'on' : '') + '">' + T('Фильтры') + (fc ? ' · ' + fc : '') + '</button></div>'
    + aucChips() + qfHtml()
    + '<div class="count"><span id="cnt"></span><button id="viewMode" class="vm" aria-label="' + (S.view === 'table' ? T('Показать карточками') : T('Показать таблицей')) + '" title="' + (S.view === 'table' ? T('Карточки') : T('Таблица')) + '">' + (S.view === 'table' ? VM_CARDS : VM_TABLE) + '</button><select id="sort" aria-label="' + T('Сортировка') + '">' + SORTS.map(([k, l]) => '<option value="' + k + '"' + (S.f.sort === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></div>'
    + '<div class="list" id="lotlist"></div><div id="lotmore"></div>';
}
const VM_TABLE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>', VM_CARDS = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="4" y="4" width="16" height="7" rx="2"/><rect x="4" y="13" width="16" height="7" rx="2"/></svg>';
function qfHtml() { const hc = hiddenCount(); if (S.f.quick === 'hid' && !hc) S.f.quick = ''; return '<div class="qf">' + QUICK.filter(q => (q[0] !== 'seven' || isMax()) && (q[0] !== 'hid' || hc)).map(([k, l]) => '<button data-quick="' + k + '" aria-pressed="' + (S.f.quick === k) + '">' + l + (k === 'hid' ? ' · ' + hc : '') + '</button>').join('') + '</div>'; }
let LOTS_CUR = [];
function drawLots(keep) {
  const append = keep === 'append';
  const a = append ? LOTS_CUR : applyFilters(S.d.lots); LOTS_CUR = a;
  const from = append ? S.shown - 24 : 0;
  if (!keep) S.shown = 24;
  $('#cnt').textContent = T('Найдено ') + a.length + (a.length !== S.d.lots.length ? T(' из ') + S.d.lots.length : '');
  const tbl = S.view === 'table', row = tbl ? lotRow : lotCard, ll = $('#lotlist');
  ll.classList.toggle('tbl', tbl);
  if (append) ll.insertAdjacentHTML('beforeend', a.slice(from, S.shown).map(row).join(''));
  else ll.innerHTML = a.length ? (tbl ? lotHead() : '') + a.slice(0, S.shown).map(row).join('') : '<p class="empty">' + (S.f.quick === 'hid' ? T('Скрытых лотов нет.') : T('Ничего не нашлось. Попробуйте убрать фильтры.')) + '</p>';
  $('#lotmore').innerHTML = a.length > S.shown ? '<button class="more" data-act="more">' + T('Показать ещё') + '</button>' : '';
  const mb = $('#lotmore .more'); if (mb && 'IntersectionObserver' in window) { const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { io.disconnect(); S.shown += 24; drawLots('append'); } }, { rootMargin: '800px' }); io.observe(mb); }
}
function filterSheet() {
  const d = S.d, f = S.f;
  const opt = (arr, v) => arr.map(([k, l]) => '<option value="' + E(k) + '"' + (String(v) === String(k) ? ' selected' : '') + '>' + E(l) + '</option>').join('');
  const mk = [...new Set(d.lots.map(x => x.mk).filter(Boolean))].sort();
  const cnt = {}, mods = {};
  d.lots.forEach(x => { if (!x.mk) return; cnt[x.mk] = (cnt[x.mk] || 0) + 1; const g = mods[x.mk] = mods[x.mk] || {}; const md = x.md || '—'; g[md] = (g[md] || 0) + 1; });
  const aucs = [...new Set(d.lots.map(x => x.auc))];
  const st = [...new Set(d.lots.map(x => x.stat).filter(Boolean))];
  openSheet(T('Фильтры'), '<div class="fl">'
    + '<label>' + T('Марка') + ' <small class="f-hint">' + T('можно несколько') + '</small></label><div class="pick-chips" id="f_mk">' + mk.map(m => '<label class="pc"><input type="checkbox" value="' + E(m) + '"' + (f.mk.includes(m) ? ' checked' : '') + '><span>' + E(m) + ' <i>' + cnt[m] + '</i></span></label>').join('') + '</div>'
    + '<label>' + T('Модель') + ' <small class="f-hint">' + T('сначала выберите марку') + '</small></label><div id="f_md">' + mk.map(m => '<div class="md-g" data-mk="' + E(m) + '"' + (f.mk.includes(m) ? '' : ' hidden') + '><b>' + E(m) + '</b><div class="pick-chips">' + Object.keys(mods[m]).sort().map(md => '<label class="pc"><input type="checkbox" value="' + E(m + '|' + md) + '"' + (f.md.includes(m + '|' + md) ? ' checked' : '') + '><span>' + E(md) + ' <i>' + mods[m][md] + '</i></span></label>').join('') + '</div></div>').join('') + '</div>'
    + (aucs.length > 1 ? '<label for="f_au">' + T('Площадка') + '</label><select id="f_au">' + opt([['', T('Все площадки')]].concat(aucs.map(a => [a, AUC[a] || a])), f.au) + '</select>' : '')
    + '<label for="f_cl">' + T('История и тайтл') + '</label><select id="f_cl">' + opt([['', T('Любая')], ['clean', T('Без пометок')], ['hist', T('Пометки на чистом тайтле')], ['noinop', T('Не на ходу, нет ключа')], ['salvage', T('Salvage, rebuilt, без тайтла')]], f.cl) + '</select>'
    + '<label for="f_st">' + T('Решение') + '</label><select id="f_st">' + opt([['', T('Любое')]].concat(st.map(s => [s, T(s)])), f.st) + '</select>'
    + '<div class="row"><div><label for="f_y">' + T('Год от') + '</label><input id="f_y" type="number" inputmode="numeric" value="' + E(f.y) + '"></div><div><label for="f_o">' + T('Пробег до') + '</label><input id="f_o" type="number" inputmode="numeric" value="' + E(f.o) + '"></div><div><label for="f_p">' + T('MMR до') + '</label><input id="f_p" type="number" inputmode="numeric" value="' + E(f.p) + '"></div></div>'
    + '<div class="btns"><button class="btn" data-act="freset">' + T('Сбросить') + '</button><button class="btn pri" data-act="fapply">' + T('Показать') + '</button></div></div>', false);
}
function resultsScreen() {
  const s = S.d.stats || {}, g = o => o && o.r != null ? o.r + '% <small>(' + o.n + ')</small>' : '—';
  return '<div class="hd"><h1>' + T('Итоги торгов') + '</h1><p>' + T('Сколько машины реально стоили относительно MMR.') + '</p></div>'
    + '<div class="tiles"><div class="tile"><b>' + (s.n ?? '—') + '</b><span>' + T('продано') + (s.off ? T(', на оффере ') + s.off : '') + (s.u != null ? T(', не продано ') + s.u : '') + '</span></div>'
    + '<div class="tile"><b>' + (s.w ?? '—') + '%</b><span>' + T('медиана: цена к MMR') + (s.wn ? ', ' + s.wn + T(' лотов') : '') + '</span></div>'
    + '<div class="tile"><b>' + (s.ps ?? '—') + T(' из ') + (s.pn ?? '—') + '</b><span>' + T('машин подборки продано') + '</span></div>'
    + '<div class="tile"><b>' + (s.pw ?? '—') + '</b><span>' + T('ушли не дороже нашей ставки') + '</span></div></div>'
    + '<h2>' + T('По оценке') + '</h2><div class="rows">' + [[T('Оценка 4+'), s.g4], [T('Оценка 3–3,9'), s.g3], [T('Ниже 3'), s.g2], [T('Без оценки'), s.gn]].map(([l, o]) => '<div class="r"><div class="l">' + l + '</div><div class="rt">' + g(o) + '</div></div>').join('') + '</div>'
    + '<h2>' + T('Все результаты') + '</h2><div class="searchbar"><input type="search" id="rq" placeholder="' + T('Модель или лот') + '" value="' + E(S.rf.q) + '" aria-label="' + T('Поиск') + '"></div>'
    + '<div class="qf">' + [['', T('Все')], ['sold', T('Продана')], ['none', T('Не продана')], ['offer', T('Оффер')], ['rerun', T('Снова на торгах')]].map(([k, l]) => '<button data-rst="' + k + '" aria-pressed="' + (S.rf.st === k) + '">' + l + '</button>').join('') + '</div>'
    + '<div class="count"><span id="rcnt"></span><select id="rsort" aria-label="' + T('Сортировка') + '">' + [['run', T('По лоту')], ['up', T('Дороже MMR')], ['down', T('Дешевле MMR')], ['f', T('Цена меньше')]].map(([k, l]) => '<option value="' + k + '"' + (S.rf.sort === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select></div>'
    + '<div class="rows" id="rlist"></div><div id="rmore"></div>';
}
function drawResults(keep) {
  const R = S.d.results || [], q = S.rf.q.toLowerCase().trim(), st = S.rf.st, s = S.rf.sort;
  const m = x => x.w || x.mmr, df = x => m(x) && x.fact ? x.fact - m(x) : null;
  let a = R.filter(x => (!st || x.ss === st || (st === 'sold' && !x.ss && x.fact)) && (!q || (x.run + ' ' + x.d).toLowerCase().includes(q)));
  a.sort((u, v) => s === 'up' ? (df(v) ?? -1e9) - (df(u) ?? -1e9) : s === 'down' ? (df(u) ?? 1e9) - (df(v) ?? 1e9) : s === 'f' ? (u.fact || 1e9) - (v.fact || 1e9) : (() => { const a1 = runKey(u.run), b1 = runKey(v.run); return String(u.auc).localeCompare(String(v.auc)) || a1[0].localeCompare(b1[0]) || a1[1] - b1[1] || a1[2] - b1[2]; })());
  if (!keep) S.rshown = 80;
  $('#rcnt').textContent = T('Показано ') + Math.min(a.length, S.rshown) + T(' из ') + a.length;
  $('#rlist').innerHTML = a.slice(0, S.rshown).map(x => { const k = x.auc + '|' + x.run, has = S.d.map[k], d1 = df(x);
    return '<' + (has ? 'button data-lot="' + E(k) + '"' : 'div') + ' class="r"><div class="l"><b>' + E(x.run) + '</b> <small>' + E(AUC[x.auc] || x.auc) + '</small><br>' + E(x.d) + '<br><small>' + (x.o ? N(x.o) + ' mi · ' : '') + (x.g ? T('оценка ') + E(x.g) + ' · ' : '') + 'MMR ' + M(m(x)) + '</small></div><div class="rt"><b>' + (x.fact ? M(x.fact) : x.ss === 'offer' && x.bnf ? M(x.bnf) : E(SS[x.ss] || '—')) + '</b>' + (x.fact || (x.ss === 'offer' && x.bnf) ? '<small class="st' + (x.fact ? '' : ' off') + '">' + E(x.fact ? SS.sold : SS.offer) + '</small>' : '') + (d1 != null ? '<small class="' + (d1 > 0 ? 'pos' : d1 < 0 ? 'neg' : '') + '">' + (d1 > 0 ? '+' : '') + M(d1) + ' · ' + Math.round(100 * x.fact / m(x)) + '%</small>' : '') + '</div></' + (has ? 'button' : 'div') + '>'; }).join('') || '<p class="empty">' + T('Ничего не нашлось.') + '</p>';
  $('#rmore').innerHTML = a.length > S.rshown ? '<button class="more" data-act="rmore">' + T('Показать ещё') + '</button>' : '';
}
function more() {
  const notes = Object.entries(S.notes).filter(([, n]) => n && n.text);
  const cur = LANGS.find(l => l[0] === LANG);
  const Y = window.Sync && Sync.st;
  const acc = Y && Y.on ? '<button data-act="auth"><span class="ic">👤</span><span>' + (Y.user ? E(Y.user.name) + '<small>' + E(Y.user.email) + T(' · заметки общие. Нажмите, чтобы выйти') + '</small>' : T('Войти через Google') + '<small>' + (Y.err ? E(Y.err) : T('Чтобы заметки были видны всем и было видно, кто их оставил')) + '</small>') + '</span></button>' : '';
  return '<div class="menu">' + acc + '<button data-act="lang"><span class="ic flag">' + cur[1] + '</span><span>' + T('Язык') + '<small>' + cur[2] + '</small></span></button>'
    + (window.Sync && Sync.isAdmin && Sync.isAdmin() ? '<button data-act="activity"><span class="ic">📊</span><span>' + T('Активность') + '<small>' + T('Кто сколько раз заходил и сколько минут был в приложении') + '</small></span></button>' : '')
    + (isMax() ? '<button data-act="changelog"><span class="ic">🕘</span><span>' + T('История изменений') + '<small>' + T('Все запросы и что сделано, с датой и временем. Видно только вам') + '</small></span></button>' : '')
    + '<button data-act="srch-list"><span class="ic">🔎</span><span>' + T('Мои поиски') + '<small>' + (S.srch.length ? S.srch.length + T(' шт. Пуш, когда на новом аукционе есть совпадения') : T('Сохраните поиск, и придёт пуш, когда появятся такие машины')) + '</small></span></button>'
    + '<button data-act="push"><span class="ic">🔔</span><span>' + T('Уведомления') + '<small>' + pushLabel() + '</small></span></button>'
    + (canSend() ? '<button data-act="clients"><span class="ic">🤝</span><span>' + T('Покупатели') + (S.reqN ? ' · ' + T('заявок: ') + S.reqN : '') + '<small>' + (isMax() ? T('Пары «дилер → покупатель», комиссия, отправленные лоты') : T('Ваши покупатели и отправленные им лоты')) + '</small></span></button>' : '')
    + '<button data-act="stats"><span class="ic">📈</span><span>' + T('Статистика продаж') + '<small>' + T('Продано сразу против MMR и floor price: даты, марка, аукцион') + '</small></span></button>'
    + '<button data-act="mmrc"><span class="ic">🧮</span><span>' + T('Калькулятор MMR') + '<small>' + T('MMR по модели или VIN: наши пресейлы и постсейлы, поправка на пробег и грейд, скан VIN') + '</small></span></button>'
    + '<button data-act="notes"><span class="ic">📝</span><span>' + T('Заметки') + '<small>' + (notes.length ? notes.length + T(' шт., привязаны к VIN') : T('Пока нет. Пишутся в карточке машины.')) + '</small></span></button>'
    + '<button data-act="how"><span class="ic">🧮</span><span>' + T('Как считается прибыль') + '<small>' + T('MMR, сбор, цена продажи, максимальная ставка') + '</small></span></button>'
    + '<button data-act="install"><span class="ic">📲</span><span>' + installTitle() + '<small>' + (isStandalone() ? T('Уже установлено') : platform() === 'desktop' ? T('Windows и Mac, без магазина приложений') : T('iPhone и Android, без App Store')) + '</small></span></button>'
    + '<button data-act="share-app"><span class="ic">🔗</span><span>' + T('Поделиться приложением') + '<small>' + T('Отправить ссылку другу') + '</small></span></button>'
    + '<button data-act="refresh"><span class="ic">🔄</span><span>' + T('Проверить обновления') + '<small>' + T('Данные от ') + E(fmtUpdated(S.index.updated)) + '</small></span></button>'
    + '<button data-act="font"><span class="ic">Aa</span><span>' + T('Шрифт') + '<small>' + fontLabel() + '</small></span></button>'
    + '<button data-act="theme"><span class="ic">◐</span><span>' + T('Тема оформления') + '<small>' + ({ light: T('Светлая'), dark: T('Тёмная') }[LS.get('theme', '')] || T('Как в системе')) + '</small></span></button>'
    + '</div><p class="foot">' + T('Аукционы Хьюстона · версия данных ') + E(S.index.version) + '<br>' + T('Цены ориентировочные: MMR и ретейл Manheim, без осмотра машины.') + '<br>© 2026 Maxat Tulegenov. ' + T('Все права защищены.') + '</p>';
}

/* ---------- активность (только админ) ---------- */
async function activitySheet(days) {
  S.actDays = days;
  const since = new Date(Date.now() - (days - 1) * 864e5), sd = since.getFullYear() + '-' + String(since.getMonth() + 1).padStart(2, '0') + '-' + String(since.getDate()).padStart(2, '0');
  const seg = '<div class="seg act-seg" role="group">' + [[1, T('Сегодня')], [7, T('7 дней')], [30, T('30 дней')]].map(([n, l]) => '<button data-act="act-days" data-n="' + n + '" aria-pressed="' + (days === n) + '">' + l + '</button>').join('') + '</div>';
  openSheet(T('Активность'), seg + '<p class="empty">…</p>', true);
  let rows;
  try { rows = await Sync.activity(sd); }
  catch (e) { const sh = $('#sheet'); if (sh && sheetOpen) sh.querySelector('.empty').textContent = (e && e.code === 'permission-denied') ? T('База пока не пускает: обновите правила Firestore (раздел activity).') : String(e.message || e); return; }
  const fmtMin = s => { const m = Math.round(s / 60); return m < 60 ? m + T(' мин') : Math.floor(m / 60) + T(' ч ') + (m % 60) + T(' мин'); };
  const by = {};
  rows.forEach(r => { const u = by[r.uid] = by[r.uid] || { name: r.name || r.email, email: r.email, sessions: 0, sec: 0, days: {}, last: null, dev: {} }; u.sessions += r.sessions; u.sec += r.sec; u.days[r.date] = (u.days[r.date] || 0) + r.sec; if (r.last && (!u.last || r.last > u.last)) u.last = r.last; if (r.dev) u.dev[r.dev] = 1; });
  const us = Object.values(by).sort((p, q) => q.sec - p.sec);
  const dl = []; for (let i = days - 1; i >= 0; i--) { const d = new Date(Date.now() - i * 864e5); dl.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')); }
  const mx = Math.max(60, ...us.flatMap(u => dl.map(d => u.days[d] || 0)));
  const DEV = { 'app/phone': T('приложение на телефоне'), 'web/phone': T('браузер на телефоне'), 'app/desktop': T('приложение на компьютере'), 'web/desktop': T('браузер на компьютере') };
  const ago = d => { if (!d) return '—'; const m = Math.round((Date.now() - d) / 60000); return m < 2 ? T('сейчас') : m < 60 ? m + T(' мин назад') : m < 1440 ? Math.round(m / 60) + T(' ч назад') : d.toLocaleDateString(LANG === 'en' ? 'en-US' : 'ru-RU', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString(LANG === 'en' ? 'en-US' : 'ru-RU', { hour: '2-digit', minute: '2-digit' }); };
  const h = us.length ? us.map(u => '<div class="act-u"><div class="act-h"><b>' + E(u.name) + '</b><small>' + E(u.email || '') + '</small></div>'
      + '<div class="act-k"><div><span>' + T('Входов') + '</span><b>' + u.sessions + '</b></div><div><span>' + T('Время') + '</span><b>' + fmtMin(u.sec) + '</b></div><div><span>' + T('Дней') + '</span><b>' + Object.values(u.days).filter(s => s > 0).length + '</b></div><div><span>' + T('Последний раз') + '</span><b>' + ago(u.last) + '</b></div></div>'
      + (days > 1 ? '<div class="act-bars" aria-hidden="true">' + dl.map(d => '<i title="' + d + ': ' + fmtMin(u.days[d] || 0) + '" style="height:' + Math.max(2, Math.round(40 * (u.days[d] || 0) / mx)) + 'px"></i>').join('') + '</div><div class="act-ax"><span>' + fmtDate(dl[0]) + '</span><span>' + fmtDate(dl[dl.length - 1]) + '</span></div>' : '')
      + '<small class="muted">' + Object.keys(u.dev).map(k => DEV[k] || k).join(', ') + '</small></div>').join('')
    : '<p class="empty">' + T('За этот период заходов нет. Учёт идёт с момента обновления приложения.') + '</p>';
  const sh = $('#sheet'); if (!sh || !sheetOpen || S.actDays !== days) return;
  sh.querySelector('.empty').outerHTML = h + '<p class="muted" style="font-size:12.5px;margin-top:10px">' + T('Вход считается, когда приложение открыли или вернулись в него после перерыва больше 30 минут. Время идёт, только пока приложение на экране.') + '</p>';
}

/* ---------- осмотр на площадке: чек-лист под модель, фото, итог в общую заметку и поправка ставки ---------- */
S.insp = LS.get('insp-v1', {});
const INSP_IMG = {};
const INSP_GEN = [
  ['cold', 'Холодный запуск: без стука, треска цепи, дыма', 1500],
  ['smoke', 'После прогрева выхлоп чистый, нет сизого или белого дыма', 1500],
  ['leak', 'Под мотором и коробкой сухо, нет течей масла и антифриза', 400],
  ['fluid', 'Масло и антифриз: уровень в норме, масло без эмульсии, антифриз без масла', 300],
  ['trans', 'Коробка: включения без удара, задний ход, нет пинков и пробуксовки', 2500],
  ['ac', 'Кондиционер дует холодным за 1–2 минуты', 800],
  ['tires', 'Шины: равномерный износ, свежая дата (4 цифры на боковине)', 600],
  ['brakes', 'Тормоза: нет биения в руль и скрежета', 300],
  ['susp', 'Подвеска и рулевое: нет стуков и люфтов', 500],
  ['body', 'Кузов: нет перекраса, кривых зазоров, следов ДТП', 0],
  ['flood', 'Салон: нет запаха сырости, ила и ржавчины под ковриками (утопленник)', 0],
  ['elec', 'Электрика: окна, замки, экран, камера, все лампы на приборке гаснут', 200],
  ['obd', 'Сканер OBD: нет серьёзных ошибок (скриншот в блоке OBD ниже)', 0],
];
const INSP_SKIP = /продаётся|продается|держит цену|улетает|спрос|покупател|перекуп|дешевеет|бери |только с|ликвидн|ходовой|дилер/i;
function inspCost(t) {
  const m = String(t).match(/\$\s?(\d[\d\s]*\d|\d)(?:\s*[–-]\s*\$?(\d[\d\s]*\d|\d))?/); if (!m) return 0;
  const a = +m[1].replace(/\s/g, ''), b = m[2] ? +m[2].replace(/\s/g, '') : a; return Math.round((a + b) / 2 / 50) * 50;
}
function inspItems(x) {
  const own = String(x.risk || '').split(/(?<=[.!])\s+(?=[A-ZА-ЯЁ0-9])/).map(s => s.trim()).filter(s => s.length > 25 && !INSP_SKIP.test(s) && /—|:|течь|жор|стук|треск|рывк|пинк|дрож|отзыв|провер|слушай|смотри|гул|вой|перегрев|цеп|помп/i.test(s)).slice(0, 7);
  return own.map((s, i) => ({ id: 'm' + i, t: s, c: inspCost(s), own: 1 })).concat(INSP_GEN.map(([id, t, c]) => ({ id, t: T(t), c })));
}
function inspOf(x) { return x.vin ? (S.insp[x.vin] || (S.insp[x.vin] = { items: {}, shots: [] })) : null; }
function inspCard(x) {
  const o = inspOf(x); if (!o) return '';
  const it = inspItems(x), st = o.items || {};
  const bad = it.filter(i => st[i.id] === 'bad'), good = it.filter(i => st[i.id] === 'ok'), cost = bad.reduce((a, i) => a + i.c, 0);
  const bid = x.max != null ? Math.max(0, Math.floor((x.max - cost) / 50) * 50) : null;
  const row = i => '<div class="in-r ' + (st[i.id] || '') + '"><span class="in-t">' + (i.own ? '<em>' + T('по модели') + '</em> ' : '') + E(i.t) + (i.c ? ' <small>' + T('если плохо: −') + M(i.c) + '</small>' : '') + '</span>'
    + '<span class="in-b"><button data-act="in-set" data-id="' + i.id + '" data-v="ok" aria-pressed="' + (st[i.id] === 'ok') + '" aria-label="' + T('Нормально') + '">✓</button><button data-act="in-set" data-id="' + i.id + '" data-v="bad" aria-pressed="' + (st[i.id] === 'bad') + '" aria-label="' + T('Проблема') + '">✗</button></span></div>';
  const open = INSP_OPEN.has(x.vin);
  return '<details class="in-det" data-vin="' + E(x.vin) + '"' + (open ? ' open' : '') + '><summary><h3>' + T('Осмотр на площадке') + '</h3><span class="muted">' + (bad.length || good.length ? T('Проблем: ') + bad.length + T(', ок: ') + good.length : T('нажмите, чтобы открыть')) + '</span></summary><p class="muted">' + T('Отмечайте ✓ нормально или ✗ проблема. Пункты «по модели» взяты из заметки мастера.') + (o.by ? ' ' + T('Последний осмотр: ') + E(o.by) : '') + '</p>'
    + '<div class="in-list">' + it.map(row).join('') + '</div>'
    + '<div class="in-ph">' + (o.shots || []).map(s => '<button class="in-th" data-act="in-view" data-id="' + E(s.id) + '">' + (INSP_IMG[s.id] ? '<img src="' + INSP_IMG[s.id] + '" alt="">' : '…') + '</button>').join('')
    + '<label class="in-add">📷 ' + T('Фото') + '<input type="file" id="inFile" accept="image/*" capture="environment" multiple hidden></label></div>'
    + '<div class="in-sum"><b>' + T('Проблем: ') + bad.length + T(', ок: ') + good.length + T(' из ') + it.length + '</b>' + (cost ? '<span>' + T('Заложить в ремонт ≈ ') + M(cost) + '</span>' : '') + (bid != null && (bad.length || good.length) ? '<span>' + T('Ставка с учётом осмотра: до ') + '<b>' + M(bid) + '</b>' + T(' (было ') + M(x.max) + ')</span>' : '') + (st.flood === 'bad' ? '<span class="wrn-t">' + T('Следы воды: не брать') + '</span>' : '') + '</div>'
    + '<button class="btn pri" data-act="in-note">' + T('Записать итог в заметку') + '</button></details>';
}
const INSP_OPEN = new Set();
document.addEventListener('toggle', e => { const d = e.target; if (d.classList && d.classList.contains('in-det')) d.open ? INSP_OPEN.add(d.dataset.vin) : INSP_OPEN.delete(d.dataset.vin); }, true);
function inspRedraw(x) { const c = $('#inspCard'); if (c) c.innerHTML = inspCard(x); }
function inspCur() { const c = $('#inspCard'); return c ? S.d.map[c.dataset.k] : null; }
function inspStore(x, img) { LS.set('insp-v1', S.insp); if (window.Sync && Sync.pushInsp) Sync.pushInsp(x.vin, { items: S.insp[x.vin].items, shots: S.insp[x.vin].shots, car: carName(x), run: x.run, date: x._d || S.date }, img); }
function inspLabel(i) { let t = i.t.split(/ — |: /)[0].trim(); if (t.length > 70) t = t.slice(0, 67).replace(/\s+\S*$/, '') + '…'; return i.own ? t : t.toLowerCase(); }
function inspSummary(x) {
  const o = inspOf(x), it = inspItems(x), st = o.items || {};
  const bad = it.filter(i => st[i.id] === 'bad'), good = it.filter(i => st[i.id] === 'ok'), cost = bad.reduce((a, i) => a + i.c, 0);
  const who = (window.Sync && Sync.st.user && Sync.st.user.name) || '';
  const when = new Date().toLocaleString(LOCALE, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  let s = '🔍 Осмотр' + (who ? ' (' + who + ', ' + when + ')' : ' (' + when + ')') + ': ';
  s += bad.length ? T('проблемы: ') + bad.map(i => inspLabel(i) + (i.c ? ' −' + M(i.c) : '')).join('; ') + '. ' : T('проблем не нашли. ');
  s += T('Ок ') + good.length + T(' из ') + it.length + '.';
  if (st.flood === 'bad') s += ' ' + T('Следы воды: не брать.');
  else if (x.max != null && (bad.length || good.length)) s += ' ' + T('бить до ') + Math.max(0, Math.floor((x.max - cost) / 50) * 50) + '.';
  return s;
}
async function inspAct(act, ds) {
  const x = inspCur(); if (!x) return;
  const o = inspOf(x);
  if (act === 'in-set') { o.items[ds.id] = o.items[ds.id] === ds.v ? '' : ds.v; inspStore(x); inspRedraw(x); calc(x); return; }
  if (act === 'in-note') {
    const cur = (noteOf(x) || {}).text || '', line = inspSummary(x);
    const txt = /^🔍 Осмотр.*$/m.test(cur) ? cur.replace(/^🔍 Осмотр.*$/m, line) : (cur ? cur + '\n' : '') + line;
    setNote(x.vin, txt, x, x._d || S.date); const ta = $('#note'); if (ta) ta.value = txt;
    toast(T('Итог осмотра записан в заметку')); return;
  }
  if (act === 'in-view') { const src = INSP_IMG[ds.id] || (window.Sync && Sync.obdImg ? await Sync.obdImg(x.vin, ds.id) : null); if (!src) return; const v = document.createElement('div'); v.className = 'obd-view'; v.innerHTML = '<img src="' + src + '" alt=""><div class="ov-b"><button data-act="obd-close">' + T('Закрыть') + '</button></div>'; document.body.appendChild(v); }
}
async function inspAdd(files) {
  const x = inspCur(); if (!x) return; const o = inspOf(x);
  for (const f of files) {
    let im; try { im = await loadImg(f); } catch (e) { continue; }
    const data = obdShrink(im), id = 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    INSP_IMG[id] = data; o.shots.push({ id }); inspStore(x, { id, data }); inspRedraw(x);
  }
  toast(T('Фото добавлено к осмотру'));
}
async function inspLoad(x) {
  if (!x.vin || !(window.Sync && Sync.getInsp)) return;
  const r = await Sync.getInsp(x.vin); if (!r) return;
  const o = inspOf(x); o.items = Object.assign({}, r.items || {}, o.items); o.shots = r.shots || o.shots; o.by = r.by; LS.set('insp-v1', S.insp);
  for (const s of o.shots) if (!INSP_IMG[s.id] && Sync.obdImg) { const d = await Sync.obdImg(x.vin, s.id); if (d) INSP_IMG[s.id] = d; }
  if (inspCur() === x) inspRedraw(x);
}
document.addEventListener('change', e => { if (e.target.id === 'inFile') { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) inspAdd(fs); } });

/* ---------- сохранённые поиски: свои у каждого аккаунта, пуш при новом аукционе с совпадениями ---------- */
// на телефоне поиски лежат отдельно для каждого аккаунта (srch-v1:<uid>), чтобы при смене входа не смешивались
const srchKey = () => 'srch-v1' + (window.Sync && Sync.st.user ? ':' + Sync.st.user.uid : '');
S.srch = [];
let ALL_LOTS = null, ALL_V = null;
async function allLots() {
  if (ALL_LOTS && ALL_V === S.index.version) return ALL_LOTS;
  const out = [];
  for (const dd of S.index.dates) { let d; try { d = await getDate(dd.id); } catch (e) { continue; } d.lots.forEach(x => out.push(x)); }
  ALL_V = S.index.version; return (ALL_LOTS = out);
}
const todayCT = () => { try { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }); } catch (e) { return new Date().toISOString().slice(0, 10); } };
function srchSave() {
  LS.set(srchKey(), S.srch);
  if (window.Sync && Sync.st.user && Sync.saveSearches) Sync.saveSearches(S.srch).catch(e => toast(T('Поиск сохранён только на телефоне: ') + (e.message || e)));
}
async function srchPull() {
  if (!(window.Sync && Sync.loadSearches)) return;
  const l = await Sync.loadSearches();
  if (l == null) return;
  if (!l.length && S.srch.length) { srchSave(); return; } // первый раз: отправляем то, что было на телефоне
  S.srch = l; LS.set(srchKey(), l);
  if (['srch', 'srchres', 'my'].includes(S.tab) && !sheetOpen) render();
}
function srchMatches(s, lots, from) { return lots.filter(x => (!from || x._d >= from) && SearchMatch.match(x, s.q)); }
async function srchScreen() {
  const lots = await allLots(), from = todayCT();
  const rows = S.srch.map(s => {
    const up = srchMatches(s, lots, from).length, all = srchMatches(s, lots).length;
    return '<div class="srch-c"><button class="srch-open" data-act="srch-open" data-id="' + E(s.id) + '"><b>' + E(s.name || T('Поиск')) + '</b><small>' + E(SearchMatch.describe(s.q)) + '</small>'
      + '<span class="srch-n' + (up ? ' on' : '') + '">' + (up ? T('Совпадений в ближайших торгах: ') + up : T('В ближайших торгах совпадений нет')) + (all > up ? ' · ' + T('за всё время ') + all : '') + '</span></button>'
      + '<div class="srch-b"><button data-act="srch-push" data-id="' + E(s.id) + '" aria-pressed="' + (s.on !== false) + '">' + (s.on !== false ? '🔔 ' + T('Пуш вкл.') : '🔕 ' + T('Пуш выкл.')) + '</button><button data-act="srch-edit" data-id="' + E(s.id) + '">✎ ' + T('Изменить') + '</button><button data-act="srch-del" data-id="' + E(s.id) + '">🗑</button></div></div>';
  }).join('');
  const pushHint = !(window.Notification && Notification.permission === 'granted' && LS.get('push-on', '')) ? '<p class="srch-hint">' + T('Чтобы пуш о совпадениях приходил на телефон, включите «Ещё → Уведомления».') + '</p>' : '';
  return '<div class="hd"><h1>' + T('Мои поиски') + '</h1><p>' + T('Свои у каждого аккаунта. Когда загружается новый аукцион и в нём есть машины по вашему поиску, приходит пуш, а по нажатию открывается список.') + '</p></div>'
    + pushHint + '<button class="btn pri srch-new" data-act="srch-new">＋ ' + T('Новый поиск') + '</button>'
    + (rows || '<p class="empty">' + T('Поисков пока нет. Например: Tacoma и 4Runner 2016–2020, до 120k миль, прибыль от $1 500.') + '</p>');
}
S.mySort = LS.get('my-sort', 'stat');
const mySortFn = () => (u, v) => (LOT_SORT[S.mySort] || LOT_SORT.stat)(u, v) || LOT_SORT.run(u, v);
const mySortSel = () => '<select id="mysort" class="my-sort" aria-label="' + T('Сортировка') + '">' + SORTS.map(([k, l]) => '<option value="' + k + '"' + (S.mySort === k ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>';
// вкладка «Мой поиск»: все машины ближайших торгов, подходящие под сохранённые поиски этого аккаунта
async function myScreen() {
  const list = S.srch || [];
  const manage = '<button class="chip" data-act="srch-list">⚙ ' + T('Мои поиски') + ' · ' + list.length + '</button><button class="chip" data-act="srch-new">＋ ' + T('Новый поиск') + '</button>';
  if (!list.length) return '<div class="hd"><h1>' + T('Мой поиск') + '</h1><p>' + T('Здесь собираются все машины ближайших торгов по вашим сохранённым поискам. Поисков пока нет.') + '</p></div><button class="btn pri srch-new" data-act="srch-new">＋ ' + T('Новый поиск') + '</button>';
  const lots = await allLots(), from = S.myAll ? '' : todayCT();
  const sel = list.find(z => z.id === S.mySel) ? S.mySel : '';
  const use = sel ? list.filter(z => z.id === sel) : list;
  const m = lots.filter(x => (!from || x._d >= from) && use.some(s => SearchMatch.match(x, s.q)));
  const by = {}; m.forEach(x => (by[x._d] = by[x._d] || []).push(x));
  const ids = Object.keys(by).sort();
  const body = ids.map(id => { const dd = S.index.dates.find(d => d.id === id); return '<h2>' + E(dd ? dLabel(dd) : fmtDate(id)) + ' <span class="muted">' + E(dd ? shortAuc(dd.title) : '') + ' · ' + by[id].length + '</span></h2><div class="lots">' + by[id].sort(mySortFn()).map(lotCard).join('') + '</div>'; }).join('');
  const chips = list.length > 1 ? '<div class="qf">' + [['', T('Все поиски')]].concat(list.map(z => [z.id, z.name || T('Поиск')])).map(([k, l]) => '<button data-act="my-sel" data-id="' + E(k) + '" aria-pressed="' + (sel === k) + '">' + E(l) + '</button>').join('') + '</div>' : '';
  return '<div class="hd"><h1>' + T('Мой поиск') + '</h1><p>' + T('Машин: ') + m.length + (S.myAll ? '' : T(' в ближайших торгах')) + '</p></div>'
    + chips + '<div class="count"><span>' + T('Сортировка') + '</span>' + mySortSel() + '</div>' + '<div class="chips">' + manage + '<button class="chip" data-act="my-past" aria-pressed="' + !!S.myAll + '">' + (S.myAll ? T('Только ближайшие торги') : T('Показать и прошедшие торги')) + '</button></div>'
    + (body || '<p class="empty">' + T('Совпадений нет. Как только загрузится аукцион с подходящими машинами, придёт пуш.') + '</p>');
}
async function srchResScreen() {
  const s = S.srch.find(z => z.id === S.srchId);
  if (!s) return '<div class="hd"><button class="btn" data-act="srch-back">← ' + T('Мои поиски') + '</button></div><p class="empty">' + T('Загружаю поиск…') + '</p>';
  const lots = await allLots(), from = S.srchAll ? '' : todayCT();
  let m = srchMatches(s, lots, from);
  if (S.srchD) m = m.filter(x => x._d === S.srchD);
  const by = {}; m.forEach(x => (by[x._d] = by[x._d] || []).push(x));
  const ids = Object.keys(by).sort();
  const body = ids.map(id => { const dd = S.index.dates.find(d => d.id === id); return '<h2>' + E(dd ? dLabel(dd) : fmtDate(id)) + ' <span class="muted">' + E(dd ? shortAuc(dd.title) : '') + ' · ' + by[id].length + '</span></h2><div class="lots">' + by[id].sort(mySortFn()).map(lotCard).join('') + '</div>'; }).join('');
  return '<div class="hd"><button class="btn" data-act="srch-back">← ' + T('Мои поиски') + '</button><h1>' + E(s.name || T('Поиск')) + '</h1><p>' + E(SearchMatch.describe(s.q)) + '</p></div>'
    + '<div class="count"><span>' + T('Сортировка') + '</span>' + mySortSel() + '</div><div class="chips">' + (S.srchD ? '<button class="chip" data-act="srch-alld">' + T('Показать все даты') + '</button>' : '') + '<button class="chip" data-act="srch-past" aria-pressed="' + !!S.srchAll + '">' + (S.srchAll ? T('Только ближайшие торги') : T('Показать и прошедшие торги')) + '</button><button class="chip" data-act="srch-edit" data-id="' + E(s.id) + '">✎ ' + T('Изменить поиск') + '</button></div>'
    + (body || '<p class="empty">' + T('Совпадений нет. Как только загрузится аукцион с подходящими машинами, придёт пуш.') + '</p>');
}
async function srchEdit(id) {
  const s = S.srch.find(z => z.id === id) || { id: 's' + Date.now().toString(36), name: '', on: true, q: { cars: [{}], noInop: true } };
  const lots = await allLots();
  const mks = [...new Set(lots.map(x => x.mk).filter(Boolean))].sort();
  const mdBy = {}; lots.forEach(x => { if (x.mk && x.md) (mdBy[x.mk] = mdBy[x.mk] || new Set()).add(x.md); });
  S.srchMd = Object.fromEntries(Object.entries(mdBy).map(([k, v]) => [k, [...v].sort()]));
  const q = s.q, bare = c => c && c.mk && !c.md && !c.y1 && !c.y2;
  // марка без модели и годов показывается галочкой в списке марок, остальные машины строками
  const mkOn = new Set((q.cars || []).filter(bare).map(c => c.mk));
  let cars = (q.cars || []).filter(c => c && (c.mk || c.md) && !bare(c)); if (!cars.length) cars = [{}];
  const aucs = [...new Set(lots.map(x => x.auc))].sort();
  const num = (id, v, ph) => '<input id="' + id + '" type="number" inputmode="numeric" value="' + E(v == null ? '' : v) + '" placeholder="' + E(ph) + '">';
  const chk = (id, v, l) => '<label class="srch-ck"><input type="checkbox" id="' + id + '"' + (v ? ' checked' : '') + '> ' + l + '</label>';
  const html = '<div class="srch-f" data-id="' + E(s.id) + '">'
    + '<label class="srch-l">' + T('Название') + '<input id="sq_name" value="' + E(s.name) + '" placeholder="' + T('Например: Тако и 4Runner') + '"></label>'
    + '<h3>' + T('Машины') + '</h3><p class="muted">' + T('Можно несколько: подойдёт любая из них. Модель можно не выбирать: тогда вся марка.') + '</p><div id="sq_cars">' + cars.map((c, i) => srchCarRow(c, mks)).join('') + '</div>'
    + '<button class="btn" data-act="srch-addcar">＋ ' + T('Ещё машина') + '</button>'
    + '<details class="srch-mkd"' + (mkOn.size ? ' open' : '') + '><summary>' + T('Несколько марок сразу') + ' <span class="muted" id="sq_mkn">' + (mkOn.size ? mkOn.size : '') + '</span></summary><p class="muted">' + T('Отметьте марки: подойдёт любая модель каждой из них. Можно вместе с машинами выше.') + '</p><div class="srch-aucs srch-mks">' + mks.map(m => '<label class="srch-ck"><input type="checkbox" class="sq-mk" value="' + E(m) + '"' + (mkOn.has(m) ? ' checked' : '') + '> ' + E(m) + '</label>').join('') + '</div></details>'
    + '<h3>' + T('Годы для всех машин') + '</h3><div class="srch-2">' + num('sq_y1', q.y1, T('от')) + num('sq_y2', q.y2, T('до')) + '</div>'
    + '<h3>' + T('Пробег до, миль') + '</h3>' + num('sq_o2', q.o2, '120000')
    + '<h3>MMR, $</h3><div class="srch-2">' + num('sq_w1', q.w1, T('от')) + num('sq_w2', q.w2, T('до')) + '</div>'
    + '<h3>' + T('Прибыль по MMR от, $') + '</h3>' + num('sq_prof1', q.prof1, '1500')
    + '<h3>' + T('Аукционы') + '</h3><div class="srch-aucs">' + aucs.map(a => chk('sq_auc_' + a, (q.auc || []).includes(a), E(AUC[a] || a))).join('') + '</div><p class="muted">' + T('Ничего не отмечено: все аукционы.') + '</p>'
    + '<h3>' + T('Ещё') + '</h3>' + chk('sq_clean', q.clean, T('Только чистый тайтл, без пометок о тотале, пробеге, воде')) + chk('sq_noInop', q.noInop, T('Без неходячих')) + chk('sq_green', q.green, T('Только зелёный свет')) + chk('sq_awd', q.awd, T('Только 4x4 / AWD'))
    + '<label class="srch-l">' + T('Слова в названии, комплектации или моторе') + '<input id="sq_txt" value="' + E(q.txt || '') + '" placeholder="TRD, Limited, 5.7…"></label>'
    + chk('sq_on', s.on !== false, T('Присылать пуш, когда появляются совпадения'))
    + '<p class="srch-cnt" id="sq_cnt"></p><button class="btn pri" data-act="srch-save">' + T('Сохранить поиск') + '</button></div>';
  openSheet(S.srch.some(z => z.id === s.id) ? T('Изменить поиск') : T('Новый поиск'), html, true);
  srchCount();
}
function srchCarRow(c, mks) {
  mks = mks || Object.keys(S.srchMd || {}).sort();
  const md = (S.srchMd || {})[c.mk] || [];
  return '<div class="srch-car"><select class="sc-mk"><option value="">' + T('Марка') + '</option>' + mks.map(m => '<option' + (m === c.mk ? ' selected' : '') + '>' + E(m) + '</option>').join('') + '</select>'
    + '<select class="sc-md"><option value="">' + T('Любая модель') + '</option>' + md.map(m => '<option' + (m === c.md ? ' selected' : '') + '>' + E(m) + '</option>').join('') + '</select>'
    + '<input class="sc-y1" type="number" inputmode="numeric" placeholder="' + T('год от') + '" value="' + E(c.y1 || '') + '"><input class="sc-y2" type="number" inputmode="numeric" placeholder="' + T('до') + '" value="' + E(c.y2 || '') + '">'
    + '<button class="sc-rm" data-act="srch-rmcar" aria-label="' + T('Убрать') + '">✕</button></div>';
}
function srchRead() {
  const v = id => { const el = $('#' + id); return el ? el.value.trim() : ''; }, c = id => { const el = $('#' + id); return !!(el && el.checked); };
  const cars = [...document.querySelectorAll('#sq_cars .srch-car')].map(r => ({ mk: r.querySelector('.sc-mk').value, md: r.querySelector('.sc-md').value, y1: r.querySelector('.sc-y1').value, y2: r.querySelector('.sc-y2').value })).filter(x => x.mk || x.md);
  [...document.querySelectorAll('.srch-mks input:checked')].forEach(i => { if (!cars.some(c => c.mk === i.value && !c.md && !c.y1 && !c.y2)) cars.push({ mk: i.value }); });
  const auc = [...document.querySelectorAll('.srch-aucs:not(.srch-mks) input:checked')].map(i => i.id.replace('sq_auc_', ''));
  const q = { cars, y1: v('sq_y1'), y2: v('sq_y2'), o2: v('sq_o2'), w1: v('sq_w1'), w2: v('sq_w2'), prof1: v('sq_prof1'), auc, clean: c('sq_clean'), noInop: c('sq_noInop'), green: c('sq_green'), awd: c('sq_awd'), txt: v('sq_txt') };
  Object.keys(q).forEach(k => { if (q[k] === '' || q[k] === false || (Array.isArray(q[k]) && !q[k].length)) delete q[k]; });
  return { name: v('sq_name'), on: c('sq_on'), q };
}
async function srchCount() {
  const el = $('#sq_cnt'); if (!el) return;
  const r = srchRead(), lots = await allLots(), from = todayCT();
  const up = srchMatches(r, lots, from).length, all = srchMatches(r, lots).length;
  el.textContent = T('Сейчас подходит: ') + up + T(' в ближайших торгах') + (all > up ? ', ' + all + T(' за всё время') : '') + '.';
}
async function srchAct(act, id, t) {
  switch (act) {
    case 'srch-new': srchEdit(null); break;
    case 'srch-edit': srchEdit(id); break;
    case 'srch-open': S.srchId = id; S.srchD = ''; S.srchAll = false; S.tab = 'srchres'; render(); window.scrollTo(0, 0); break;
    case 'srch-back': S.tab = 'srch'; render(); window.scrollTo(0, 0); break;
    case 'srch-past': S.srchAll = !S.srchAll; render(); break;
    case 'srch-alld': S.srchD = ''; render(); break;
    case 'srch-push': { const s = S.srch.find(z => z.id === id); if (s) { s.on = s.on === false; srchSave(); render(); } break; }
    case 'srch-del': { const s = S.srch.find(z => z.id === id); if (!s) break; S.srch = S.srch.filter(z => z.id !== id); srchSave(); render(); toast(T('Поиск удалён'), T('Вернуть'), () => { S.srch.push(s); srchSave(); render(); }); break; }
    case 'srch-addcar': { const box = $('#sq_cars'); box.insertAdjacentHTML('beforeend', srchCarRow({})); break; }
    case 'srch-rmcar': { const r = t.closest('.srch-car'); if (document.querySelectorAll('#sq_cars .srch-car').length > 1) r.remove(); else r.querySelectorAll('select,input').forEach(i => i.value = ''); srchCount(); break; }
    case 'srch-save': {
      const f = $('.srch-f'), r = srchRead(), sid = f.dataset.id;
      if (!r.name) r.name = (r.q.cars || []).map(c => [c.mk, c.md].filter(Boolean).join(' ')).join(', ') || T('Мой поиск');
      const i = S.srch.findIndex(z => z.id === sid), s = { id: sid, ...r, at: Date.now() };
      if (i >= 0) S.srch[i] = s; else S.srch.push(s);
      srchSave(); closeSheet(); S.srchId = sid; S.srchD = ''; S.tab = 'srchres'; render(); window.scrollTo(0, 0); toast(T('Поиск сохранён')); break;
    }
  }
}
// пуш открыт: ?s=<поиск>&d=<дата>
function srchFromUrl() {
  const sp = new URLSearchParams(location.search), sid = sp.get('s');
  if (!sid) return false;
  S.srchId = sid; S.srchD = sp.get('d') || ''; S.srchAll = !!S.srchD && S.srchD < todayCT(); S.tab = 'srchres';
  try { history.replaceState(null, '', location.pathname); } catch (e) {}
  return true;
}
document.addEventListener('change', e => {
  if (!e.target.closest('.srch-f')) return;
  if (e.target.matches('.sq-mk')) { const n = document.querySelectorAll('.srch-mks input:checked').length, el = $('#sq_mkn'); if (el) el.textContent = n || ''; }
  if (e.target.matches('.sc-mk')) { const r = e.target.closest('.srch-car'), md = (S.srchMd || {})[e.target.value] || []; r.querySelector('.sc-md').innerHTML = '<option value="">' + T('Любая модель') + '</option>' + md.map(m => '<option>' + E(m) + '</option>').join(''); }
  srchCount();
});
document.addEventListener('input', e => { if (e.target.closest('.srch-f') && e.target.matches('input[type=number],#sq_txt')) { clearTimeout(srchCount._t); srchCount._t = setTimeout(srchCount, 300); } });
window.addEventListener('sync-state', () => {
  const u = window.Sync && Sync.st.user;
  if (!u) { if (srchPull._uid) { srchPull._uid = ''; S.srch = []; if (!sheetOpen) render(); } return; }
  if (srchPull._uid !== u.uid) {
    srchPull._uid = u.uid;
    // старые поиски без аккаунта достаются первому, кто вошёл на этом телефоне
    if (!LS.get('srch-owner', '')) { LS.set('srch-owner', u.uid); const old = LS.get('srch-v1', []); if (old.length && !LS.get(srchKey(), null)) LS.set(srchKey(), old); }
    S.srch = LS.get(srchKey(), []);
    srchPull();
    if (!sheetOpen) render();
  }
  // подписка устройства с uid аккаунта: нужна, чтобы пуш о совпадениях пришёл именно вам
  if (!srchPull._sub && window.Notification && Notification.permission === 'granted' && LS.get('push-on', '') && navigator.serviceWorker) {
    srchPull._sub = true;
    navigator.serviceWorker.ready.then(r => r.pushManager.getSubscription()).then(sub => sub && Sync.pushSub(sub.toJSON())).catch(() => {});
  }
});

/* ---------- пуш-уведомления: новый аукцион, пост-сейл ---------- */
const VAPID_PUB = 'BDjW4mzPCyvLlkt6ptUxITcv7Z8Wt_YAyFBw7Ll-FE_FqH6CZlbQdPD65vhHZBW7Ttu1fxq0IdzSxgqHZsWu12A';
function pushLabel() {
  if (!('Notification' in window) || !('PushManager' in window)) return platform() === 'ios' && !isStandalone() ? T('На iPhone работают только в установленном приложении (на экране «Домой»)') : T('Этот браузер не поддерживает уведомления');
  if (Notification.permission === 'granted' && LS.get('push-on', '')) return T('Включены: новый аукцион, пост-сейл');
  if (Notification.permission === 'denied') return T('Запрещены в настройках телефона. Включите их для этого приложения');
  return T('Нажмите, чтобы получать: новый аукцион, пост-сейл');
}
async function pushOn() {
  try {
    if (!('Notification' in window) || !('PushManager' in window)) { toast(pushLabel()); return; }
    if (!(window.Sync && Sync.st.user)) { toast(T('Сначала войдите через Google')); return; }
    const p = await Notification.requestPermission();
    if (p !== 'granted') { toast(T('Уведомления не разрешены')); return; }
    const reg = await navigator.serviceWorker.ready;
    const key = Uint8Array.from(atob(VAPID_PUB.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    await Sync.pushSub(sub.toJSON());
    LS.set('push-on', '1'); toast(T('Уведомления включены'));
  } catch (e) { console.warn('push', e); toast(T('Не получилось включить уведомления: ') + (e.message || e)); }
}
/* ---------- статистика продаж: цена «продано сразу» против MMR и floor price ---------- */
const SST = { from: '', to: '', mk: '', auc: '' };
let SST_ALL = null, SST_V = '';
async function sstLoad() {
  if (SST_ALL && SST_V === S.index.version) return SST_ALL;
  SST_V = S.index.version;
  const out = [];
  for (const dd of S.index.dates) {
    let d; try { d = await getDate(dd.id); } catch (e) { continue; }
    d.lots.forEach(x => { if (x.ss) out.push(Object.assign({ _d: dd.id }, x)); });
  }
  return (SST_ALL = out);
}
const sMed = a => { if (!a.length) return null; const b = [...a].sort((p, q) => p - q), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const sPct = v => v == null ? '—' : Math.round(v * 100) + '%';
async function statsSheet() {
  openSheet(T('Статистика продаж'), '<div id="sstF"></div><div id="sstB"><p class="empty">…</p></div>', true);
  const all = await sstLoad();
  const sh = $('#sheet'); if (!sh || !sheetOpen || !$('#sstB')) return;
  const dates = [...new Set(all.map(x => x._d))].sort();
  if (!SST.from || !dates.includes(SST.from)) SST.from = dates[0] || '';
  if (!SST.to || !dates.includes(SST.to)) SST.to = dates[dates.length - 1] || '';
  const mks = [...new Set(all.filter(x => x.mk).map(x => x.mk))].sort((a, b) => a.localeCompare(b));
  const aucs = [...new Set(all.map(x => x.auc))].sort();
  const dl = id => { const dd = S.index.dates.find(z => z.id === id); return dd ? dLabel(dd) : fmtDate(id); };
  const opt = (v, l, cur) => '<option value="' + E(v) + '"' + (v === cur ? ' selected' : '') + '>' + E(l) + '</option>';
  $('#sstF').innerHTML = '<div class="sst-f">'
    + '<label><span>' + T('С') + '</span><select id="sst_from">' + dates.map(d => opt(d, dl(d), SST.from)).join('') + '</select></label>'
    + '<label><span>' + T('По') + '</span><select id="sst_to">' + dates.map(d => opt(d, dl(d), SST.to)).join('') + '</select></label>'
    + '<label><span>' + T('Марка') + '</span><select id="sst_mk">' + opt('', T('Все марки'), SST.mk) + mks.map(m => opt(m, m, SST.mk)).join('') + '</select></label>'
    + '<label><span>' + T('Аукцион') + '</span><select id="sst_auc">' + opt('', T('Все аукционы'), SST.auc) + aucs.map(a => opt(a, AUC[a] || a, SST.auc)).join('') + '</select></label></div>';
  statsDraw();
}
function statsDraw() {
  const box = $('#sstB'); if (!box || !SST_ALL) return;
  const lo = SST.from <= SST.to ? SST.from : SST.to, hi = SST.from <= SST.to ? SST.to : SST.from;
  const set = SST_ALL.filter(x => x._d >= lo && x._d <= hi && (!SST.mk || x.mk === SST.mk) && (!SST.auc || x.auc === SST.auc));
  if (!set.length) { box.innerHTML = '<p class="empty">' + T('За эти даты итогов торгов нет.') + '</p>'; return; }
  const sold = set.filter(x => x.ss === 'sold' && x.fact), sAll = set.filter(x => x.ss === 'sold'), offer = set.filter(x => x.ss === 'offer'), none = set.length - sAll.length - offer.length;
  // MMR: только настоящий Manheim, явные ошибки данных (меньше 40% или больше 200%) не считаем
  // MMR Manheim: выгрузка по VIN (mw), иначе MMR из пре-сейла EDGE (w без пометки est)
  const wM = x => x.mw || (!x.est ? x.w : 0);
  const okM = x => wM(x) > 0 && x.fact / wM(x) > .4 && x.fact / wM(x) < 2;
  const vm = sold.filter(okM), rm = vm.map(x => x.fact / wM(x));
  const vf = sold.filter(x => x.floor > 0), rf = vf.map(x => x.fact / x.floor);
  const pc = (n, t) => t ? Math.round(100 * n / t) : 0;
  // полоса из частей: [доля, класс, подпись]
  const stack = parts => { const t = parts.reduce((q, p) => q + p[0], 0) || 1;
    return '<div class="sv-stack">' + parts.filter(p => p[0]).map(p => '<i class="' + p[1] + '" style="flex:' + p[0] + '" title="' + E(p[2]) + ': ' + p[0] + ' (' + pc(p[0], t) + '%)"></i>').join('') + '</div>'
      + '<div class="sv-leg">' + parts.map(p => '<span><i class="' + p[1] + '"></i>' + E(p[2]) + ' <b>' + pc(p[0], t) + '%</b> <small>' + p[0] + '</small></span>').join('') + '</div>'; };
  const hero = (big, unit, line) => '<div class="sv-hero"><b>' + big + '</b><span>' + unit + '</span></div><p class="sv-line">' + line + '</p>';
  let h = '';
  // 1. что происходит с машинами
  h += '<section class="sv-card"><h3>' + T('Что стало с машинами') + '</h3>'
    + hero(pc(sAll.length, set.length) + '%', T('отдали сразу'), T('Из ') + set.length + T(' лотов с итогом. Средняя цена ') + (sold.length ? M(Math.round(sold.reduce((q, x) => q + x.fact, 0) / sold.length)) : '—') + '.' + (sAll.length > sold.length ? T(' CarMax цены продажи не публикует: ') + (sAll.length - sold.length) + T(' проданных без цены.') : ''))
    + stack([[sAll.length, 'c-a', T('Отдали сразу')], [offer.length, 'c-o', T('На оффер')], [none, 'c-n', T('Не продано')]]) + '</section>';
  // 2. против MMR
  if (vm.length) {
    const m = sMed(rm), cheap = rm.filter(v => v < .95).length, near = rm.filter(v => v >= .95 && v <= 1.05).length, dear = rm.length - cheap - near;
    const pos = v => Math.max(0, Math.min(100, (v - .5) * 100)); // шкала 50–150%
    h += '<section class="sv-card"><h3>' + T('Цена продажи от MMR') + '</h3>'
      + hero(Math.round(m * 100) + '%', T('от MMR'), T('Машину с MMR $10,000 обычно отдают примерно за ') + M(Math.round(m * 100) * 100) + '.')
      + '<div class="sv-scale"><div class="sv-track"><i class="sv-mid" style="left:50%"></i><i class="sv-dot" style="left:' + pos(m) + '%"></i></div><div class="sv-ax"><span>50%</span><span>MMR</span><span>150%</span></div></div>'
      + stack([[cheap, 'c-g', T('Дешевле MMR')], [near, 'c-n', T('Около MMR')], [dear, 'c-r', T('Дороже MMR')]])
      + '<p class="sv-note">' + T('Машин с MMR Manheim: ') + vm.length + '</p></section>';
  }
  // 2б. расчётный MMR против выгрузки Manheim и цены продажи
  const cm = set.filter(x => x.mw > 0 && x.w > 0 && x.w / x.mw > .3 && x.w / x.mw < 3);
  if (cm.length) {
    const dv = cm.map(x => Math.abs(x.w / x.mw - 1)), cs = cm.filter(x => x.ss === 'sold' && x.fact && x.fact / x.mw > .4 && x.fact / x.mw < 2);
    const grp = f => { const g = cm.filter(f); return g.length ? Math.round(100 * sMed(g.map(x => Math.abs(x.w / x.mw - 1)))) + '% (' + g.length + T(' шт.') + ')' : '—'; };
    let ln = T('Сравнил ') + cm.length + T(' машин, по которым есть и наш MMR, и выгрузка Manheim по VIN с пробегом. Из пре-сейла EDGE: ') + grp(x => !x.est) + T(', наша оценка по похожим: ') + grp(x => x.est) + '.';
    let ex = '';
    if (cs.length) {
      const eM = sMed(cs.map(x => Math.abs(x.mw - x.fact) / x.fact)), eW = sMed(cs.map(x => Math.abs(x.w - x.fact) / x.fact));
      const bM = cs.filter(x => Math.abs(x.mw - x.fact) < Math.abs(x.w - x.fact)).length, bW = cs.filter(x => Math.abs(x.w - x.fact) < Math.abs(x.mw - x.fact)).length;
      ex = '<p class="sv-line">' + T('Против цены продажи (') + cs.length + T(' проданных): продали за ') + sPct(sMed(cs.map(x => x.fact / x.mw))) + T(' от MMR Manheim и за ') + sPct(sMed(cs.map(x => x.fact / x.w))) + T(' от расчётного. Обычная ошибка: Manheim ') + sPct(eM) + T(', расчёт ') + sPct(eW) + '.</p>'
        + stack([[bM, 'c-g', T('Ближе Manheim')], [cs.length - bM - bW, 'c-n', T('Одинаково')], [bW, 'c-y', T('Ближе расчёт')]]);
    }
    h += '<section class="sv-card"><h3>' + T('Расчётный MMR против Manheim') + '</h3>'
      + hero('±' + Math.round(100 * sMed(dv)) + '%', T('расчёт от Manheim'), ln) + ex + '</section>';
  }
  // 3. против floor
  h += '<section class="sv-card"><h3>' + T('Цена продажи от floor price') + '</h3>';
  if (vf.length) {
    const fr = vf.map(flRes), G = fr.filter(r => r.c === 'ok').length, Yw = fr.filter(r => r.c === 'warn').length, R = fr.length - G - Yw;
    h += hero(pc(G, vf.length) + '%', T('по floor или дешевле'), T('Обычно отдают за ') + Math.round(sMed(rf) * 100) + T('% от floor. Машин с floor: ') + vf.length + '.')
      + stack([[G, 'c-g', T('По floor и ниже')], [Yw, 'c-y', T('Чуть выше')], [R, 'c-r', T('Намного выше')]]);
  } else h += '<p class="sv-line">' + T('За эти даты нет проданных машин с floor price и ценой продажи.') + '</p>';
  h += '</section>';
  // 4. сравнение групп: полоса от центра, слева дешевле (зелёная), справа дороже (красная)
  const div = (title, sub, key, lab, base, min, act) => {
    const by = {}; sold.forEach(x => { const g = key(x); if (!g) return; const r = base(x); if (r == null) return; (by[g] = by[g] || []).push(r); });
    const rows = Object.entries(by).filter(([, v]) => v.length >= min).sort((p, q) => q[1].length - p[1].length).slice(0, 14).map(([g, v]) => [g, sMed(v), v.length]);
    if (rows.length < 2) return '';
    const mx = Math.max(.1, ...rows.map(r => Math.abs(r[1] - 1)));
    return '<section class="sv-card"><h3>' + title + '</h3><p class="sv-note">' + sub + '</p><div class="sv-div">'
      + rows.map(([g, v, n]) => { const d = v - 1, w = Math.round(50 * Math.min(1, Math.abs(d) / mx)), dp = Math.round(d * 100);
        return '<' + (act ? 'button data-act="' + act + '" data-v="' + E(g) + '"' : 'div') + ' class="sv-row" title="' + E(lab(g)) + ': ' + Math.round(v * 100) + '%, ' + n + T(' шт.') + '"><span class="sv-n">' + E(lab(g)) + ' <small>' + n + '</small></span>'
          + '<span class="sv-bar"><i class="sv-c"></i><i class="' + (d < 0 ? 'c-g l' : 'c-r r') + '" style="width:' + w + '%"></i></span><b>' + (dp > 0 ? '+' : dp < 0 ? '−' : '') + Math.abs(dp) + '%</b></' + (act ? 'button' : 'div') + '>'; }).join('')
      + '</div></section>';
  };
  h += SST.mk ? div(T('Модели: цена от MMR'), T('Слева зелёным: отдают дешевле MMR, справа красным: дороже. Серая цифра: сколько продано.'), x => x.md, g => g, x => okM(x) ? x.fact / wM(x) : null, 3)
    : div(T('Марки: цена от MMR'), T('Слева зелёным: отдают дешевле MMR, справа красным: дороже. Серая цифра: сколько продано. Нажмите на марку, чтобы посмотреть только её.'), x => x.mk, g => g, x => okM(x) ? x.fact / wM(x) : null, 5, 'sst-mk');
  if (!SST.auc) h += div(T('Аукционы: расчётный MMR от Manheim'), T('Слева: наш расчёт ниже Manheim, справа: выше. Только проданные машины с выгрузкой Manheim.'), x => x.mw ? x.auc : '', g => AUC[g] || g, x => x.mw && x.w && x.w / x.mw > .3 && x.w / x.mw < 3 ? x.w / x.mw : null, 5);
  if (!SST.auc) h += div(T('Аукционы: цена от MMR'), T('Слева зелёным: дешевле MMR, справа красным: дороже.'), x => x.auc, g => AUC[g] || g, x => okM(x) ? x.fact / wM(x) : null, 5, 'sst-auc');
  if (!SST.mk) h += div(T('Продавцы: цена от floor'), T('Слева зелёным: отдают ниже floor, справа красным: выше.'), x => x.floor ? x.cons : '', g => g, x => x.floor ? x.fact / x.floor : null, 5);
  h += '<p class="sv-note">' + T('Считаются только машины, которые отдали сразу на аукционе. Офферы не входят.') + '</p>';
  box.innerHTML = h;
}
/* ---------- калькулятор MMR ----------
   Повторяет логику Manheim (замерено на 127 машинах в MMR, 26.11.2026; ошибка против MMR Manheim по нашим лотам: медиана 11%):
   пробег считается от среднего пробега модели; до +50% от среднего поправка линейная и симметричная,
   от +50% до +100% вдвое мягче, дальше ещё втрое мягче. Цена мили растёт со стоимостью машины (≈ 3,4e-5 × MMR^0,83 $/миля).
   Грейд считается от среднего грейда модели: каждый балл ниже отнимает $900 + 3,5% MMR, выше прибавляет меньше.
   База берётся из наших же данных: MMR из пресейла и продажи из постсейла похожих машин (та же модель, год ±2). Сайт Manheim не нужен. */
const MC = {
  rate: b => 3.37e-5 * Math.pow(Math.max(300, b), .83),
  avgMi: y => Math.round(30446 * Math.pow(Math.max(.5, new Date().getFullYear() + .5 - y), .6215) / 100) * 100,
  avgGr: y => { const a = new Date().getFullYear() - y; return a <= 1 ? 4.2 : a <= 4 ? 4.0 : a <= 6 ? 3.4 : a <= 9 ? 3.1 : a <= 12 ? 2.7 : a <= 16 ? 2.6 : 2.3; },
  odo(o, A, b) { const d = o - A, s = MC.rate(b); if (d <= 0) return -d * s;
    return -s * (Math.min(d, .5 * A) + .5 * Math.min(Math.max(0, d - .5 * A), .5 * A) + .32 * Math.max(0, d - A)); },
  grade(dg, b) { return dg < 0 ? dg * (900 + .035 * b) : Math.min(dg, 1) * (600 + .025 * b) + Math.max(0, dg - 1) * (420 + .035 * b); },
  base(v, o, A) { let b = v; for (let i = 0; i < 4; i++) b = Math.max(100, v - MC.odo(o, A, b)); return b; },
};
let MC_ALL = null, MC_V = '', MC_R = { all: .9 };
async function mmrcLoad() {
  if (MC_ALL && MC_V === S.index.version) return MC_ALL;
  MC_V = S.index.version; const out = [];
  for (const dd of S.index.dates) { let d; try { d = await getDate(dd.id); } catch (e) { continue; }
    d.lots.forEach(x => { const v = x.mw || (!x.est && x.w) || 0, fact = x.ss === 'sold' && x.fact > 0 ? x.fact : null;
      if ((v > 0 || fact) && x.y && x.mk && x.md) out.push({ d: dd.id, k: x.k, run: x.run, auc: x.auc, vin: x.vin, y: +x.y, mk: x.mk, md: x.md, st: x.st || '', o: +x.o || 0, g: parseFloat(x.g) || null, v, man: !!x.mw, fact }); }); }
  // одна машина на нескольких торгах: берём последние торги, но MMR и цену продажи с любых
  const by = {}; out.forEach(z => { const o = by[z.vin]; if (!o) { by[z.vin] = z; return; } const n = z.d > o.d ? z : o, m = n === z ? o : z;
    if (!n.fact && m.fact) n.fact = m.fact; if (!n.v && m.v) { n.v = m.v; n.man = m.man; } by[z.vin] = n; });
  MC_ALL = Object.values(by);
  // доля цены продажи от MMR по каждому аукциону, из постсейла: ею продажу переводим в MMR
  const r = {}; MC_ALL.forEach(z => { if (z.v > 0 && z.fact && z.fact / z.v > .4 && z.fact / z.v < 2) (r[z.auc] = r[z.auc] || []).push(z.fact / z.v); });
  const allR = [].concat(...Object.values(r)); MC_R = { all: allR.length >= 20 ? sMed(allR) : .9 };
  Object.entries(r).forEach(([a, v]) => { if (v.length >= 20) MC_R[a] = sMed(v); });
  return MC_ALL;
}
// точки для базы: MMR из пресейла (вес 1, выгрузка Manheim 1,5) и продажи из постсейла, переведённые в MMR (вес 0,6);
// каждая точка приводится к среднему пробегу и к году Y (±1 год ≈ 12%); вес: тот же год 1, ±1 год 0,4, ±2 года 0,15,
// тот же кузов ×3, свежие данные важнее (вдвое меньше вес через 90 дней)
MC.points = (comps, Y, st, opt) => { opt = opt || {}; const now = Date.now(), pts = [];
  comps.forEach(z => { const A = MC.avgMi(z.y), o = z.o > 1 ? z.o : A, yk = Math.pow(1.12, Y - z.y);
    const w = [1, .4, .15][Math.abs(z.y - Y)] * (st && z.st === st ? 3 : 1) * Math.pow(.5, Math.max(0, now - new Date(z.d + 'T12:00:00')) / 864e5 / 90);
    if (z.v > 0 && !(opt.noMan && z.man)) pts.push({ z, src: 'mmr', b: MC.base(z.v, o, A) * yk, w: w * (z.man ? 1.5 : 1) });
    if (z.fact && !opt.noSale) pts.push({ z, src: 'sale', b: MC.base(z.fact / (MC_R[z.auc] || MC_R.all), o, A) * yk, w: w * .6 }); });
  return pts.sort((p, q) => p.b - q.b); };
MC.wq = (pts, f) => { const t = pts.reduce((s, p) => s + p.w, 0); let a = 0; for (const p of pts) { a += p.w; if (a >= t * f) return p.b; } return pts[pts.length - 1].b; };
const MCS = { y: '', mk: '', md: '', st: '', o: '', g: '', vin: '' };
async function mmrcSheet(x) {
  if (x) Object.assign(MCS, { y: String(x.y || ''), mk: x.mk || '', md: x.md || '', st: x.st || '', o: x.o > 1 ? String(x.o) : '', g: x.g ? String(x.g) : '', vin: x.vin || '' });
  openSheet(T('Калькулятор MMR'), '<div id="mcF"><p class="empty">…</p></div><div id="mcB"></div>', true);
  const all = await mmrcLoad(); if (!$('#mcF')) return;
  mmrcForm(all); mmrcDraw();
}
function mmrcForm(all) {
  all = all || MC_ALL || [];
  const opt = (v, l, cur) => '<option value="' + E(v) + '"' + (String(v) === String(cur) ? ' selected' : '') + '>' + E(l) + '</option>';
  const mks = [...new Set(all.map(z => z.mk))].sort((a, b) => a.localeCompare(b));
  const mds = [...new Set(all.filter(z => z.mk === MCS.mk).map(z => z.md))].sort((a, b) => a.localeCompare(b));
  const sts = [...new Set(all.filter(z => z.mk === MCS.mk && z.md === MCS.md && z.st).map(z => z.st))].sort((a, b) => a.localeCompare(b));
  const now = new Date().getFullYear(), ys = []; for (let y = now + 1; y >= 2000; y--) ys.push(y);
  $('#mcF').innerHTML = '<div class="mc-vin"><input id="mc_vin" placeholder="' + T('VIN (необязательно)') + '" value="' + E(MCS.vin) + '" maxlength="17" autocapitalize="characters" spellcheck="false"><button class="btn" data-act="mc-scan" aria-label="' + T('Сканировать VIN') + '">📷</button><button class="btn" data-act="mc-vin">' + T('Найти') + '</button></div>'
    + '<div class="sst-f">'
    + '<label><span>' + T('Год') + '</span><select id="mc_y">' + opt('', '—', MCS.y) + ys.map(y => opt(y, y, MCS.y)).join('') + '</select></label>'
    + '<label><span>' + T('Марка') + '</span><select id="mc_mk">' + opt('', '—', MCS.mk) + mks.map(m => opt(m, m, MCS.mk)).join('') + '</select></label>'
    + '<label><span>' + T('Модель') + '</span><select id="mc_md">' + opt('', '—', MCS.md) + mds.map(m => opt(m, m, MCS.md)).join('') + '</select></label>'
    + '<label><span>' + T('Кузов, комплектация') + '</span><select id="mc_st">' + opt('', T('любая'), MCS.st) + sts.map(m => opt(m, m, MCS.st)).join('') + '</select></label>'
    + '<label><span>' + T('Пробег, миль') + '</span><input id="mc_o" inputmode="numeric" value="' + E(MCS.o) + '" placeholder="' + T('средний') + '"></label>'
    + '<label><span>' + T('Грейд 0–5') + '</span><input id="mc_g" inputmode="decimal" value="' + E(MCS.g) + '" placeholder="' + T('средний') + '"></label>'
    + '</div>';
}
function mmrcDraw() {
  const box = $('#mcB'); if (!box || !MC_ALL) return;
  const Y = +MCS.y, mk = MCS.mk, md = MCS.md;
  if (!Y || !mk || !md) { box.innerHTML = '<p class="sv-line muted">' + T('Выберите год, марку и модель или введите VIN. Пробег и грейд можно менять, MMR пересчитается сразу.') + '</p>'; return; }
  let comps = MC_ALL.filter(z => z.mk === mk && z.md === md && Math.abs(z.y - Y) <= 2);
  const pts = comps.length ? MC.points(comps, Y, MCS.st) : [];
  if (!pts.length) { box.innerHTML = '<p class="sv-line">' + T('На наших аукционах такой модели пока не было: ни MMR в пресейле, ни продаж в постсейле. Попробуйте соседний год или похожую модель.') + '</p>'; return; }
  const B = MC.wq(pts, .5), lo = MC.wq(pts, .25), hi = MC.wq(pts, .75), A = MC.avgMi(Y), G = MC.avgGr(Y);
  const o = parseInt(String(MCS.o).replace(/\D/g, '')) || A, g = parseFloat(String(MCS.g).replace(',', '.'));
  const ao = MC.odo(o, A, B), ag = isNaN(g) ? 0 : MC.grade(Math.max(0, Math.min(5, g)) - G, B);
  const V = Math.max(Math.round(B * .1), B + ao + ag), r25 = v => Math.round(v / 25) * 25;
  const k = V / B, same = comps.filter(z => z.y === Y).length;
  const sold = comps.filter(z => z.fact && z.fact / z.v > .4 && z.fact / z.v < 2), sr = sold.length >= 3 ? sMed(sold.map(z => z.fact / z.v)) : null;
  let h = '<section class="sv-card"><h3>' + T('Оценка MMR') + '</h3>'
    + '<div class="sv-hero"><b>' + M(r25(V)) + '</b><span>' + T('примерно ') + M(r25(lo * k)) + ' – ' + M(r25(hi * k)) + '</span></div>'
    + '<div class="mc-rows">'
    + '<div><span>' + T('База при среднем пробеге ') + A.toLocaleString('en-US') + T(' миль и среднем грейде ') + G.toFixed(1) + '</span><b>' + M(r25(B)) + '</b></div>'
    + '<div><span>' + T('Пробег ') + o.toLocaleString('en-US') + T(' миль') + (o === A ? '' : ' (' + (o > A ? '+' : '−') + Math.abs(o - A).toLocaleString('en-US') + ')') + '</span><b>' + (Math.round(ao) >= 0 ? '+' : '') + M(r25(ao)) + '</b></div>'
    + '<div><span>' + T('Грейд ') + (isNaN(g) ? T('средний') : g.toFixed(1)) + '</span><b>' + (Math.round(ag) >= 0 ? '+' : '') + M(r25(ag)) + '</b></div>'
    + '</div>'
    + '<p class="sv-note">' + T('По ') + comps.length + T(' похожим машинам с наших аукционов') + (same < comps.length ? T(' (того же года ') + same + ')' : '') + ': ' + T('MMR из пресейла ') + pts.filter(p => p.src === 'mmr').length + T(', продаж из постсейла ') + pts.filter(p => p.src === 'sale').length + T('. Цена мили для такой машины около ') + (MC.rate(B) * 100).toFixed(1) + T(' цента.') + (sr ? T(' Такие уходят на аукционе в среднем за ') + Math.round(sr * 100) + T('% от MMR, это около ') + M(r25(V * sr)) + '.' : '') + '</p></section>';
  // таблица: как меняется MMR от пробега
  const steps = [.5, .75, 1, 1.25, 1.5, 2].map(f => Math.round(A * f / 1000) * 1000);
  h += '<section class="sv-card"><h3>' + T('MMR при другом пробеге') + '</h3><div class="mc-rows">' + steps.map(m => '<div><span>' + m.toLocaleString('en-US') + T(' миль') + '</span><b>' + M(r25(Math.max(B * .1, B + MC.odo(m, A, B) + ag))) + '</b></div>').join('') + '</div></section>';
  h += '<section class="sv-card"><h3>' + T('Похожие машины') + '</h3><div class="mc-rows">' + comps.slice().sort((p, q) => Math.abs(p.y - Y) - Math.abs(q.y - Y) || Math.abs(p.o - o) - Math.abs(q.o - o)).slice(0, 12).map(z =>
    '<button class="mc-c" data-nv="' + E(z.vin) + '" data-nd="' + E(z.d) + '"><span>' + z.y + ' ' + E(z.md) + ' ' + E(z.st.split(' ')[0] || '') + '<small>' + fmtDate(z.d) + ' · ' + E(AUC[z.auc] || z.auc) + ' · ' + (z.o > 1 ? z.o.toLocaleString('en-US') + T(' миль') : T('пробег ?')) + (z.g ? ' · ' + z.g : '') + '</small></span><b>' + (z.v ? M(z.v) : '—') + (z.fact ? '<small>' + T('продана ') + M(z.fact) + '</small>' : '') + '</b></button>').join('') + '</div>'
    + '<p class="sv-note">' + T('Справа MMR машины на день торгов (из пресейла, с её пробегом) и цена, за которую её отдали. Продажа переводится в MMR по доле для аукциона: ') + Object.entries(MC_R).filter(([a]) => a !== 'all').map(([a, v]) => (AUC[a] || a) + ' ' + Math.round(v * 100) + '%').join(', ') + '.' + '</p></section>';
  box.innerHTML = h;
}
async function mmrcVin() {
  const i = $('#mc_vin'); if (!i) return; const vin = i.value.trim().toUpperCase(); MCS.vin = vin;
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) { toast(T('VIN: 17 знаков, без I, O и Q')); return; }
  const own = (MC_ALL || []).filter(z => z.vin === vin).sort((p, q) => q.d.localeCompare(p.d))[0];
  if (own) { Object.assign(MCS, { y: String(own.y), mk: own.mk, md: own.md, st: own.st, o: own.o > 1 ? String(own.o) : MCS.o, g: own.g ? String(own.g) : MCS.g }); mmrcForm(); mmrcDraw(); toast(T('Нашёл на наших торгах: ') + fmtDate(own.d)); return; }
  try {
    const j = await (await fetch('https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/' + vin + '?format=json')).json(), r = j.Results && j.Results[0];
    if (!r || !r.ModelYear) throw 0;
    const mk = (MC_ALL || []).map(z => z.mk).find(m => m.toLowerCase() === String(r.Make).toLowerCase()) || r.Make;
    const want = String(r.Model || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const mds = [...new Set((MC_ALL || []).filter(z => z.mk === mk).map(z => z.md))];
    mds.sort((a, b) => a.length - b.length); const md = mds.find(m => m.toLowerCase().replace(/[^a-z0-9]/g, '') === want) || mds.find(m => want.startsWith(m.toLowerCase().replace(/[^a-z0-9]/g, '')) || m.toLowerCase().replace(/[^a-z0-9]/g, '').startsWith(want)) || '';
    Object.assign(MCS, { y: String(r.ModelYear), mk, md, st: '' }); mmrcForm(); mmrcDraw();
    toast(r.ModelYear + ' ' + r.Make + ' ' + r.Model + (md ? '' : T(': такой модели у нас нет, выберите похожую')));
  } catch (e) { toast(T('Не удалось расшифровать VIN')); }
}
/* ---------- история изменений (только владелец) ---------- */
async function changelogSheet() {
  openSheet(T('История изменений'), '<p class="empty">…</p>', true);
  let a = [];
  try { a = await (await fetch('data/changelog.json?t=' + Date.now(), { cache: 'no-store' })).json(); } catch (e) { const sh = $('#sheet'); if (sh) sh.querySelector('.empty').textContent = T('Нет связи, попробуйте позже.'); return; }
  const sh = $('#sheet'); if (!sh || !sheetOpen) return;
  const tz = 'America/Chicago', loc = LANG === 'en' ? 'en-US' : 'ru-RU';
  const day = d => d.toLocaleDateString(loc, { timeZone: tz, day: 'numeric', month: 'long', weekday: 'short' });
  const tm = d => d.toLocaleTimeString(loc, { timeZone: tz, hour: '2-digit', minute: '2-digit' });
  let h = '<p class="muted" style="margin:0 0 10px;font-size:13px">' + a.length + T(' изменений. Время по Хьюстону.') + '</p>', cur = '';
  a.slice().reverse().forEach(x => { const d = new Date(x.at), k = day(d);
    if (k !== cur) { if (cur) h += '</ol>'; h += '<h3 class="cl-d">' + E(k) + '</h3><ol class="cl">'; cur = k; }
    h += '<li><time>' + tm(d) + '</time><div><b>' + E(x.q) + '</b><span>' + E(x.r) + '</span></div></li>'; });
  if (cur) h += '</ol>';
  sh.querySelector('.empty').outerHTML = h;
}

/* ---------- шторка ---------- */
let sheetOpen = false;
function openSheet(title, html, full, actions) {
  const sh = $('#sheet');
  sh.className = 'sheet' + (full ? ' full' : '');
  sh.innerHTML = (full ? '' : '<div class="grip"></div>') + '<div class="sheet-h"><h2 id="sheetTitle">' + title + '</h2>' + (actions || '') + '<button data-act="close">' + (full ? T('Назад') : T('Готово')) + '</button></div>' + html;
  sh.hidden = false; $('#sheetBg').hidden = false; document.body.style.overflow = 'hidden';
  sh.scrollTop = 0;
  if (!sheetOpen) S.sheetY = window.scrollY;
  if (!sheetOpen) { try { if (S.replaceNext) history.replaceState({ sheet: 1 }, ''); else history.pushState({ sheet: 1 }, ''); } catch (e) {} }
  S.replaceNext = false;
  sheetOpen = true; S.openLot = S.pendingLot || null; S.pendingLot = null;
}
function closeSheet(fromPop) {
  if (!sheetOpen) return;
  const ta = $('#sheet textarea.note'); if (ta) saveNote(ta);
  $('#sheet').hidden = true; $('#sheetBg').hidden = true; document.body.style.overflow = '';
  sheetOpen = false; S.openLot = null;
  if (!fromPop) { try { history.back(); } catch (e) {} }
  if (S.tab === 'lots') drawLots(true); else if (S.tab !== 'results') keepScroll(render);
  saveView();
}
window.addEventListener('popstate', () => { if (S.popSkip) { S.popSkip = false; return; } if ($('#scan')) return; if (closeGal(true)) return; if (sheetOpen) closeSheet(true); });

function detail(k) {
  const x = S.d.map[k]; if (!x) return;
  S.pendingLot = k; setTimeout(saveView, 0);
  const n = noteOf(x), link = lotUrl(x), ch = chance(x);
  const bid = x.max != null && x.max > 0 ? x.max : x.w || '';
  let chips = titleChip(x) + lightChip(x);
  if (x.g) chips += '<span class="chip">' + T('Оценка ') + E(x.g) + '</span>';
  if (x.t) chips += x.t === 'At Auction' ? '<span class="chip good">' + T('Тайтл на месте') + '</span>' : '<span class="chip warn">' + E(x.t) + '</span>';
  if (x.cls && !(x.cls === 'clean' && ANN_MARK.test(x.a || ''))) chips += '<span class="chip ' + (CLS[x.cls] || CLS.clean)[0] + '">' + (x.cls === 'noinop' ? noinopLabel(x) : (CLS[x.cls] || CLS.clean)[1]) + '</span>';
  if (ANN_MARK.test(x.a || '') && !x.hist) chips += '<span class="chip warn">' + E(annText(x).split(/;\s*/).filter(t => /прокат|флот|изъят|rental|fleet|repo/i.test(t)).join(', ') || annText(x)) + '</span>';
  if (ch) chips += '<span class="chip ' + ch[0] + '">' + T('Шанс купить: ') + ch[1] + '</span>';
  if (x.bn) chips += '<span class="chip">Buy Now ' + M(x.bn) + '</span>';
  if (x.floor) chips += '<span class="chip' + (x.max != null && x.floor > x.max ? ' warn' : '') + '">' + T('Floor price ') + M(x.floor) + (x.max != null && x.floor > x.max ? T(', выше нашей ставки') : '') + '</span>';
  { const fr = flRes(x); if (fr) chips += '<span class="chip ' + (fr.c === 'ok' ? 'good' : fr.c) + '">' + E(fr.t) + '</span>'; }
  let info = '';
  if (x.cr) info += '<p class="p acc">' + E(x.cr) + '</p>';
  if (hasAnn(x)) info += '<p class="p">' + T('Пометка аукциона: ') + hl(x) + '</p>';
  if (x.whyn) info += '<p class="p">' + T('Почему не в подборке: ') + (HOT_R.test(x.whyn) ? '<span class="hot-r">' + E(x.whyn) + '</span>' : HOT_Y.test(x.whyn) ? '<span class="hot-y">' + E(x.whyn) + '</span>' : E(x.whyn)) + '</p>';
  if (x.past && x.past.length) { const lp = x.past.filter(p => p.p).slice(-1)[0]; info += '<div class="p seen ' + seenLv(x) + '"><b>' + pastHead(x) + '</b><ul>' + x.past.map(p => '<li>' + pastLine(p, x) + '</li>').join('') + '</ul>' + (lp && x.w && lp.p < .7 * x.w ? '<span class="wrn-t">' + T(' Последний итог намного ниже MMR: возможен скрытый дефект.') + '</span>' : '') + '</div>'; }
  else if (x.prior) info += '<p class="p wrn">' + T('Уже была на торгах ') + fmtDate(x.prior.date) + T(' за ') + M(x.prior.price) + '.' + (x.w && x.prior.price < .7 * x.w ? T(' Это намного ниже MMR: возможен скрытый дефект.') : '') + '</p>';
  if (x.seen) info += '<p class="p wrn">' + T('Была в каталоге ') + E(x.seen) + T(': выставляется повторно.') + '</p>';
  if (x.hx) info += '<p class="p ' + (x.hxbad ? 'wrn' : '') + '"><b>' + T('История (AutoCheck):') + '</b> ' + E(x.hx) + '</p>';
  if (x.cons) info += '<p class="p muted">' + T('Продавец: ') + E(x.cons) + (x.drv && x.drv !== 'N/A' ? ' · ' + E(x.drv) : '') + (x.eng ? ' · ' + E(x.eng) : '') + '</p>';
  const html = '<div class="d-card">' + galStrip(x) + '<div class="lot-top">' + lightDot(x) + '<span class="run">' + E(x.run) + '</span><span class="where">' + E(AUC[x.auc] || x.auc) + ' · ' + dLabel(S.d) + ', ' + slot(x) + '</span></div>'
    + '<h3 class="d-name">' + E(carTitle(x)) + '</h3><p class="sub">' + (x.o > 500 ? N(x.o) + ' mi · ' : '') + E(COLOR[x.c] || String(x.c || '').toLowerCase()) + (x.tr ? (x.est ? ' · EDGE: ' : ' · Manheim: ') + E(x.tr) : '') + '</p>' + flResTag(x)
    + (chips ? '<div class="chips">' + chips + '</div>' : '') + factText(x) + '</div>'
    + (isInop(x) ? '<div class="d-card"><div class="grid6"><div class="hl"><b>' + M(x.w) + '</b><span>Adjusted MMR' + wLab(x) + '</span></div></div><p class="muted" style="margin-top:6px">' + T('Неходячая машина: прибыль, цену продажи и макс. ставку не считаем, только MMR.') + '</p></div>' : '')
    + (isInop(x) ? '' : '<div class="d-card"><div class="grid6"><div class="hl"><b>' + M(x.w) + '</b><span>Adjusted MMR' + wLab(x) + '</span></div><div><b>' + M(x.w != null ? x.w + FEE : null) + '</b><span>' + T('MMR + сбор ') + M(FEE) + '</span></div><div><b>' + M(x.r) + '</b><span>' + (x.est ? T('ретейл, оценка') : T('ретейл Manheim')) + '</span></div><div><b>' + M(x.sale) + '</b><span>' + T('цена продажи') + '</span></div><div><b class="' + profCls(x) + '">' + M(x.prof) + '</b><span>' + T('прибыль по MMR') + '</span></div><div><b>' + M(x.max) + '</b><span>' + T('макс. ставка') + (x.margin ? T(' (прибыль ') + M(x.margin) + ')' : '') + '</span></div>' + ((nf => nf && (nf.bid || nf.ws) ? (nf.bid ? '<div><b>' + M(nf.bid) + '</b><span>' + T('ставка по заметке') + '</span></div>' : '') + (nf.ws ? '<div><b>' + M(nf.ws) + '</b><span>' + T('WS по заметке') + '</span></div>' : '') : '')(noteFlags(noteOf(x)))) + '</div>'
    + '<p style="margin:8px 0 0"><button class="btn" data-act="mmrc" data-k="' + E(x.k) + '">🧮 ' + T('MMR при другом пробеге или грейде') + '</button></p>'
    + (x.est ? '<p class="muted" style="margin-top:6px">' + T('Новый лот: Manheim ещё не смотрели. MMR и ретейл оценены по похожим машинам с прошлых торгов.') + ' ' + E(x.src || '') + '</p>' : '')
    + (x.demand ? '<p class="p"><b>' + T('Спрос ') + x.demand + '/10</b>' + (x.sell ? T(', продаётся за ') + E(weeks(x.sell)) : '') + '</p>' : '') + '</div>')
    + (x.sale != null && !isInop(x) ? '<div class="d-card"><h3>' + T('Калькулятор ставки') + '</h3><div class="calc"><input id="bid" type="number" inputmode="numeric" value="' + E(bid) + '" aria-label="' + T('Ваша ставка, $') + '"><div class="calc-out" id="calcOut"></div></div>'
      + '<div class="calc2"><label>' + T('Доп. расходы: детали, покраска, перегон, $') + '<input id="extra" type="number" inputmode="numeric" placeholder="0" value="' + E((LS.get('extra-v1', {})[x.vin || k]) || '') + '"></label><div id="calcFull"></div></div></div>' : '')
    + (isInop(x) || !x.w ? '' : '<div class="d-card" id="rangeCard" data-k="' + E(k) + '"><h3>' + T('Вероятная цена на торгах') + '</h3><div class="sk-line"></div><div class="sk-line short"></div></div>')
    + rtLine(x, true)
    + sndCard(x)
    + proCard(x)
    + (x.vin ? '<div class="d-card insp" id="inspCard" data-k="' + E(k) + '">' + inspCard(x) + '</div>' : '')
    + (info ? '<div class="d-card">' + info + '</div>' : '')
    + '<div class="d-card"><h3><label for="note">' + T('Заметка после осмотра') + (n && n.date && n.date !== S.date ? T(' (от ') + fmtDate(n.date) + T(', лот ') + E(n.run) + ')' : '') + '</label></h3><textarea class="note' + (n ? ' has' : '') + '" id="note" data-k="' + E(k) + '" placeholder="' + T('Что увидели: кузов, мотор, салон, запах, ошибки') + '">' + E(n ? n.text : '') + '</textarea><div class="note-bar"><p class="muted" id="nstat" style="font-size:12.5px">' + E(noteStatus(n)) + '</p><button class="btn" data-act="note-done">' + T('Сохранить') + '</button></div></div>'
    + '<div class="d-card obd" id="obdCard" data-k="' + E(k) + '">' + obdCard(x) + '</div>'
    + '<div class="d-card"><p class="vin">VIN ' + E(x.vin || T('нет')) + '</p><div class="btns">'
    + '<button class="btn" data-fav="' + E(k) + '">' + (isFav(x) ? T('★ В избранном') : T('☆ В избранное')) + '</button>'
    + (x.vin ? '<button class="btn" data-act="copy" data-v="' + E(x.vin) + '">' + T('Скопировать VIN') + '</button>' : '')
    + (link ? '<a class="btn pri" href="' + E(link) + '" target="_blank" rel="noopener">' + T('Открыть лот') + '</a>' : '')
    + '<button class="btn" data-act="share-lot" data-k="' + E(k) + '">' + T('Поделиться') + '</button>'
    + (canSend() ? '<button class="btn" data-act="snd" data-k="' + E(k) + '">' + T('→ Покупателю') + '</button>' : '')
    + '<button class="btn" data-act="cmp" data-k="' + E(k) + '">' + (inCmp(x) ? T('✓ В сравнении') : T('⇄ Сравнить')) + '</button>'
    + '</div></div>';
  const pos = S.tab === 'lots' ? LOTS_CUR.indexOf(x) : -1;
  const nav = pos < 0 ? '' : '<span class="d-nav"><button data-act="lot-prev" aria-label="' + T('Предыдущий лот') + '"' + (pos ? '' : ' disabled') + '>‹</button><span>' + (pos + 1) + '/' + LOTS_CUR.length + '</span><button data-act="lot-next" aria-label="' + T('Следующий лот') + '"' + (pos < LOTS_CUR.length - 1 ? '' : ' disabled') + '>›</button></span>';
  openSheet(T('Лот ') + E(x.run) + (x.vin ? '<small class="h-vin vin" data-act="copy" data-v="' + E(x.vin) + '" title="' + T('Скопировать VIN') + '">' + E(x.vin) + '</small>' : ''), html, true, nav);
  calc(x); obdThumbs(x); inspLoad(x); priceRange(x);
}
/* ---------- ошибки OBD: скриншот ThinkDiag у машины, коды распознаются в приложении, пояснения из справочника obd.js ---------- */
const OBD_IMG = {};
function obdOf(x) { const o = x && x.vin && S.obd[x.vin]; return o && ((o.codes && o.codes.length) || (o.shots && o.shots.length)) ? o : null; }
function obdCard(x) {
  let h = '<h3>' + T('Ошибки OBD (ThinkDiag)') + '</h3>';
  if (!x.vin) return h + '<p class="muted">' + T('У лота нет VIN: скриншот не к чему привязать.') + '</p>';
  if (!window.OBD) return h + '<p class="muted">' + T('Загрузка…') + '</p>';
  const o = obdOf(x), v = o && OBD.verdict(o.codes, x.mk);
  if (o && o.shots.length) h += '<div class="obd-shots">' + o.shots.map(s => '<button class="obd-th" data-act="obd-view" data-id="' + E(s.id) + '" aria-label="' + T('Открыть скриншот') + '"><img alt="" data-obd="' + E(s.id) + '"' + (OBD_IMG[x.vin + '/' + s.id] ? ' src="' + OBD_IMG[x.vin + '/' + s.id] + '"' : '') + '></button>').join('') + '</div>';
  if (v) h += '<p class="obd-v ' + OBD.SEV[v.s][0] + '"><b>' + E(T(v.t)) + '</b></p>';
  if (o && o.codes.length) h += '<ul class="obd-list">' + o.codes.map((c, i) => { const f = OBD.info(c.c, c.d, x.mk), sv = OBD.SEV[f.s]; return '<li class="' + sv[0] + '"><div class="obd-h"><b class="obd-c' + (c.c ? '' : ' nc') + '">' + E(c.c || c.rc || T('без кода')) + '</b><span class="obd-sev">' + T(sv[1]) + '</span>' + (c.st ? '<span class="obd-st">' + T(OBD.ST[c.st]) + '</span>' : '') + '<button class="obd-rm" data-act="obd-rm" data-i="' + i + '" aria-label="' + T('Убрать код') + '">✕</button></div><p class="obd-t">' + E(f.t) + '</p><p class="obd-n">' + E(f.n) + '</p>' + (c.c && c.d && f.known ? '<p class="obd-en">ThinkDiag: ' + E(c.d) + '</p>' : '') + '</li>'; }).join('') + '</ul>';
  else if (o) h += '<p class="muted">' + T('Коды на скриншоте не распознались. Введите их ниже.') + '</p>';
  h += '<div class="obd-bar"><label class="btn pri obd-add">' + T('📷 Добавить скриншот') + '<input type="file" accept="image/*" multiple id="obdFile" hidden></label></div>'
    + '<div class="obd-man"><input id="obdIn" type="text" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="' + T('Код вручную: P0420, U0100') + '" aria-label="' + T('Код ошибки') + '"><button class="btn" data-act="obd-code">' + T('Добавить') + '</button></div>';
  const Y = window.Sync && Sync.st;
  const err = Y && Y.obdErr === 'rules' ? T('Не сохраняется в базе: в Firebase нужно добавить правило для obd (см. сообщение в чате).') : Y && Y.obdErr ? Y.obdErr : '';
  const pendN = window.Sync && Sync.obdPending ? Sync.obdPending() : 0;
  h += '<p class="muted obd-stat" id="obdSt">' + E(err ? err + (pendN ? T(' Неотправленных: ') + pendN + T(', отправятся сами.') : '') : pendN ? T('Ждёт отправки в базу, отправится само при подключении.') : (o && o.by ? T('Добавил ') + o.by + (o.at ? ', ' + new Date(o.at).toLocaleString(LOCALE, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '') : T('Скриншот с ошибками увидят все. Коды распознаются автоматически.'))) + '</p>';
  return h;
}
function obdRedraw() { const c = $('#obdCard'); if (!c) return; const x = S.d.map[c.dataset.k]; if (!x) return; const a = document.activeElement, keep = a && a.id === 'obdIn' ? a.value : null; c.innerHTML = obdCard(x); if (keep != null) { const i = $('#obdIn'); i.value = keep; i.focus(); } obdThumbs(x); }
async function obdThumbs(x) {
  const o = obdOf(x); if (!o) return;
  for (const s of o.shots) {
    const key = x.vin + '/' + s.id;
    if (!OBD_IMG[key] && window.Sync && Sync.obdImg) { const d = await Sync.obdImg(x.vin, s.id); if (d) OBD_IMG[key] = d; }
    const im = document.querySelector('img[data-obd="' + CSS.escape(s.id) + '"]'); if (im && OBD_IMG[key] && im.src !== OBD_IMG[key]) im.src = OBD_IMG[key];
  }
}
function obdSave(x, o, img) {
  o.car = carName(x); o.run = x.run; o.date = x._d || S.date;
  const Y = window.Sync && Sync.st; o.by = (Y && Y.user && Y.user.name) || o.by || ''; o.at = new Date().toISOString();
  if (!o.codes.length && !o.shots.length) delete S.obd[x.vin]; else S.obd[x.vin] = o;
  LS.set('auction-obd-v1', S.obd);
  obdRedraw();
  if (window.Sync && Sync.pushObd) return Sync.pushObd(x.vin, o.codes.length || o.shots.length ? o : null, img).then(() => obdRedraw());
}
function obdCur() { const c = $('#obdCard'), x = c && S.d.map[c.dataset.k]; if (!x || !x.vin) return null; const o = S.obd[x.vin] ? JSON.parse(JSON.stringify(S.obd[x.vin])) : { codes: [], shots: [] }; o.codes = o.codes || []; o.shots = o.shots || []; return [x, o]; }
function loadImg(f) { return new Promise((ok, bad) => { const u = URL.createObjectURL(f), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = e => { URL.revokeObjectURL(u); bad(e); }; im.src = u; }); }
// сжатие для базы: длинная сторона до 1600px, JPEG ~150–300 КБ (лимит документа Firestore 1 МБ)
function obdShrink(im) {
  let q = .72, mx = 1600, out = '';
  for (let t = 0; t < 4; t++) {
    const r = Math.min(1, mx / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(im.naturalWidth * r); c.height = Math.round(im.naturalHeight * r);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    out = c.toDataURL('image/jpeg', q);
    if (out.length < 700000) break; q -= .12; mx -= 300;
  }
  return out;
}
// для распознавания: красная печать THINKCAR стирается, серый, тёмная тема переворачивается в светлую, мелкий скриншот увеличивается
function obdPrep(im) {
  const r = Math.max(1, 1400 / im.naturalWidth), c = document.createElement('canvas');
  c.width = Math.round(im.naturalWidth * Math.min(r, 2.5)); c.height = Math.round(im.naturalHeight * Math.min(r, 2.5));
  const g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data; let sum = 0;
  for (let i = 0; i < p.length; i += 4) { const R = p[i], G = p[i + 1], B = p[i + 2]; const l = (R > 140 && R - G > 60 && R - B > 60) ? 255 : .299 * R + .587 * G + .114 * B; p[i] = p[i + 1] = p[i + 2] = l; sum += l; }
  if (sum / (p.length / 4) < 110) for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = 255 - p[i];
  g.putImageData(d, 0, 0); return c;
}
let OCR2 = null, ocr2T = 0;
function ocrText() {
  if (!OCR2) OCR2 = (async () => {
    if (!window.Tesseract) await new Promise((ok, bad) => { const s = document.createElement('script'); s.src = 'vendor/tess/tesseract.min.js'; s.onload = ok; s.onerror = bad; document.head.appendChild(s); });
    const base = new URL('vendor/tess/', location.href).href;
    return Tesseract.createWorker(['rus', 'eng'], 1, { workerPath: base + 'worker.min.js', corePath: base, langPath: base, gzip: true, workerBlobURL: false });
  })().catch(e => { OCR2 = null; throw e; });
  clearTimeout(ocr2T);
  return OCR2;
}
function ocrIdle() { clearTimeout(ocr2T); ocr2T = setTimeout(() => { if (OCR2) OCR2.then(w => w.terminate()).catch(() => {}); OCR2 = null; }, 90000); }
async function obdAdd(files) {
  const cur = obdCur(); if (!cur) return; const [x, o] = cur;
  const say = t => { const el = $('#obdSt'); if (el) el.textContent = t; };
  for (const f of files) {
    let im; try { im = await loadImg(f); } catch (e) { toast(T('Не получилось открыть картинку')); continue; }
    say(T('Сохраняю скриншот…'));
    const data = obdShrink(im), id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    OBD_IMG[x.vin + '/' + id] = data;
    o.shots.push({ id, at: new Date().toISOString(), by: (window.Sync && Sync.st.user && Sync.st.user.name) || '' });
    obdSave(x, o, { id, data });
    say(T('Распознаю коды ошибок…'));
    let found = [];
    try { const w = await ocrText(); const r = await w.recognize(obdPrep(im)); found = OBD.parse(r.data.text); ocrIdle(); } catch (e) { console.warn('ocr', e); }
    const add = found.filter(c => !o.codes.some(z => c.c ? z.c === c.c : c.rc ? z.rc === c.rc : !z.c && z.d === c.d));
    o.codes.push(...add);
    if (add.length) obdSave(x, o);
    toast(found.length ? T('Найдено ошибок: ') + found.length : T('Коды не распознаны: введите вручную'));
  }
  obdRedraw();
}
function obdView(id) {
  const cur = obdCur(); if (!cur) return; const [x] = cur, src = OBD_IMG[x.vin + '/' + id]; if (!src) return;
  const v = document.createElement('div'); v.className = 'obd-view'; v.setAttribute('role', 'dialog'); v.setAttribute('aria-modal', 'true');
  v.innerHTML = '<img alt="' + T('Скриншот OBD') + '" src="' + src + '"><div class="obd-vbar"><button class="btn" data-act="obd-del-img" data-id="' + E(id) + '">' + T('Удалить скриншот') + '</button><button class="btn pri" data-act="obd-close">' + T('Закрыть') + '</button></div>';
  document.body.appendChild(v);
}
function inspRepair(x) { const o = x.vin && S.insp[x.vin]; if (!o) return 0; const st = o.items || {}; return inspItems(x).filter(i => st[i.id] === 'bad').reduce((a, i) => a + i.c, 0); }
function calc(x) {
  const i = $('#bid'), o = $('#calcOut'); if (!i || !o) return;
  const b = +i.value || 0, tot = b + FEE, pr = x.sale - tot;
  o.innerHTML = T('С учётом сбора: ') + '<b>' + M(tot) + '</b><br>' + T('Прибыль: ') + '<b class="' + (pr >= (x.margin || 1000) ? 'pos' : pr > 0 ? 'mid' : 'neg') + '">' + M(pr) + '</b>' + (x.w ? ' · ' + Math.round(100 * b / x.w) + T('% от MMR') : '');
  const f = $('#calcFull'); if (!f) return;
  const rep = inspRepair(x), ex = +(($('#extra') || {}).value) || 0, all = tot + rep + ex, pr2 = x.sale - all;
  f.innerHTML = '<div class="fc-r"><span>' + T('Ставка') + '</span><b>' + M(b) + '</b></div><div class="fc-r"><span>' + T('Сбор аукциона') + '</span><b>' + M(FEE) + '</b></div>'
    + '<div class="fc-r"><span>' + T('Ремонт по осмотру') + '</span><b>' + (rep ? M(rep) : '—') + '</b></div>' + (ex ? '<div class="fc-r"><span>' + T('Доп. расходы') + '</span><b>' + M(ex) + '</b></div>' : '')
    + '<div class="fc-r tot"><span>' + T('Полная стоимость') + '</span><b>' + M(all) + '</b></div><div class="fc-r tot"><span>' + T('Прибыль после ремонта') + '</span><b class="' + (pr2 >= (x.margin || 1000) ? 'pos' : pr2 > 0 ? 'mid' : 'neg') + '">' + M(pr2) + '</b></div>'
    + (rep ? '' : '<p class="muted">' + T('Отметьте ✗ в «Осмотре на площадке», и ремонт добавится сам.') + '</p>');
}
function saveNote(ta) {
  const x = S.d.map[ta.dataset.k]; if (!x || !x.vin) return;
  const text = ta.value.trim();
  if (!setNote(x.vin, text, x, x._d || S.date)) return;
  const st = $('#nstat'); if (st) st.textContent = T('Сохранено');
  ta.classList.toggle('has', !!text);
}
function notesSheet() {
  const list = Object.entries(S.notes).filter(([, n]) => n && n.text).sort((a, b) => String(b[1].updatedAt || '').localeCompare(String(a[1].updatedAt || '')));
  openSheet(T('Заметки'), list.length ? '<div class="rows">' + list.map(([v, n]) => '<button class="r" data-nv="' + E(v) + '" data-nd="' + E(n.date || '') + '"><div class="l"><b>' + E(n.car || '') + '</b><br><small>' + fmtDate(n.date) + T(' · лот ') + E(n.run) + ' · <span class="vin">' + E(v) + '</span></small><p style="margin-top:4px">' + E(n.text) + '</p>' + (n.by ? '<small>' + E(noteWho(n)) + '</small>' : '') + '</div></button>').join('') + '</div><div class="btns"><button class="btn pri" data-act="share-notes">' + T('Отправить все заметки') + '</button><button class="btn" data-act="copy-notes">' + T('Скопировать') + '</button></div><p class="muted" style="font-size:13px;margin-top:10px">' + T('Отправьте заметки в чат с Claude, и он учтёт их в следующем анализе.') + '</p>' : '<p class="empty">' + T('Заметок пока нет. Откройте машину и напишите, что увидели на осмотре.') + '</p>', true);
}
function notesText() { return Object.entries(S.notes).filter(([, n]) => n && n.text).map(([v, n]) => fmtDate(n.date) + ' ' + (n.run || '') + ' ' + (n.car || '') + ' VIN ' + v + ': ' + n.text).join('\n'); }
function howSheet() {
  const gen = '<ul><li>' + T('Прибыль = цена продажи − MMR − расходы.') + '</li><li>' + T('Макс. ставка = цена продажи − расходы − желаемая прибыль ($1 500 для машин дороже $5 000, $1 000 для флипа).') + '</li><li>' + T('Цена продажи = ретейл Manheim с поправкой на быструю продажу и историю машины.') + '</li><li>' + T('Итого') + ': ' + M(FEE) + ' (' + T('Комиссия аукциона') + ' ' + M(FEES.auc) + ' + ' + T('Дилер фи') + ' ' + M(FEES.dealer) + ')</li></ul>';
  openSheet(T('Как считается'), '<div class="txt">' + gen + (LANG === 'ru' ? (S.d.how || '') : '<p class="muted">' + T('Подробное описание расчёта доступно на русском языке.') + ' ' + T('Риски и история машины пока только на русском.') + '</p>') + '</div>', true);
}
function feesCard() {
  return '<div class="fees"><div class="fees-h"><b>' + T('Мои расходы на машину') + '</b><span>' + T('Итого') + ' <b id="feeTot">' + M(FEE) + '</b></span></div>'
    + '<div class="fees-row"><label>' + T('Комиссия аукциона') + '<span class="money-in">$<input id="fee_auc" type="number" inputmode="numeric" min="0" step="50" value="' + E(FEES.auc) + '"></span></label>'
    + '<label>' + T('Дилер фи') + '<span class="money-in">$<input id="fee_dealer" type="number" inputmode="numeric" min="0" step="50" value="' + E(FEES.dealer) + '"></span></label></div>'
    + '<p class="fees-note">' + T('Прибыль и макс. ставка пересчитываются сразу.') + '</p></div>';
}
function setFees() {
  FEES.auc = Math.max(0, +($('#fee_auc') || {}).value || 0); FEES.dealer = Math.max(0, +($('#fee_dealer') || {}).value || 0);
  LS.set('fees-v1', { auc: FEES.auc, dealer: FEES.dealer }); FEE = feeTotal();
  Object.values(S.cache).forEach(applyFees);
  const t = $('#feeTot'); if (t) t.textContent = M(FEE);
  const best = $('#bestList'); if (best) best.innerHTML = bestLots().map(lotCard).join('');
}
/* ---------- шрифт и размер текста ---------- */
const FONTS = [['sys', 'Onest, по умолчанию'], ['system', 'Системный'], ['nunito', 'Nunito, округлый'], ['serif', 'PT Serif, с засечками'], ['mono', 'IBM Plex Mono, моноширинный']];
const SIZES = [[0.9, 'Мелкий'], [1, 'Обычный'], [1.1, 'Крупный'], [1.25, 'Очень крупный']];
function fontPref() { const p = LS.get('font-v1', {}) || {}; return { f: FONTS.some(x => x[0] === p.f) ? p.f : 'sys', z: SIZES.some(x => x[0] === p.z) ? p.z : 1 }; }
function applyFont() { const p = fontPref(); document.documentElement.dataset.font = p.f; document.body.style.zoom = p.z === 1 ? '' : p.z; }
function fontLabel() { const p = fontPref(); return T(FONTS.find(x => x[0] === p.f)[1]) + ' · ' + T(SIZES.find(x => x[0] === p.z)[1]).toLowerCase(); }
function fontSheet() {
  const p = fontPref();
  openSheet(T('Шрифт'), '<p class="sec-t">' + T('Размер текста') + '</p><div class="seg fsize">' + SIZES.map(([z, n]) => '<button data-fz="' + z + '" aria-pressed="' + (z === p.z) + '" style="font-size:' + Math.round(13 * z) + 'px">' + T(n) + '</button>').join('') + '</div>'
    + '<p class="sec-t">' + T('Шрифт') + '</p><div class="menu">' + FONTS.map(([k, n]) => '<button data-ff="' + k + '"' + (k === p.f ? ' aria-current="true"' : '') + '><span class="ic ff-' + k + '">Aa</span><span class="ff-' + k + '">' + T(n) + '<small>2019 Toyota Camry SE · $4,350</small></span>' + (k === p.f ? '<span class="chk">✓</span>' : '') + '</button>').join('') + '</div>', false);
}
function setFont(k, v) { const p = fontPref(); p[k] = v; LS.set('font-v1', p); applyFont(); fontSheet(); if (!['home','picks','lots','results'].includes(S.tab)) render(); }
function langSheet() {
  openSheet(T('Язык'), '<div class="menu">' + LANGS.map(([k, f, n]) => '<button data-lang="' + k + '"' + (k === LANG ? ' aria-current="true"' : '') + '><span class="ic flag">' + f + '</span><span>' + n + '</span>' + (k === LANG ? '<span class="chk">✓</span>' : '') + '</button>').join('') + '</div>', false);
}

/* ---------- установка ---------- */
function isStandalone() { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }
function installSheet() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let h = '';
  if (isStandalone()) h = '<p class="txt">' + T('Приложение уже установлено. Обновления приходят сами, когда вы открываете его с интернетом.') + '</p>';
  else if (S.deferredInstall) h = '<p class="txt">' + (platform() === 'desktop' ? T('Нажмите кнопку, и «Аукционы» откроются в отдельном окне, а иконка появится на рабочем столе и в меню «Пуск» или в Dock.') : T('Нажмите кнопку, и иконка «Аукционы» появится на экране телефона.')) + '</p><div class="btns" style="grid-template-columns:1fr"><button class="btn pri" data-act="do-install">' + T('Установить приложение') + '</button></div>';
  const desk = '<h2>' + T('Компьютер: Chrome или Edge') + '</h2><ol class="steps"><li>' + T('Откройте ссылку в ') + '<b>Chrome</b>' + T(' или ') + '<b>Edge</b>.</li><li>' + T('Нажмите значок установки ⊕ справа в адресной строке.') + '</li><li>' + T('Если значка нет: меню ⋮ → «Трансляция, сохранение и отправка» → «Установить страницу как приложение». В Edge: ⋯ → «Приложения» → «Установить этот сайт как приложение».') + '</li></ol>'
    + '<h2>Mac: Safari</h2><ol class="steps"><li>' + T('Откройте ссылку в ') + '<b>Safari</b>.</li><li>' + T('Меню «Файл» → «Добавить в Dock».') + '</li></ol>';
  if (platform() === 'desktop') h += desk;
  h += '<h2>iPhone</h2><ol class="steps"><li>' + T('Откройте эту ссылку в ') + '<b>Safari</b>.</li><li>' + T('Нажмите «Поделиться» ') + '<span aria-hidden="true">' + T('(квадрат со стрелкой ↑)') + '</span>' + T(' внизу экрана.') + '</li><li>' + T('Выберите «На экран “Домой”» и нажмите «Добавить».') + '</li></ol>'
    + '<h2>Android</h2><ol class="steps"><li>' + T('Откройте ссылку в ') + '<b>Chrome</b>.</li><li>' + T('Нажмите ⋮ в правом верхнем углу.') + '</li><li>' + T('Выберите «Установить приложение» или «Добавить на главный экран».') + '</li></ol>'
    + (platform() === 'desktop' ? '' : desk)
    + '<p class="txt muted" style="margin-top:12px">' + T('После установки приложение открывается без браузера, помнит избранное и заметки и работает на аукционе даже без связи. Новые лоты приходят сами.') + '</p>';
  if (ios && !isStandalone()) h = '<p class="banner" style="display:block">' + T('Вы на iPhone: шаги ниже.') + '</p>' + h;
  openSheet(installTitle(), h, true);
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.deferredInstall = e; if ($('#welcome')) welcome(); });
function platform() {
  const ua = navigator.userAgent, ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios) return /CriOS|FxiOS|EdgiOS|Telegram|WhatsApp|Instagram|FBAN|FBAV|Line\/|GSA\//i.test(ua) || !/Safari/i.test(ua) ? 'ios-other' : 'ios';
  if (/android/i.test(ua)) return 'android';
  return 'desktop';
}
function welcome() {
  const pf = platform();
  let el = $('#welcome'); if (!el) { el = document.createElement('div'); el.id = 'welcome'; el.className = 'welcome'; document.body.appendChild(el); document.body.style.overflow = 'hidden'; }
  let how = '';
  if (pf === 'android' && S.deferredInstall) how = '<button class="w-btn" data-act="w-install">' + T('Установить приложение') + '</button><p class="w-small">' + T('Иконка появится в списке приложений, как у обычного приложения.') + '</p>';
  else if (pf === 'android') how = '<ol class="w-steps"><li>' + T('Нажмите ') + '<b>⋮</b>' + T(' справа вверху в Chrome') + '</li><li>' + T('Выберите ') + '<b>' + T('«Установить приложение»') + '</b></li><li>' + T('Нажмите ') + '<b>' + T('«Установить»') + '</b></li></ol>';
  else if (pf === 'ios') how = '<ol class="w-steps"><li>' + T('Нажмите ') + '<b>' + T('«Поделиться»') + '</b> <span class="w-share">' + SHARE_ICON + '</span>' + T(' внизу экрана') + '</li><li>' + T('Прокрутите и выберите ') + '<b>' + T('«На экран „Домой“»') + '</b></li><li>' + T('Нажмите ') + '<b>' + T('«Добавить»') + '</b></li></ol><div class="w-arrow" aria-hidden="true">↓</div>';
  else if (pf === 'ios-other') how = '<p class="w-warn">' + T('На iPhone приложение ставится только из ') + '<b>Safari</b>' + T('. Скопируйте ссылку и откройте её в Safari.') + '</p><button class="w-btn" data-act="w-copy">' + T('Скопировать ссылку') + '</button>';
  el.innerHTML = '<div class="w-in"><img src="icons/icon-512.png" alt="" width="104" height="104" class="w-icon"><h1>' + T('Аукционы Хьюстона') + '</h1><p class="w-sub">' + T('Лоты автоаукционов с MMR, максимальной ставкой и прибылью') + '</p>'
    + '<ul class="w-feat"><li>' + T('Подборка машин на каждые торги') + '</li><li>' + T('Сканер VIN: наведите камеру, и машина откроется') + '</li><li>' + T('Работает на площадке без интернета') + '</li><li>' + T('Новые лоты приходят сами') + '</li></ul>'
    + '<div class="w-how">' + how + '</div><button class="w-skip" data-act="w-skip">' + T('Открыть без установки') + '</button></div>';
}
const SHARE_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
function closeWelcome(remember) { const el = $('#welcome'); if (el) el.remove(); document.body.style.overflow = ''; if (remember) LS.set('w-skip', Date.now()); }
document.addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.act === 'w-skip') closeWelcome(true);
  else if (t.dataset.act === 'w-copy') copy(location.href.split('#')[0]);
  else if (t.dataset.act === 'w-install' && S.deferredInstall) { S.deferredInstall.prompt(); const r = await S.deferredInstall.userChoice; S.deferredInstall = null; if (r.outcome === 'accepted') closeWelcome(false); else welcome(); }
});
window.addEventListener('appinstalled', () => { S.deferredInstall = null; closeWelcome(false); toast(T('Приложение установлено')); });

/* ---------- общее ---------- */
let toastT;
function toast(msg, btn, fn) {
  const t = $('#toast'); t.innerHTML = '<span>' + E(msg) + '</span>' + (btn ? '<button id="toastBtn">' + E(btn) + '</button>' : '');
  t.hidden = false; clearTimeout(toastT);
  if (btn) $('#toastBtn').onclick = () => { t.hidden = true; fn(); }; else toastT = setTimeout(() => t.hidden = true, 3500);
}
async function share(text, title) {
  if (navigator.share) { try { await navigator.share({ title, text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  copy(text);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast(T('Скопировано')); }
  catch (e) { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); toast(T('Скопировано')); } catch (x) {} t.remove(); }
}
function applyTheme() { const t = LS.get('theme', ''); if (t) document.documentElement.setAttribute('data-theme', t); else document.documentElement.removeAttribute('data-theme'); }
function cycleTheme() { const t = LS.get('theme', ''); LS.set('theme', t === '' ? 'dark' : t === 'dark' ? 'light' : ''); applyTheme(); toast({ dark: T('Тёмная тема'), light: T('Светлая тема'), '': T('Тема как в системе') }[LS.get('theme', '')]); if (!['home','picks','lots','results'].includes(S.tab)) render(); }
function go(tab) { S.tab = tab; LS.set('tab', tab); render(); window.scrollTo(0, 0); topBtn(); saveView(); }
function toggleFav(k, fd) {
  const d = fd && S.cache[fd] ? S.cache[fd] : S.d, x = d.map[k]; if (!x) return;
  const fk = favKey(x), on = !isFav(x);
  if (on) { S.favs[x.vin || fk] = { d: x._d || S.date, k: x.k, t: carTitle(x), ts: Date.now() }; delete S.favDel[x.vin || fk]; }
  else { const now = Date.now(); if (x.vin) { delete S.favs[x.vin]; S.favDel[x.vin] = now; } delete S.favs[fk]; S.favDel[fk] = now; }
  saveFavs();
  toast(on ? T('Добавлено в избранное') : T('Убрано из избранного'));
  document.querySelectorAll('[data-fav="' + CSS.escape(k) + '"]').forEach(b => { if ((b.dataset.fd || '') !== (fd || '')) return; if (b.classList.contains('star')) { b.classList.toggle('on', on); b.textContent = on ? '★' : '☆'; b.setAttribute('aria-pressed', on); } else b.textContent = on ? T('★ В избранном') : T('☆ В избранное'); });
  if ((S.tab === 'fav' || S.tab === 'flist') && !sheetOpen) render();
}

document.addEventListener('click', async e => {
  const t = e.target.closest('button,[data-lot],a'); if (!t) return;
  if (e.target === $('#sheetBg')) return;
  const ds = t.dataset;
  if (ds.fav) { e.stopPropagation(); toggleFav(ds.fav, ds.fd); return; }
  if (ds.au) { e.stopPropagation(); const d = ds.fd && S.cache[ds.fd] ? S.cache[ds.fd] : S.d; if (d.map[ds.au]) playSnd(t, d.map[ds.au]); return; }
  if (ds.gal) { e.stopPropagation(); const d = ds.fd && S.cache[ds.fd] ? S.cache[ds.fd] : S.d; openGal(d.map[ds.gal], +ds.gi || 0); return; }
  if (t.id === 'viewMode') { S.view = S.view === 'table' ? 'cards' : 'table'; LS.set('lots-view', S.view); t.innerHTML = S.view === 'table' ? VM_CARDS : VM_TABLE; t.setAttribute('aria-label', S.view === 'table' ? T('Показать карточками') : T('Показать таблицей')); drawLots(true); return; }
  if (ds.lang) { LS.set('lang', ds.lang); location.reload(); return; }
  if (ds.ff) { setFont('f', ds.ff); return; }
  if (ds.fz) { setFont('z', +ds.fz); return; }
  if (ds.tab) { if (sheetOpen) closeSheet(); go(ds.tab); return; }
  if (ds.date) { if (!S.cache[ds.date] && ['home', 'picks', 'lots', 'results'].includes(S.tab)) $('#view').innerHTML = skel(4); await loadDate(ds.date); S.f.quick = S.f.quick === 'fav' ? 'fav' : S.f.quick; render(); window.scrollTo(0, 0); return; }
  if (ds.go) { if (ds.pick) S.picks = ds.pick; if (ds.fau != null) { S.f.au = ds.fau; } if (ds.quick != null) S.f.quick = ds.quick; go(ds.go); return; }
  if (ds.pick) { S.picks = ds.pick; render(); return; }
  if (ds.pauc != null) { S.pickAuc = ds.pauc; render(); return; }
  if (ds.quick != null) { S.f.quick = ds.quick; document.querySelectorAll('[data-quick]').forEach(b => b.setAttribute('aria-pressed', b.dataset.quick === ds.quick)); drawLots(); return; }
  if (ds.rst != null) { S.rf.st = ds.rst; document.querySelectorAll('[data-rst]').forEach(b => b.setAttribute('aria-pressed', b.dataset.rst === ds.rst)); drawResults(); return; }
  if (ds.nv) { const known = S.index.dates.some(d => d.id === ds.nd); if (!known) { toast(T('Этой даты уже нет в приложении')); return; } const d = await getDate(ds.nd), x = d.lots.find(l => l.vin === ds.nv); if (!x) return; closeSheet(); if (ds.nd !== S.date) { await loadDate(ds.nd); render(); } setTimeout(() => detail(x.k), 50); return; }
  if (ds.lot) { if (ds.fd && ds.fd !== S.date) { await loadDate(ds.fd); datesBar(); } detail(ds.lot); return; }
  if (t.id === 'btnFilters') { filterSheet(); return; }
  if (t.id === 'btnTheme') { cycleTheme(); return; }
  switch (ds.act) {
    case 'close': closeSheet(); break;
    case 'gal-close': closeGal(); break;
    case 'gal-prev': galGo(galCur() - 1); break;
    case 'gal-next': galGo(galCur() + 1); break;
    case 'gal-go': galGo(+ds.gi); break;
    case 'cmp': { const x = S.d.map[ds.k]; if (x) cmpToggle(x); break; }
    case 'cmp-open': cmpSheet(); break;
    case 'clients': clientsSheet(); break;
    case 'snd': sendSheet(ds.k); break;
    case 'snd-go': sendGo(ds.k, t); break;
    case 'rq-ok': case 'rq-no': case 'cl-edit': case 'cl-save': case 'cl-del': case 'cl-unsend': case 'fee-add': case 'fee-save': clientAct(ds.act, ds, t); break;
    case 'cmp-clear': S.cmp = []; LS.set('cmp-v1', S.cmp); cmpBar(); if (sheetOpen && $('#sheetTitle') && $('#sheetTitle').textContent === T('Сравнение')) closeSheet(); toast(T('Сравнение очищено')); break;
    case 'cmp-rm': S.cmp = S.cmp.filter(c => !(c.d === ds.d && c.k === ds.k)); LS.set('cmp-v1', S.cmp); cmpBar(); if (S.cmp.length) cmpSheet(); else closeSheet(); break;
    case 'lot-prev': case 'lot-next': { const i = LOTS_CUR.findIndex(l => l.k === S.openLot), j = i + (ds.act === 'lot-next' ? 1 : -1); if (i < 0 || !LOTS_CUR[j]) break; const ta = $('#sheet textarea.note'); if (ta) saveNote(ta); detail(LOTS_CUR[j].k); break; }
    case 'obd-view': obdView(ds.id); break;
    case 'obd-close': { const v = document.querySelector('.obd-view'); if (v) v.remove(); break; }
    case 'obd-del-img': { const v = document.querySelector('.obd-view'); if (v) v.remove(); const cur = obdCur(); if (!cur) break; const [x, o] = cur; o.shots = o.shots.filter(s => s.id !== ds.id); delete OBD_IMG[x.vin + '/' + ds.id]; if (window.Sync && Sync.delObdImg) Sync.delObdImg(x.vin, ds.id); obdSave(x, o); toast(T('Скриншот удалён')); break; }
    case 'obd-rm': { const cur = obdCur(); if (!cur) break; const [x, o] = cur; o.codes.splice(+ds.i, 1); obdSave(x, o); break; }
    case 'obd-code': { const i = $('#obdIn'), cur = obdCur(); if (!i || !cur) break; const [x, o] = cur; const cs = String(i.value).toUpperCase().split(/[\s,;]+/).map(OBD.norm).filter(c => /^[PCBU][0-3][0-9A-F]{3}$/.test(c)); if (!cs.length) { toast(T('Формат кода: буква P, C, B или U и 4 знака, например P0420')); break; } cs.forEach(c => { if (!o.codes.some(z => z.c === c)) o.codes.push({ c, d: '', st: '' }); }); i.value = ''; obdSave(x, o); break; }
    case 'note-done': { const ta = $('#note'); if (ta) { saveNote(ta); ta.blur(); } toast(T('Заметка сохранена')); break; }
    case 'more': S.shown += 24; drawLots('append'); break;
    case 'rmore': S.rshown += 80; drawResults(true); break;
    case 'fapply': {
      const v = id => { const el = $('#' + id); return el ? el.value : ''; };
      const chk = id => [...document.querySelectorAll('#' + id + ' input:checked')].map(i => i.value);
      const mks = chk('f_mk');
      Object.assign(S.f, { mk: mks, md: chk('f_md').filter(k => mks.includes(k.split('|')[0])), au: v('f_au'), cl: v('f_cl'), st: v('f_st'), y: v('f_y'), o: v('f_o'), p: v('f_p') });
      closeSheet(); if (S.tab !== 'lots') go('lots'); else render(); break;
    }
    case 'freset': Object.assign(S.f, { mk: [], md: [], au: '', cl: '', st: '', y: '', o: '', p: '' }); closeSheet(); render(); break;
    case 'notes': notesSheet(); break;
    case 'activity': activitySheet(S.actDays || 7); break;
    case 'stats': statsSheet(); break;
    case 'mmrc': mmrcSheet(ds.k && S.d && S.d.map[ds.k]); break;
    case 'mc-vin': mmrcVin(); break;
    case 'mc-scan': SCAN_CB = v => { const i = $('#mc_vin'); if (i) i.value = v; MCS.vin = v; mmrcVin(); }; openScan(); break;
    case 'push': pushOn(); break;
    case 'in-set': case 'in-note': case 'in-view': inspAct(ds.act, ds); break;
    case 'my-sel': S.mySel = ds.id || ''; render(); break;
    case 'my-past': S.myAll = !S.myAll; render(); break;
    case 'srch-list': if (sheetOpen) closeSheet(); S.tab = 'srch'; render(); window.scrollTo(0, 0); break;
    case 'srch-new': case 'srch-edit': case 'srch-open': case 'srch-back': case 'srch-past': case 'srch-alld': case 'srch-push': case 'srch-del': case 'srch-addcar': case 'srch-rmcar': case 'srch-save': srchAct(ds.act, ds.id, t); break;
    case 'changelog': if (isMax()) changelogSheet(); break;
    case 'sst-mk': case 'sst-auc': { const f = ds.act === 'sst-mk' ? 'mk' : 'auc'; SST[f] = ds.v; const sel = $('#sst_' + f); if (sel) sel.value = ds.v; statsDraw(); $('#sheet').scrollTop = 0; break; }
    case 'fl-x': { const f = S.favs[ds.fid]; if (!f) break; if (f.x) delete f.x; else f.x = 1; f.ts2 = Date.now(); saveFavs(); const r = t.closest('.fl-r'); if (r) { r.classList.toggle('gone', !!f.x); t.textContent = f.x ? '↺' : '✕'; t.setAttribute('aria-pressed', !!f.x); t.title = f.x ? T('Вернуть') : T('Ушла, не купили: зачеркнуть'); const L = r.parentNode; if (L) { if (f.x) L.appendChild(r); else { const g = L.querySelector('.fl-r.gone'); L.insertBefore(r, g || null); } } } break; }
    case 'fav-clear': {
      const keep = S.favs, now = Date.now(), n = Object.keys(keep).length; if (!n) break;
      S.favs = {}; Object.keys(keep).forEach(k => { S.favDel[k] = now; }); saveFavs(); keepScroll(render);
      toast(T('Избранное очищено: ') + n, T('Вернуть'), () => { const t2 = Date.now(); Object.entries(keep).forEach(([k, f]) => { S.favs[k] = Object.assign({}, f, { ts2: t2 }); delete S.favDel[k]; }); saveFavs(); keepScroll(render); });
      setTimeout(() => { const tt = $('#toast'); if (tt && tt.querySelector('#toastBtn') && /\d/.test(tt.textContent)) tt.hidden = true; }, 8000);
      break;
    }
    case 'act-days': activitySheet(+t.dataset.n); break;
    case 'auth': { const Y = window.Sync && Sync.st; if (!Y) break; if (Y.user) await Sync.signOut(); else await Sync.signIn(); render(); break; }
    case 'how': howSheet(); break;
    case 'install': installSheet(); break;
    case 'do-install': if (S.deferredInstall) { S.deferredInstall.prompt(); const r = await S.deferredInstall.userChoice; if (r.outcome === 'accepted') closeSheet(); S.deferredInstall = null; } break;
    case 'hide-install': LS.set('hide-install', true); render(); break;
    case 'share-app': share(T('Аукционы Хьюстона: лоты, MMR, прибыль и тайтл. Откройте и установите на телефон: ') + location.href.split('#')[0], T('Аукционы Хьюстона')); break;
    case 'share-lot': { const x = S.d.map[ds.k]; share(dLabel(S.d) + ', ' + (AUC[x.auc] || x.auc) + T(', лот ') + x.run + ': ' + carName(x) + (x.o ? ', ' + N(x.o) + ' mi' : '') + '. MMR ' + M(x.w) + T(', макс. ставка ') + M(x.max) + T(', прибыль ') + M(x.prof) + (x.ttl ? '. ' + x.ttl : '') + '. VIN ' + (x.vin || '') + (lotUrl(x) ? '\n' + lotUrl(x) : ''), carName(x)); break; }
    case 'share-notes': share(T('Мои заметки с осмотра:\n') + notesText(), T('Заметки')); break;
    case 'copy-notes': copy(notesText()); break;
    case 'copy': copy(ds.v); break;
    case 'refresh': await refresh(true); break;
    case 'theme': cycleTheme(); break;
    case 'lang': langSheet(); break;
    case 'font': fontSheet(); break;
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'obdIn') { e.preventDefault(); const b = document.querySelector('[data-act="obd-code"]'); if (b) b.click(); return; } if (e.key === 'Escape' && document.querySelector('.obd-view')) { document.querySelector('.obd-view').remove(); return; } if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.lot[data-lot]')) { e.preventDefault(); e.target.click(); } if (e.key === 'Escape' && sheetOpen) closeSheet(); if (e.key === '/' && !sheetOpen && !e.target.matches('input,textarea,select') && $('#q')) { e.preventDefault(); $('#q').focus(); } });
$('#sheetBg').addEventListener('click', () => closeSheet());
let qT;
document.addEventListener('input', e => {
  const id = e.target.id;
  if (id === 'q') { clearTimeout(qT); qT = setTimeout(() => { S.f.q = e.target.value; drawLots(); }, 150); }
  else if (id === 'rq') { clearTimeout(qT); qT = setTimeout(() => { S.rf.q = e.target.value; drawResults(); }, 150); }
  else if (id === 'fee_auc' || id === 'fee_dealer') { clearTimeout(qT); qT = setTimeout(setFees, 250); }
  else if (id === 'bid') { const x = S.d.map[$('#note').dataset.k]; calc(x); }
  else if (id === 'extra') { const x = S.d.map[$('#note').dataset.k]; calc(x); const m = LS.get('extra-v1', {}), key = x.vin || x.k; if (+e.target.value) m[key] = +e.target.value; else delete m[key]; LS.set('extra-v1', m); }
  else if (e.target.matches('.fl-in')) { e.target.style.height = 'auto'; e.target.style.height = e.target.scrollHeight + 'px'; clearTimeout(e.target._t); e.target._t = setTimeout(() => saveListInput(e.target), 700); }
  else if (id === 'note') { const st = $('#nstat'); if (st) st.textContent = T('Сохранится, когда закончите'); clearTimeout(qT); qT = setTimeout(() => saveNote(e.target), 800); }
});
// iPhone: после клавиатуры экран остаётся сдвинутым, и кнопка «Назад» уходит за верх. Возвращаем на место.
document.addEventListener('focusout', e => {
  if (!sheetOpen || !e.target.matches('#sheet textarea, #sheet input')) return;
  setTimeout(() => { if (document.activeElement && document.activeElement.matches('#sheet textarea, #sheet input')) return; window.scrollTo(0, S.sheetY || 0); const h = $('#sheet .sheet-h'); if (h && h.getBoundingClientRect().top < 0) $('#sheet').scrollTop = 0; }, 60);
});
document.addEventListener('change', e => {
  if (e.target.id === 'obdFile') { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) obdAdd(fs); return; }
  if (e.target.id === 'sort') { S.f.sort = e.target.value; drawLots(); }
  else if (e.target.id === 'rsort') { S.rf.sort = e.target.value; drawResults(); }
  else if (e.target.id === 'mysort') { S.mySort = e.target.value; LS.set('my-sort', S.mySort); keepScroll(render); }
  else if (e.target.id === 'favsort') { S.favSort = e.target.value; LS.set('fav-sort', S.favSort); keepScroll(render); }
  else if (e.target.id === 'flsort') { S.flSort = e.target.value; LS.set('flist-sort', S.flSort); keepScroll(render); }
  else if (/^sst_/.test(e.target.id)) { SST[e.target.id.slice(4)] = e.target.value; statsDraw(); }
  else if (e.target.id === 'note') saveNote(e.target);
  else if (e.target.matches('.fl-in')) saveListInput(e.target);
  else if (e.target.closest('#f_mk')) { const g = document.querySelector('#f_md .md-g[data-mk="' + CSS.escape(e.target.value) + '"]'); if (g) g.hidden = !e.target.checked; }
});

// список избранного: свой порядок перетаскиванием за ≡ (мышь и палец). Строка едет за пальцем, соседние плавно расступаются.
// Порядок пишется в избранное и синхронизируется.
(function () {
  const EASE = 'transform .22s cubic-bezier(.2,.8,.2,1)';
  let row = null, list = null, pid = null, rows = [], tops = [], from = 0, to = 0, h = 0, y0 = 0, s0 = 0, lastY = 0, scrollT = null, done = false;
  function layout() {
    const dy = lastY - y0 + (window.scrollY - s0);
    const c = tops[from] + h / 2 + dy;
    let t = from;
    for (let i = 0; i < rows.length; i++) if (i !== from) { const m = tops[i] + rows[i].offsetHeight / 2; if (i < from && c < m) { t = i; break; } if (i > from && c > m) t = i; }
    if (t !== to) { to = t; if (navigator.vibrate) navigator.vibrate(4); }
    rows.forEach((r, i) => { if (i === from) return; r.style.transform = from < i && i <= to ? 'translateY(' + -h + 'px)' : to <= i && i < from ? 'translateY(' + h + 'px)' : ''; });
    row.style.transform = 'translateY(' + dy + 'px) scale(1.045)';
  }
  function edgeScroll() {
    clearInterval(scrollT);
    scrollT = setInterval(() => {
      if (!row || done) return clearInterval(scrollT);
      const v = lastY < 80 ? -Math.min(14, (80 - lastY) / 4 + 2) : lastY > innerHeight - 100 ? Math.min(14, (lastY - innerHeight + 100) / 4 + 2) : 0;
      if (v) { window.scrollBy(0, v); layout(); }
    }, 16);
  }
  function end() {
    if (!row || done) return;
    done = true; clearInterval(scrollT);
    // доезжаем до своего места, потом переставляем в DOM без рывка
    const off = to > from ? tops[to] + rows[to].offsetHeight - (tops[from] + h) : tops[to] - tops[from];
    row.style.transition = EASE + ',box-shadow .22s ease';
    row.style.transform = 'translateY(' + (off - (window.scrollY - s0)) + 'px)';
    row.classList.add('drop');
    document.body.classList.remove('fl-dragging');
    setTimeout(() => {
      const ref = to > from ? rows[to].nextSibling : rows[to];
      if (to !== from) list.insertBefore(row, ref);
      rows.forEach(r => { r.style.transition = 'none'; r.style.transform = ''; });
      row.classList.remove('drag', 'drop'); list.classList.remove('dragging');
      void list.offsetHeight;
      rows.forEach(r => { r.style.transition = ''; });
      if (to !== from) {
        const now = Date.now();
        [...list.querySelectorAll('.fl-r')].forEach((r, i) => { const f = S.favs[r.dataset.fid]; if (f && f.o !== i) { f.o = i; f.ts2 = now; } });
        if (S.flSort !== 'manual') { S.flSort = 'manual'; LS.set('flist-sort', 'manual'); const sel = $('#flsort'); if (sel) sel.value = 'manual'; }
        saveFavs();
      }
      row = list = pid = null; rows = []; S.dragging = false;
    }, 230);
  }
  document.addEventListener('pointerdown', e => {
    const g = e.target.closest && e.target.closest('.fl-grip'); if (!g || row) return;
    e.preventDefault();
    row = g.closest('.fl-r'); list = row.parentNode; pid = e.pointerId; S.dragging = true; done = false;
    rows = [...list.querySelectorAll('.fl-r')]; from = to = rows.indexOf(row);
    s0 = window.scrollY; tops = rows.map(r => r.getBoundingClientRect().top + s0);
    h = from < rows.length - 1 ? tops[from + 1] - tops[from] : row.offsetHeight;
    y0 = lastY = e.clientY;
    try { g.setPointerCapture(pid); } catch (er) {}
    rows.forEach(r => { r.style.transition = r === row ? 'transform .18s cubic-bezier(.2,.8,.2,1),box-shadow .18s ease' : EASE + ',filter .18s ease,opacity .18s ease'; });
    row.classList.add('drag'); list.classList.add('dragging'); document.body.classList.add('fl-dragging');
    row.style.transform = 'scale(1.045)';
    setTimeout(() => { if (row && !done) row.style.transition = 'box-shadow .18s ease'; }, 180);
    if (navigator.vibrate) navigator.vibrate(15);
    edgeScroll();
  });
  document.addEventListener('pointermove', e => { if (row && !done && e.pointerId === pid) { e.preventDefault(); lastY = e.clientY; layout(); } }, { passive: false });
  document.addEventListener('pointerup', e => { if (row && e.pointerId === pid) end(); });
  document.addEventListener('pointercancel', e => { if (row && e.pointerId === pid) end(); });
  // iOS: не даём странице прокручиваться, пока тянем строку
  document.addEventListener('touchmove', e => { if (row) e.preventDefault(); }, { passive: false });
})();

// заметки пришли из базы: обновляем то, что на экране, не трогая поле, в котором сейчас пишут
window.addEventListener('notes-updated', () => {
  const a = document.activeElement, typing = a && a.matches && a.matches('textarea,input');
  const ta = $('#note');
  if (sheetOpen && ta) { const x = S.d.map[ta.dataset.k], n = x && noteOf(x), st = $('#nstat'); if (a !== ta) { ta.value = n ? n.text : ''; ta.classList.toggle('has', !!n); } if (st && (a !== ta || (n && n.by))) st.textContent = noteStatus(n); }
  if (typing || sheetOpen) return;
  if (S.tab === 'flist' || S.tab === 'fav' || S.tab === 'home') keepScroll(render); else if (S.tab === 'lots') drawLots(true);
});
window.addEventListener('favs-updated', () => { const a = document.activeElement; if (S.dragging || sheetOpen || (a && a.matches && a.matches('textarea,input'))) return; if (S.tab === 'fav' || S.tab === 'flist' || S.tab === 'home') keepScroll(render); else if (S.tab === 'lots') drawLots(true); });
window.addEventListener('obd-updated', () => { if (sheetOpen) { obdRedraw(); return; } const a = document.activeElement; if (S.dragging || (a && a.matches && a.matches('textarea,input'))) return; if (S.tab === 'fav' || S.tab === 'flist') keepScroll(render); else if (S.tab === 'lots') drawLots(true); });
window.addEventListener('sync-state', () => { if (S.f.quick === 'seven' && window.Sync && Sync.st.ready && !isMax()) { S.f.quick = ''; if (S.tab === 'lots' && !sheetOpen) render(); } if ((S.tab === 'more' || S.tab === 'lots') && !sheetOpen && S._maxSeen !== isMax()) { S._maxSeen = isMax(); render(); } else if (S.tab === 'more' && !sheetOpen) render(); });

/* ---------- запоминаем экран: вкладка, фильтры, прокрутка, открытый лот ---------- */
function saveView() {
  if (!S.d) return;
  const x = sheetOpen && S.openLot ? S.openLot : null;
  LS.set('view-v1', { tab: S.tab, date: S.date, f: S.f, picks: S.picks, shown: S.shown, y: Math.round(window.scrollY), lot: x, ts: Date.now() });
}
let saveT;
window.addEventListener('scroll', () => { clearTimeout(saveT); saveT = setTimeout(saveView, 250); topBtn(); }, { passive: true });
window.addEventListener('pagehide', saveView);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveView(); });
function keepScroll(fn) { const y = window.scrollY; S.keepShown = true; try { fn(); } finally { S.keepShown = false; } window.scrollTo(0, y); }
/* кнопка «наверх» */
function topBtn() {
  let b = $('#toTop');
  if (!b) { b = document.createElement('button'); b.id = 'toTop'; b.className = 'to-top'; b.setAttribute('aria-label', T('Наверх')); b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>'; b.hidden = true; b.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' })); document.body.appendChild(b); }
  b.hidden = window.scrollY < 600;
}

async function refresh(manual) {
  try {
    const old = S.index && S.index.version;
    await loadIndex(true);
    if (S.index.version !== old) {
      const keep = S.index.dates.some(d => d.id === S.date) ? S.date : S.index.dates[0].id;
      await loadDate(keep); if (!sheetOpen) keepScroll(render);
    } else if (manual) toast(T('У вас последняя версия'));
    if (navigator.serviceWorker && navigator.serviceWorker.controller) { const r = await navigator.serviceWorker.getRegistration(); if (r) r.update(); }
  } catch (e) { if (manual) toast(T('Нет связи, показываю сохранённые данные')); }
}

async function start() {
  applyTheme();
  const bt = document.querySelector('.brand span'); if (bt) bt.textContent = { ru: 'Аукционы', en: 'Auctions', uk: 'Аукціони', es: 'Subastas', kk: 'Аукциондар' }[LANG];
  try {
    await loadIndex(false);
    const h = (location.hash || '').replace('#d-', '');
    const want = S.index.dates.some(d => d.id === h) ? h : LS.get('cur-date', null);
    const first = S.index.dates.some(d => d.id === want) && want !== null ? want : S.index.dates[0].id;
    // новая дата аукциона в данных: открываем её
    const newest = S.index.dates[0].id, seenNewest = LS.get('seen-newest', null);
    const jump = seenNewest && seenNewest !== newest;
    await loadDate(jump ? newest : first);
    LS.set('seen-newest', newest);
    const tb = LS.get('tab', 'home'); S.tab = ['home', 'fav', 'flist', 'picks', 'lots', 'results', 'more'].includes(tb) ? tb : 'home';
    // возвращаемся туда, где были: фильтры, прокрутка, открытый лот
    const sv = LS.get('view-v1', null);
    const same = sv && !jump && sv.date === S.date;
    if (same) {
      if (sv.f) S.f = { ...S.f, ...sv.f, mk: Array.isArray(sv.f.mk) ? sv.f.mk : [], md: Array.isArray(sv.f.md) ? sv.f.md : [] }; if (!QUICK.some(q => q[0] === S.f.quick)) S.f.quick = '';
      if (sv.picks) S.picks = sv.picks;
      if (sv.shown) S.shown = Math.min(+sv.shown || 24, 2000);
      S.keepShown = true;
    }
    srchFromUrl();
    render(); S.keepShown = false;
    if (same) { requestAnimationFrame(() => { window.scrollTo(0, sv.y || 0); topBtn(); }); if (sv.lot && S.d.map[sv.lot]) { S.replaceNext = false; detail(sv.lot); } }
    warmScanner();
    const sk = LS.get('w-skip', 0);
    if (!isStandalone() && platform() !== 'desktop' && Date.now() - sk > 3 * 864e5) welcome();
  } catch (e) {
    $('#view').innerHTML = '<p class="empty">' + T('Не удалось загрузить данные. Проверьте интернет и откройте приложение ещё раз.') + '</p>';
  }
  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.register('sw.js');
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw && nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) nw.postMessage('skip');
        });
      });
      let reloaded = false; const hadCtrl = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadCtrl && !reloaded) { reloaded = true; location.reload(); } });
    } catch (e) {}
  }
  refresh(false);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(false); });
}
applyFont();
start();

/* ---------- сканер VIN ---------- */
const VIN_RE = /[A-HJ-NPR-Z0-9]{17}/;
let VINS = null, scanStop = null, SCAN_CB = null;   // SCAN_CB: скан для калькулятора, VIN отдаётся ему, а не открывает лот
async function vinIndex() {
  if (!VINS) VINS = await getJSON('data/vins.json?v=' + S.index.version);
  return VINS;
}
function cleanVin(t) {
  let s = String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0').replace(/[IQ]/g, m => m);
  const m = s.match(VIN_RE); if (m) return m[0];
  if (s.length === 18 && /^I/.test(s)) return s.slice(1); // Code 39 на импортных машинах начинается с I
  return s;
}
async function findVin(raw) {
  const v = cleanVin(raw); if (v.length < 5) return { v, hits: [] };
  const idx = await vinIndex();
  let hits = idx[v] ? idx[v].map(h => ({ vin: v, d: h[0], k: h[1] })) : [];
  if (!hits.length) for (const [vin, arr] of Object.entries(idx)) if (vin.endsWith(v) || (v.length >= 10 && vin.startsWith(v))) arr.forEach(h => hits.push({ vin, d: h[0], k: h[1] }));
  const order = S.index.dates.map(d => d.id);
  hits.sort((a, b) => (a.d === S.date ? -1 : 0) - (b.d === S.date ? -1 : 0) || order.indexOf(a.d) - order.indexOf(b.d));
  return { v, hits };
}
async function openHit(h) {
  closeScan(true); S.replaceNext = true;
  if (S.date !== h.d) { await loadDate(h.d); render(); }
  detail(h.k);
}
async function handleVin(raw, fromCamera) {
  const res = $('#scanRes'); if (!res) return;
  const { v, hits } = await findVin(raw);
  const uniq = [...new Set(hits.map(h => h.vin))];
  if (hits.length && (uniq.length === 1)) {
    if (navigator.vibrate) navigator.vibrate(60);
    const others = hits.slice(1);
    if (!others.length) return openHit(hits[0]);
    res.hidden = false;
    res.innerHTML = '<b>' + E(uniq[0]) + '</b><br>' + T('Эта машина есть на нескольких торгах:') + hits.map((h, i) => '<button class="btn" style="width:100%" data-hit="' + i + '">' + E(fmtDate(h.d)) + T(' · лот ') + E(h.k.split('|')[1]) + ' · ' + E(AUC[h.k.split('|')[0]] || '') + '</button>').join('');
    res.onclick = e => { const b = e.target.closest('[data-hit]'); if (b) openHit(hits[+b.dataset.hit]); };
    return;
  }
  if (uniq.length > 1) {
    res.hidden = false;
    res.innerHTML = T('Подходят ') + uniq.length + T(' машин, выберите:') + hits.slice(0, 8).map((h, i) => '<button class="btn" style="width:100%" data-hit="' + i + '">…' + E(h.vin.slice(-8)) + ' · ' + E(fmtDate(h.d)) + T(' · лот ') + E(h.k.split('|')[1]) + '</button>').join('');
    res.onclick = e => { const b = e.target.closest('[data-hit]'); if (b) openHit(hits[+b.dataset.hit]); };
    return;
  }
  if (fromCamera && v.length !== 17) return;
  res.hidden = false;
  res.innerHTML = '<b class="vin">' + E(v) + '</b><br>' + (v.length === 17 ? T('Этой машины нет в каталогах приложения.') : T('Ничего не нашлось. Введите VIN целиком или последние 6–8 символов.')) + (v.length === 17 ? '<br><button class="btn" data-act="copy" data-v="' + E(v) + '">' + T('Скопировать VIN') + '</button>' : '');
}
/* ---------- распознавание: штрихкод и сверка в фоновом потоке, текст в Tesseract (тоже фоновый поток) ---------- */
let SW_ = null, swReady = null, swCb = null, OCR = null;
function scanWorker() {
  if (!swReady) swReady = new Promise(ok => {
    SW_ = new Worker('scan-worker.js');
    SW_.onmessage = e => { if (e.data.type === 'ready') ok(SW_); else if (swCb) swCb(e.data); };
    vinIndex().then(idx => SW_.postMessage({ type: 'idx', idx })).catch(() => {});
  });
  return swReady;
}
function ocrWorker() {
  if (!OCR) OCR = (async () => {
    if (!window.Tesseract) await new Promise((ok, bad) => { const s = document.createElement('script'); s.src = 'vendor/tess/tesseract.min.js'; s.onload = ok; s.onerror = bad; document.head.appendChild(s); });
    const base = new URL('vendor/tess/', location.href).href;
    const w = await Tesseract.createWorker('eng', 1, { workerPath: base + 'worker.min.js', corePath: base, langPath: base, gzip: true, workerBlobURL: false });
    await w.setParameters({ tessedit_char_whitelist: 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789', tessedit_pageseg_mode: '7' });
    return w;
  })().catch(e => { OCR = null; throw e; });
  return OCR;
}
// прогрев: сканер готов мгновенно, когда его открывают
function warmScanner() {
  const go = () => { scanWorker(); if (LS.get('scan-used', false)) ocrWorker().catch(() => {}); };
  if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 4000 }); else setTimeout(go, 2500);
}

// камера между открытиями сканера не выключается сразу: браузер не спрашивает разрешение снова.
// Поток «паркуется» (кадры не идут) и закрывается через 3 минуты или когда приложение свернули.
let camKeep = null, camTimer = 0;
function camRelease() { clearTimeout(camTimer); if (camKeep) camKeep.getTracks().forEach(t => t.stop()); camKeep = null; }
function camPark(st) { if (camKeep && camKeep !== st) camRelease(); camKeep = st; st.getTracks().forEach(t => { try { if (t.getSettings && t.getSettings().torch) t.applyConstraints({ advanced: [{ torch: false }] }); } catch (e) {} t.enabled = false; }); clearTimeout(camTimer); camTimer = setTimeout(camRelease, 180000); }
function camTake() {
  const st = camKeep; clearTimeout(camTimer); camKeep = null;
  if (!st || !st.getVideoTracks().some(t => t.readyState === 'live')) { if (st) st.getTracks().forEach(t => t.stop()); return null; }
  st.getTracks().forEach(t => { t.enabled = true; }); return st;
}
document.addEventListener('visibilitychange', () => { if (document.hidden && !$('#scan')) camRelease(); });
async function openScan() {
  LS.set('scan-used', true);
  const el = document.createElement('div'); el.className = 'scan'; el.id = 'scan';
  el.innerHTML = '<div class="bar"><button data-act="scan-close">' + T('Закрыть') + '</button><button data-act="torch" id="torch" hidden>' + T('Фонарик') + '</button></div><video playsinline muted autoplay></video><div class="frame"></div><canvas id="scanLine" class="scan-line" hidden></canvas>'
    + '<p class="hint" id="scanHint">' + T('Наведите полосу на строку VIN, штрихкод или квадратный код рядом с VIN.') + '</p><div class="res" id="scanRes" hidden></div>'
    + '<form id="scanForm"><input id="vinIn" placeholder="' + T('VIN или последние 6 символов') + '" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="search" aria-label="VIN"><button>' + T('Найти') + '</button></form>';
  document.body.appendChild(el); document.body.style.overflow = 'hidden';
  try { history.pushState({ scan: 1 }, ''); } catch (e) {}
  el.querySelector('#scanForm').onsubmit = e => { e.preventDefault(); if (SCAN_CB) { const v = cleanVin($('#vinIn').value); if (v.length !== 17) { toast(T('VIN: 17 знаков, без I, O и Q')); return; } const cb = SCAN_CB; closeScan(); cb(v); return; } handleVin($('#vinIn').value, false); };
  const video = el.querySelector('video'), hint = $('#scanHint');
  let stream, alive = true, raf = 0;
  scanStop = () => { alive = false; cancelAnimationFrame(raf); swCb = null; if (stream) camPark(stream); };
  const wP = scanWorker(), oP = ocrWorker().catch(() => null);   // грузятся параллельно с камерой
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { hint.textContent = T('Камера недоступна в этом браузере. Введите VIN вручную.'); return; }
  try { stream = camTake() || await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false }); }
  catch (e) { hint.textContent = T('Нет доступа к камере. Разрешите камеру в настройках браузера или введите VIN вручную.'); return; }
  if (!alive) { camPark(stream); return; }
  video.srcObject = stream; try { await video.play(); } catch (e) {}
  const track = stream.getVideoTracks()[0];
  try { const cap = track.getCapabilities && track.getCapabilities(); if (cap && cap.torch) { const tb = $('#torch'); tb.hidden = false; let on = false; tb.onclick = () => { on = !on; track.applyConstraints({ advanced: [{ torch: on }] }); }; } if (cap && cap.focusMode && cap.focusMode.includes('continuous')) track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch (e) {}

  const W = await wP; if (!alive) return;
  const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  const lc = document.createElement('canvas'), lx = lc.getContext('2d', { willReadFrequently: true });
  const pv = el.querySelector('#scanLine'), px = pv.getContext('2d'), frameEl = el.querySelector('.frame');
  let zBusy = false, oBusy = false, n = 0, done = false, seen = {}, last = '', ocr = null;
  oP.then(w => { ocr = w; });
  // где рамка на экране в координатах кадра камеры (видео растянуто object-fit: cover)
  const slot = (vw, vh, grow) => {
    const vr = video.getBoundingClientRect(), fr = frameEl.getBoundingClientRect(), k = Math.max(vr.width / vw, vr.height / vh);
    const ox = (vr.width - vw * k) / 2, oy = (vr.height - vh * k) / 2;
    let x = (fr.left - vr.left - ox) / k, y = (fr.top - vr.top - oy) / k, w = fr.width / k, h = fr.height / k;
    const g = h * (grow - 1) / 2; y -= g; h += 2 * g;
    x = Math.max(0, x); y = Math.max(0, y); w = Math.min(vw - x, w); h = Math.min(vh - y, h);
    return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
  };
  const accept = async (vin, how) => {
    if (done || !alive) return; $('#vinIn').value = vin;
    if (SCAN_CB) { const cb = SCAN_CB; done = true; closeScan(); cb(vin); return; }
    if (how === 'unknown') { if (vin === last) return; last = vin; const res = $('#scanRes'); res.hidden = false; res.innerHTML = T('Прочитал VIN ') + '<b class="vin">' + E(vin) + '</b>' + T('. Сверьте с надписью: если есть ошибка, исправьте в поле внизу. Этой машины нет в каталогах приложения.') + '<br><button class="btn" data-act="copy" data-v="' + E(vin) + '">' + T('Скопировать VIN') + '</button>'; if (navigator.vibrate) navigator.vibrate(60); return; }
    done = true; await handleVin(vin, false); done = !!$('#scan') ? false : true;
  };
  const readLines = async lines => {
    const texts = [];
    for (const l of lines) {
      if (!alive) return;
      const im = new ImageData(new Uint8ClampedArray(l.buf), l.w, l.h);
      lc.width = l.w; lc.height = l.h; lx.putImageData(im, 0, 0);
      if (!texts.length) { pv.width = l.w; pv.height = l.h; px.putImageData(im, 0, 0); pv.hidden = false; }
      try { const r = await ocr.recognize(lc); texts.push(r.data.text.trim()); } catch (e) {}
    }
    if (alive) W.postMessage({ type: 'text', text: texts.join('\n') }); else oBusy = false;
  };
  swCb = m => {
    if (m.type === 'code') { zBusy = false; if (m.vin) accept(m.vin, m.known ? 'known' : 'unknown'); }
    else if (m.type === 'lines') { if (!m.lines.length) { oBusy = false; hint.textContent = T('Наведите полосу на строку VIN.'); } else readLines(m.lines); }
    else if (m.type === 'ocr') {
      oBusy = false; const r = m.res; if (!r || !alive) return;
      if (r.raw) { hint.textContent = T('Читаю надпись: ') + r.raw + '…'; return; }
      seen[r.vin] = (seen[r.vin] || 0) + 1;
      if (r.unknown ? seen[r.vin] >= 2 : (r.exact || r.d <= 2 || seen[r.vin] >= 2)) accept(r.vin, r.unknown ? 'unknown' : 'known');
      else hint.textContent = T('Читаю надпись: ') + (r.read || r.vin) + '…';
    }
  };
  const loop = () => {
    if (!alive) return;
    const vw = video.videoWidth, vh = video.videoHeight;
    if (vw) {
      if (ocr && !oBusy) {   // надпись: полоса рамки → фоновый поток ищет строку букв
        const b = slot(vw, vh, 1.3), k = Math.min(2, 1000 / b.w);
        if (b.w > 20 && b.h > 10) {
          oBusy = true; cx.canvas.width = Math.round(b.w * k); cx.canvas.height = Math.round(b.h * k);
          cx.drawImage(video, b.x, b.y, b.w, b.h, 0, 0, cx.canvas.width, cx.canvas.height);
          const img = cx.getImageData(0, 0, cx.canvas.width, cx.canvas.height);
          W.postMessage({ type: 'line', w: img.width, h: img.height, buf: img.data.buffer }, [img.data.buffer]);
        }
      }
      if (!zBusy) {   // штрихкод: та же полоса пошире, в полном разрешении; каждый третий кадр — вертикальный
        const rot = n++ % 3 === 2;
        const b = rot ? { x: Math.round(vw * .3), y: 0, w: Math.round(vw * .4), h: vh } : slot(vw, vh, 2.4);
        const k = Math.min(1, 1400 / Math.max(b.w, b.h));
        const zc = document.createElement('canvas'); zc.width = Math.round(b.w * k); zc.height = Math.round(b.h * k);
        const zx = zc.getContext('2d', { willReadFrequently: true }); zx.drawImage(video, b.x, b.y, b.w, b.h, 0, 0, zc.width, zc.height);
        const img = zx.getImageData(0, 0, zc.width, zc.height);
        zBusy = true; W.postMessage({ type: 'frame', w: img.width, h: img.height, buf: img.data.buffer, rot }, [img.data.buffer]);
      }
    }
    raf = requestAnimationFrame(loop);
  };
  hint.textContent = T('Наведите полосу на строку VIN, штрихкод или квадратный код рядом с VIN.');
  loop();
}
function closeScan(fromPop) {
  const el = $('#scan'); if (!el) return;
  if (scanStop) scanStop(); scanStop = null; SCAN_CB = null;
  el.remove(); document.body.style.overflow = sheetOpen ? 'hidden' : '';
  if (!fromPop) { if (sheetOpen) S.popSkip = true; try { history.back(); } catch (e) {} }
}
window.addEventListener('popstate', () => { if ($('#scan')) closeScan(true); });
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.id === 'btnScan') openScan();
  else if (t.dataset.act === 'scan-close') closeScan();
});

// один раз предлагаем включить уведомления тем, у кого приложение установлено и кто вошёл
window.addEventListener('sync-state', () => {
  try {
    if (!(window.Sync && Sync.st.user) || !isStandalone() || !('PushManager' in window) || Notification.permission !== 'default' || LS.get('push-ask', '')) return;
    LS.set('push-ask', '1');
    setTimeout(() => toast(T('Присылать уведомления о новых аукционах и пост-сейле?'), T('Включить'), pushOn), 1500);
  } catch (e) {}
});

/* ---------- галерея фото: все кадры EDGE на весь экран, свайп между кадрами, тап — приблизить ---------- */
function galStrip(x) {
  const L = photoList(x); if (!L.length) return '';
  return '<div class="d-gal"><div class="d-gal-s">' + L.map((p, j) => '<button data-gal="' + E(x.k) + '" data-gi="' + j + '"' + (x._d && x._d !== S.date ? ' data-fd="' + E(x._d) + '"' : '') + ' aria-label="' + T('Фото') + ' ' + (j + 1) + '"><img src="' + phUrl(p, true) + '" alt="" referrerpolicy="no-referrer" decoding="async"' + (j > 1 ? ' loading="lazy"' : '') + ' onerror="this.parentNode.remove()"></button>').join('') + '</div>'
    + (L.length > 1 ? '<span class="d-gal-n">' + L.length + ' ' + T('фото') + '</span>' : '') + '</div>';
}
function openGal(x, i) {
  const L = photoList(x); if (!x || !L.length) return;
  closeGal(true);
  const g = document.createElement('div'); g.className = 'gal'; g.id = 'gal'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-label', T('Фото'));
  g.innerHTML = '<div class="gal-h"><span class="gal-n" id="galN">' + (i + 1) + ' / ' + L.length + '</span><span class="gal-t">' + E(x.run) + ' · ' + E(carTitle(x)) + '</span><button data-act="gal-close" aria-label="' + T('Закрыть') + '">✕</button></div>'
    + '<div class="gal-s" id="galS">' + L.map((p, j) => '<figure><img src="' + phUrl(p, true) + '" alt="" referrerpolicy="no-referrer" decoding="async"' + (Math.abs(j - i) > 1 ? ' loading="lazy"' : '') + ' onerror="this.closest(\'figure\').classList.add(\'bad\')"></figure>').join('') + '</div>'
    + (L.length > 1 ? '<button class="gal-a prev" data-act="gal-prev" aria-label="' + T('Назад') + '">‹</button><button class="gal-a next" data-act="gal-next" aria-label="' + T('Дальше') + '">›</button>'
    + '<div class="gal-th" id="galTh">' + L.map((p, j) => '<button data-act="gal-go" data-gi="' + j + '"' + (j === i ? ' class="on"' : '') + '><img src="' + phUrl(p, false) + '" alt="" referrerpolicy="no-referrer" loading="lazy"></button>').join('') + '</div>' : '');
  document.body.appendChild(g); document.body.classList.add('gal-on');
  const s = $('#galS'); s.scrollLeft = i * s.clientWidth;
  let raf = 0;
  s.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const n = Math.round(s.scrollLeft / s.clientWidth); $('#galN').textContent = (n + 1) + ' / ' + L.length; const th = $('#galTh'); if (th) { th.querySelectorAll('button').forEach((b, j) => b.classList.toggle('on', j === n)); const b = th.children[n]; if (b) th.scrollTo({ left: b.offsetLeft - th.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' }); } s.querySelectorAll('figure.z').forEach(f => f.classList.remove('z')); }); }, { passive: true });
  s.addEventListener('click', e => { const f = e.target.closest('figure'); if (!f) return; const im = f.querySelector('img'), r = im.getBoundingClientRect(); im.style.transformOrigin = ((e.clientX - r.left) / r.width * 100) + '% ' + ((e.clientY - r.top) / r.height * 100) + '%'; f.classList.toggle('z'); });
  try { history.pushState({ gal: 1 }, ''); } catch (e) {}
}
function galGo(n) { const s = $('#galS'); if (!s) return; n = Math.max(0, Math.min(s.children.length - 1, n)); s.scrollTo({ left: n * s.clientWidth, behavior: 'smooth' }); }
function galCur() { const s = $('#galS'); return s ? Math.round(s.scrollLeft / s.clientWidth) : 0; }
function closeGal(fromPop) { const g = $('#gal'); if (!g) return false; g.remove(); document.body.classList.remove('gal-on'); if (!fromPop) { try { history.back(); } catch (e) {} } return true; }
document.addEventListener('keydown', e => { if (!$('#gal')) return; if (e.key === 'Escape') { e.stopImmediatePropagation(); closeGal(); } else if (e.key === 'ArrowRight') galGo(galCur() + 1); else if (e.key === 'ArrowLeft') galGo(galCur() - 1); }, true);

/* ---------- вероятная цена на торгах: коридор по реальным продажам похожих машин ---------- */
async function priceRange(x) {
  const c = $('#rangeCard'); if (!c) return;
  let all; try { all = await allLots(); } catch (e) { all = []; }
  const ok = l => l.fact > 0 && l.w > 0 && !isInop(l) && l.vin !== x.vin && l.fact / l.w > .3 && l.fact / l.w < 2;
  let base = all.filter(l => ok(l) && l.mk === x.mk && l.md === x.md && Math.abs((l.y || 0) - (x.y || 0)) <= 2), lab;
  if (base.length >= 3) lab = T('по ') + base.length + T(' продажам похожих: ') + E(x.mk + ' ' + x.md) + ', ' + ((x.y || 0) - 2) + '–' + ((x.y || 0) + 2);
  else { base = all.filter(l => ok(l) && l.auc === x.auc); lab = T('по ') + base.length + T(' продажам на ') + E(AUC[x.auc] || x.auc) + T(': похожих машин пока мало'); }
  const cur = $('#rangeCard'); if (!cur || cur.dataset.k !== x.k) return;
  if (base.length < 3) { cur.innerHTML = '<h3>' + T('Вероятная цена на торгах') + '</h3><p class="muted">' + T('Пока мало продаж, чтобы посчитать коридор.') + '</p>'; return; }
  const r = base.map(l => l.fact / l.w).sort((a, b) => a - b), q = p => r[Math.min(r.length - 1, Math.max(0, Math.round(p * (r.length - 1))))];
  const R = v => Math.round(x.w * v / 100) * 100, lo = R(q(.25)), mid = R(q(.5)), hi = R(q(.75));
  const mx = x.max != null && x.max > 0 ? x.max : null;
  const a = Math.min(lo, mx || lo, x.w) * .92, b = Math.max(hi, mx || hi, x.w) * 1.06, pc = v => Math.max(0, Math.min(100, (v - a) / (b - a) * 100)).toFixed(1);
  const verdict = mx == null ? '' : mx < lo ? T('Наша макс. ставка ниже коридора: купить шанс небольшой.') : mx > hi ? T('Наша макс. ставка выше коридора: шанс купить хороший.') : T('Наша макс. ставка внутри коридора: шанс примерно пополам.');
  cur.innerHTML = '<h3>' + T('Вероятная цена на торгах') + '</h3><p class="pr-big"><b>' + M(lo) + ' – ' + M(hi) + '</b></p><p class="muted">' + T('чаще всего около ') + M(mid) + ' (' + Math.round(q(.5) * 100) + T('% от MMR') + ')</p>'
    + '<div class="pr-bar"><span class="pr-band" style="left:' + pc(lo) + '%;width:' + (pc(hi) - pc(lo)).toFixed(1) + '%"></span><span class="pr-mk mmr" style="left:' + pc(x.w) + '%" title="MMR"><i>MMR</i></span>' + (mx ? '<span class="pr-mk max" style="left:' + pc(mx) + '%"><i>' + T('макс.') + '</i></span>' : '') + '</div>'
    + (verdict ? '<p class="p">' + verdict + '</p>' : '') + '<p class="muted">' + lab + '. ' + T('Учитываются только состоявшиеся продажи.') + '</p>';
}

/* ---------- сравнение машин бок о бок (до 4) ---------- */
S.cmp = LS.get('cmp-v1', []);
function inCmp(x) { const d = x._d || S.date; return S.cmp.some(c => c.d === d && c.k === x.k); }
function cmpToggle(x) {
  const d = x._d || S.date;
  if (inCmp(x)) S.cmp = S.cmp.filter(c => !(c.d === d && c.k === x.k));
  else { if (S.cmp.length >= 4) { toast(T('В сравнении уже 4 машины. Уберите одну.')); return; } S.cmp.push({ d, k: x.k }); }
  LS.set('cmp-v1', S.cmp); cmpBar();
  toast(inCmp(x) ? T('Добавлено в сравнение: ') + S.cmp.length : T('Убрано из сравнения'));
  document.querySelectorAll('[data-act="cmp"][data-k="' + CSS.escape(x.k) + '"]').forEach(b => { b.textContent = inCmp(x) ? T('✓ В сравнении') : T('⇄ Сравнить'); });
}
function cmpBar() {
  let b = $('#cmpBar'); if (!b) { b = document.createElement('div'); b.id = 'cmpBar'; b.className = 'cmp-bar'; document.body.appendChild(b); }
  b.hidden = !S.cmp.length;
  b.innerHTML = S.cmp.length ? '<button data-act="cmp-open">⇄ ' + T('Сравнить') + ' · ' + S.cmp.length + '</button><button data-act="cmp-clear" aria-label="' + T('Очистить сравнение') + '">✕</button>' : '';
}
async function cmpSheet() {
  const L = [];
  for (const c of S.cmp) { try { const d = await getDate(c.d), x = d.map[c.k]; if (x) L.push(x); } catch (e) {} }
  if (!L.length) { S.cmp = []; LS.set('cmp-v1', S.cmp); cmpBar(); return; }
  const best = (f, hi) => { const v = L.map(f).filter(n => typeof n === 'number'); if (v.length < 2) return null; return hi ? Math.max(...v) : Math.min(...v); };
  const rows = [
    ['', x => '<button class="cmp-ph" data-lot="' + E(x.k) + '" data-fd="' + E(x._d) + '">' + (photoList(x).length ? '<img src="' + phUrl(photoList(x)[0], false) + '" alt="" referrerpolicy="no-referrer">' : '') + '<b>' + E(carTitle(x)) + '</b></button>'],
    [T('Лот'), x => lightDot(x) + E(x.run) + '<br><small>' + E(AUC[x.auc] || x.auc) + ', ' + fmtDate(x._d) + ' ' + slot(x) + '</small>'],
    [T('Пробег'), x => x.o > 500 ? N(x.o) + ' mi' : '—', x => x.o > 500 ? x.o : null, false],
    [T('Цвет'), x => E(COLOR[x.c] || String(x.c || '').toLowerCase() || '—')],
    [T('Оценка'), x => E(x.g || '—'), x => x.g ? +x.g : null, true],
    [T('Тайтл'), x => titleChip(x) || (x.cls ? '<span class="chip ' + (CLS[x.cls] || CLS.clean)[0] + '">' + (CLS[x.cls] || CLS.clean)[1] + '</span>' : '—')],
    ['MMR', x => M(x.w), x => x.w, false],
    [T('Ретейл Manheim'), x => M(x.r)],
    [T('Ретейл Хьюстон'), x => x.rt ? M(x.rt.est) + '<br><small>' + x.rt.n + T(' объявл.') + '</small>' : '—'],
    [T('Макс. ставка'), x => isInop(x) ? '—' : M(x.max)],
    [T('Прибыль'), x => isInop(x) ? T('неходячая') : '<span class="' + profCls(x) + '">' + M(x.prof) + '</span>', x => isInop(x) ? null : x.prof, true],
    [T('Спрос'), x => x.demand ? x.demand + '/10' + (x.sell ? '<br><small>' + E(weeks(x.sell)) + '</small>' : '') : '—', x => x.demand || null, true],
    ['Floor', x => x.floor ? M(x.floor) : '—'],
    [T('Пометки'), x => hasAnn(x) ? '<small>' + hl(x) + '</small>' : '—'],
    [T('Заметка'), x => { const n = noteOf(x); return n ? '<small>' + E(n.text.slice(0, 160)) + '</small>' : '—'; }],
    [T('Итог'), x => x.fact ? T('продана за ') + M(x.fact) : x.ss ? E(SS[x.ss] || x.ss) : '—'],
    ['', x => '<button class="btn" data-act="cmp-rm" data-d="' + E(x._d) + '" data-k="' + E(x.k) + '">' + T('Убрать') + '</button>']
  ];
  const html = '<div class="cmp-w"><table class="cmp" style="--n:' + L.length + '"><tbody>' + rows.map(([lab, f, num, hi]) => { const bv = num ? best(num, hi) : null; return '<tr><th>' + lab + '</th>' + L.map(x => '<td' + (bv != null && num(x) === bv ? ' class="best"' : '') + '>' + f(x) + '</td>').join('') + '</tr>'; }).join('') + '</tbody></table></div>'
    + (L.length < 2 ? '<p class="muted" style="margin-top:10px">' + T('Добавьте ещё машину кнопкой «⇄ Сравнить» в карточке лота.') + '</p>' : '<p class="muted" style="margin-top:10px">' + T('Лучшее значение в строке подсвечено.') + '</p>');
  openSheet(T('Сравнение'), html, true);
}

/* ---------- скрытые лоты (свайп влево) ---------- */
S.hide = LS.get('hide-v1', {});
{ const lim = Date.now() - 60 * 864e5; let ch = false; for (const k in S.hide) if (S.hide[k] < lim) { delete S.hide[k]; ch = true; } if (ch) LS.set('hide-v1', S.hide); }
function isHidden(x) { return !!S.hide[favKey(x)]; }
function hideToggle(x) {
  const k = favKey(x), was = !!S.hide[k];
  if (was) delete S.hide[k]; else S.hide[k] = Date.now();
  LS.set('hide-v1', S.hide);
  const redraw = () => { if (S.tab === 'lots' && !sheetOpen) { const qf = $('.qf'); if (qf) qf.outerHTML = qfHtml(); drawLots(true); } };
  redraw();
  toast(was ? T('Лот снова в списке') : T('Лот скрыт'), T('Вернуть'), () => { if (was) S.hide[k] = Date.now(); else delete S.hide[k]; LS.set('hide-v1', S.hide); redraw(); });
}
function hiddenCount() { return S.d ? S.d.lots.filter(isHidden).length : 0; }

/* ---------- компактный вид списка: таблица ---------- */
S.view = LS.get('lots-view', 'cards');
function lotHead() { return '<div class="thead" aria-hidden="true"><span>' + T('Лот') + '</span><span>' + T('Машина') + '</span><span>MMR</span><span class="t-max">' + T('Макс.') + '</span><span>' + T('Прибыль') + '</span></div>'; }
function lotRow(x) {
  const fd = x._d && x._d !== S.date ? ' data-fd="' + E(x._d) + '"' : '', inop = isInop(x), v = VERDICT[x.stat];
  const sub = [x.o > 500 ? N(x.o) + ' mi' : '', x.st || '', slot(x)].filter(Boolean).map(E).join(' · ') + (S.d.results && x.fact ? ' · <b>' + T('продана ') + M(x.fact) + '</b>' : '');
  return '<div class="trow' + (v ? ' r-' + v[0].slice(2) : '') + (isFav(x) ? ' fav' : '') + '" role="button" tabindex="0" data-lot="' + E(x.k) + '"' + fd + '>'
    + '<span class="t-run">' + lightDot(x) + '<span>' + E(x.run) + '</span></span>'
    + '<span class="t-car"><b>' + E([x.y, x.mk, x.md].filter(Boolean).join(' ')) + '</b><small>' + sub + '</small></span>'
    + '<span class="t-n">' + (x.est && x.w != null ? '≈' : '') + M(x.w) + '</span>'
    + '<span class="t-n t-max">' + (inop ? '—' : M(x.max)) + '</span>'
    + '<span class="t-n ' + (inop ? 'muted' : profCls(x)) + '">' + (inop ? T('неход.') : M(x.prof)) + '</span></div>';
}

/* ---------- скелетоны вместо «…» при загрузке ---------- */
function skel(n) { let h = '<div class="list skel" aria-busy="true" aria-label="' + T('Загрузка') + '">'; for (let i = 0; i < (n || 4); i++) h += '<div class="sk-card"><div class="sk-row"><span class="sk sk-pill"></span><span class="sk sk-txt"></span></div><div class="sk-row"><span class="sk sk-img"></span><span class="sk-col"><span class="sk sk-h"></span><span class="sk sk-txt"></span></span></div><div class="sk-row"><span class="sk sk-box"></span><span class="sk sk-box"></span></div></div>'; return h + '</div>'; }

/* ---------- свайпы по карточкам в списке: вправо — в избранное, влево — скрыть ---------- */
(function () {
  let el = null, x0 = 0, y0 = 0, dx = 0, mode = 0, pid = null;
  const reset = () => { if (el) { el.style.transition = ''; el.style.transform = ''; el.classList.remove('sw-r', 'sw-l', 'sw-on'); el.removeAttribute('data-sw'); } el = null; mode = 0; };
  document.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || el || sheetOpen) return;
    const c = e.target.closest && e.target.closest('#lotlist .lot, #lotlist .trow'); if (!c || e.target.closest('.star,a,input,select,textarea')) return;
    el = c; pid = e.pointerId; x0 = e.clientX; y0 = e.clientY; dx = 0; mode = 0;
  }, { passive: true });
  document.addEventListener('pointermove', e => {
    if (!el || e.pointerId !== pid) return;
    const ddx = e.clientX - x0, ddy = e.clientY - y0;
    if (mode === 0) { if (Math.abs(ddx) > 12 && Math.abs(ddx) > Math.abs(ddy) * 1.4) { mode = 1; el.classList.add('sw-on'); try { el.setPointerCapture(pid); } catch (er) {} } else if (Math.abs(ddy) > 10) { el = null; return; } else return; }
    dx = ddx; const x = S.d.map[el.dataset.lot];
    el.style.transform = 'translateX(' + (dx > 0 ? Math.min(dx, 160) : Math.max(dx, -160)) * .9 + 'px)';
    const r = dx > 80, l = dx < -80;
    if (r !== el.classList.contains('sw-r') || l !== el.classList.contains('sw-l')) { if ((r || l) && navigator.vibrate) navigator.vibrate(8); }
    el.classList.toggle('sw-r', r); el.classList.toggle('sw-l', l);
    el.setAttribute('data-sw', dx > 0 ? (x && isFav(x) ? T('Убрать из избранного') : '★ ' + T('В избранное')) : (x && isHidden(x) ? T('Вернуть в список') : T('Скрыть')));
  }, { passive: true });
  const end = e => {
    if (!el || e.pointerId !== pid) return;
    if (mode !== 1) { el = null; return; }
    S.swiped = Date.now();
    const c = el, x = S.d.map[c.dataset.lot], d = dx;
    c.style.transition = 'transform .25s cubic-bezier(.23,1,.32,1)';
    if (d < -80 && x) { c.style.transform = 'translateX(-110%)'; setTimeout(() => hideToggle(x), 180); el = null; mode = 0; return; }
    if (d > 80 && x) toggleFav(x.k, c.dataset.fd);
    c.style.transform = ''; c.classList.remove('sw-r', 'sw-l'); c.removeAttribute('data-sw'); setTimeout(() => { c.style.transition = ''; c.classList.remove('sw-on'); if (S.view === 'table' && x) c.classList.toggle('fav', isFav(x)); }, 260);
    el = null; mode = 0;
  };
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', e => { if (el && e.pointerId === pid) reset(); });
  document.addEventListener('click', e => { if (S.swiped && Date.now() - S.swiped < 450) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
})();

/* ---------- покупатели: отправка подобранных лотов во второе приложение (buyer/) ----------
   Администратор назначает пары «дилер → покупатель». Дилер отправляет лот своему покупателю:
   фото, описание, примерная цена и заметка для покупателя. MMR, пометки аукциона и проблемы не уходят. */
S.clients = null;
const BUYER_URL = () => location.origin + location.pathname.replace(/[^/]*$/, '') + 'buyer/';
async function loadClients(force) { if (!(window.Sync && Sync.st.user && Sync.myClients)) return []; if (S.clients && S.clients.length && !force) return S.clients; S.clients = await Sync.myClients(); return S.clients; }
function canSend() { return isMax() || !!(S.clients && S.clients.length); }
function buyerLotId(x) { const t = (x._d || S.date) + '|' + x.auc + '|' + x.run + '|' + (x.vin || ''); let h1 = 0x811c9dc5, h2 = 0; for (let i = 0; i < t.length; i++) { h1 = Math.imul(h1 ^ t.charCodeAt(i), 16777619) >>> 0; h2 = (Math.imul(h2, 31) + t.charCodeAt(i)) >>> 0; } return 'l' + h1.toString(36) + h2.toString(36); }
function buyerPayload(x, price, note) {
  // аукцион, номер лота и VIN не отправляем: покупатель видит машину, но не может пойти на торги в обход дилера
  return { d: x._d || S.date, y: x.y || null, mk: x.mk || '', md: x.md || '', st: x.st || '', eng: engineTag(x) || '', o: x.o > 500 ? x.o : null,
    color: COLOR[x.c] || String(x.c || '').toLowerCase(), photos: photoList(x).map(p => phUrl(p, true)).slice(0, 40), price: +price || null, rt: x.rt && x.rt.est ? x.rt.est : null, note: String(note || '').trim() };
}
async function sendSheet(k) {
  const x = S.d.map[k]; if (!x) return;
  const r = $('#rangeCard .pr-big b'); const mid = r ? +(r.textContent.split('–')[0].replace(/\D/g, '')) : 0;
  const cl = await loadClients(true);
  if (!cl.length) { openSheet(T('Отправить покупателю'), '<div class="d-card"><p class="p">' + T('У вас пока нет покупателей. Их назначает администратор в разделе «Ещё → Покупатели».') + '</p></div>', true); return; }
  const guess = Math.round((x.max > 0 ? x.max : mid || x.w || 0) / 100) * 100;
  const html = '<div class="d-card snd"><div class="snd-car">' + (photoList(x).length ? '<img src="' + phUrl(photoList(x)[0], false) + '" alt="" referrerpolicy="no-referrer">' : '') + '<div><b>' + E(carTitle(x)) + '</b><small>' + (x.o > 500 ? N(x.o) + ' mi · ' : '') + E(AUC[x.auc] || x.auc) + ', ' + fmtDate(x._d || S.date) + '</small></div></div>'
    + '<p class="lbl">' + T('Кому') + '</p><div class="snd-to">' + cl.map(c => '<label><input type="checkbox" name="sndTo" value="' + E(c.id) + '"' + (cl.length === 1 ? ' checked' : '') + '><span><b>' + E(c.name) + '</b>' + (isMax() && c.dealerName ? '<small>' + T('дилер ') + E(c.dealerName) + '</small>' : '') + '</span></label>').join('') + '</div>'
    + '<label class="lbl" for="sndPrice">' + T('Примерная цена машины для покупателя, $') + '</label><input id="sndPrice" type="number" inputmode="numeric" value="' + (guess || '') + '">'
    + '<p class="muted">' + T('Покупатель не видит MMR. Он увидит эту цену и итог под ключ: сборы аукциона, оформление и комиссия одним процентом.') + '</p>'
    + '<label class="lbl" for="sndNote">' + T('Заметка для покупателя') + '</label><textarea id="sndNote" rows="4" placeholder="' + T('Например: чистая, один владелец, хороший вариант под ваш бюджет') + '"></textarea>'
    + '<p class="muted">' + T('Уйдут фото, год, пробег, цвет, ретейл Хьюстона и ваша заметка. Аукцион, номер лота, VIN, MMR, пометки, осмотр и заметки команды покупатель не видит.') + '</p>'
    + '<button class="btn pri" data-act="snd-go" data-k="' + E(k) + '">' + T('Отправить') + '</button></div>';
  openSheet(T('Отправить покупателю'), html, true);
}
async function sendGo(k, btn) {
  const x = S.d.map[k]; if (!x) return;
  const to = [...document.querySelectorAll('input[name="sndTo"]:checked')].map(i => i.value);
  if (!to.length) { toast(T('Выберите покупателя')); return; }
  btn.disabled = true;
  try { const data = buyerPayload(x, $('#sndPrice').value, $('#sndNote').value); for (const cid of to) await Sync.sendLot(cid, buyerLotId(x), data); toast(T('Отправлено покупателю: ') + to.map(id => (S.clients.find(c => c.id === id) || {}).name).join(', ')); detail(k); }
  catch (e) { btn.disabled = false; toast(T('Не отправилось: ') + (e.message || e)); }
}
async function clientsSheet() {
  openSheet(T('Покупатели'), skel(2), true);
  const cl = await loadClients(true), adm = isMax();
  const lots = await Promise.all(cl.map(c => Sync.clientLots(c.id)));
  const rq = adm ? await Sync.requests() : []; S.reqN = rq.length; S.reqs = rq;
  const dealers = [...new Map(cl.map(c => [c.dealerEmail, c.dealerName])).entries()].filter(([e]) => e);
  let h = rq.length ? '<div class="d-card rq"><h3>' + T('Заявки на вход') + ' · ' + rq.length + '</h3>' + rq.map(r => '<div class="rq-r" data-id="' + E(r.id) + '"><b>' + E(r.name || T('Без имени')) + '</b><small>' + E([r.phone, r.email].filter(Boolean).join(' · ')) + (r.note ? ' · ' + E(r.note) : '') + '</small>'
    + '<div class="rq-f"><input list="dlrList" class="rq-dn" placeholder="' + T('Имя дилера') + '"><input list="dlrMail" class="rq-de" type="email" placeholder="' + T('Почта дилера (Google)') + '"></div>'
    + '<div class="btns"><button class="btn pri" data-act="rq-ok" data-id="' + E(r.id) + '">' + T('Разрешить') + '</button><button class="btn" data-act="rq-no" data-id="' + E(r.id) + '">' + T('Отклонить') + '</button></div></div>').join('')
    + '<datalist id="dlrList">' + dealers.map(([e, n]) => '<option value="' + E(n || e) + '">').join('') + '</datalist><datalist id="dlrMail">' + dealers.map(([e]) => '<option value="' + E(e) + '">').join('') + '</datalist></div>' : '';
  h += '<div class="d-card"><p class="p">' + T('Ссылка на приложение покупателя: ') + '<b>' + E(BUYER_URL()) + '</b></p><div class="btns"><button class="btn" data-act="copy" data-v="' + E(BUYER_URL()) + '">' + T('Скопировать ссылку') + '</button></div><p class="muted">' + T('Покупатель входит через Google с той почтой, которую вы указали. Видит только лоты, отправленные ему.') + '</p></div>';
  h += cl.length ? cl.map((c, i) => '<div class="d-card cl"><div class="cl-h"><div><b>' + E(c.name) + '</b><small>' + E(c.email) + (adm ? ' · ' + T('дилер ') + E(c.dealerName || c.dealerEmail) : '') + '</small></div>' + (adm ? '<button class="btn" data-act="cl-edit" data-id="' + E(c.id) + '">' + T('Изменить') + '</button>' : '') + '</div>'
    + (lots[i].length ? '<div class="cl-lots">' + lots[i].sort((a, b) => String(b.d).localeCompare(String(a.d))).map(l => '<div class="cl-l"><span>' + fmtDate(l.d) + ' · ' + E([l.y, l.mk, l.md].filter(Boolean).join(' ')) + (l.price ? ' · ≈' + M(l.price) : '') + (l.reaction === 'like' ? ' <em class="good">' + T('интересно') + '</em>' : l.reaction === 'no' ? ' <em class="muted">' + T('не подходит') + '</em>' : '') + (l.reply ? '<br><small>💬 ' + E(l.reply) + '</small>' : '') + '</span><button data-act="cl-unsend" data-c="' + E(c.id) + '" data-l="' + E(l.id) + '" aria-label="' + T('Убрать') + '">✕</button></div>').join('') + '</div>' : '<p class="muted">' + T('Пока ничего не отправлено.') + '</p>') + '</div>').join('')
    : '<p class="empty">' + T('Покупателей пока нет.') + '</p>';
  if (adm) h += '<div class="d-card"><h3>' + T('Добавить покупателя') + '</h3>' + clientForm({}) + '</div><div class="d-card"><h3>' + T('Сборы для покупателя: всё включено') + '</h3><div id="feeEd">…</div></div>';
  openSheet(T('Покупатели'), h, true);
  if (adm) feeEditor();
}
function clientForm(c) {
  return '<div class="cl-f" data-id="' + E(c.id || '') + '"><label>' + T('Имя покупателя') + '<input name="name" value="' + E(c.name || '') + '"></label><label>' + T('Почта покупателя (Google)') + '<input name="email" type="email" value="' + E(c.email || '') + '"></label>'
    + '<label>' + T('Имя дилера') + '<input name="dealerName" value="' + E(c.dealerName || '') + '"></label><label>' + T('Почта дилера (Google)') + '<input name="dealerEmail" type="email" value="' + E(c.dealerEmail || '') + '"></label>'
    + '<div class="btns"><button class="btn pri" data-act="cl-save">' + T('Сохранить') + '</button>' + (c.id ? '<button class="btn" data-act="cl-del" data-id="' + E(c.id) + '">' + T('Удалить покупателя') + '</button>' : '') + '</div></div>';
}
async function feeEditor() {
  const cf = feeCfg(await Sync.getFees()), el = $('#feeEd'); if (!el) return;
  el.innerHTML = '<p class="muted">' + T('Один процент «всё включено»: сбор аукциона, оформление, комиссия дилера и прибыль. Между точками процент меняется плавно.') + '</p>' + cf.grid.map(r => '<div class="fee-r"><span>' + T('машина $') + '</span><input type="number" inputmode="numeric" class="fe-to" value="' + r.at + '"><input type="number" inputmode="decimal" class="fe-pct" value="' + r.pct + '"><span>%</span></div>').join('')
    + '<div class="fee-r"><span>' + T('минимум $') + '</span><input type="number" inputmode="numeric" id="feeMin" value="' + (cf.min || 0) + '"><span></span><span></span></div>'
    + '<div class="btns"><button class="btn" data-act="fee-add">' + T('+ точка') + '</button><button class="btn pri" data-act="fee-save">' + T('Сохранить') + '</button></div>';
}
async function clientAct(act, ds, t) {
  if (act === 'rq-ok' || act === 'rq-no') {
    const r = (S.reqs || []).find(x => x.id === ds.id), row = t.closest('.rq-r'); if (!r) return;
    let dealer = null;
    if (act === 'rq-ok') {
      const dn = row.querySelector('.rq-dn').value.trim(); let de = row.querySelector('.rq-de').value.trim();
      if (!de) { const c = (S.clients || []).find(c => c.dealerName === dn); if (c) de = c.dealerEmail; }
      if (!/@/.test(de)) { toast(T('Укажите дилера: имя и почту')); return; }
      dealer = { name: dn || de, email: de };
    }
    try { await Sync.decideRequest(r, act === 'rq-ok', dealer); toast(act === 'rq-ok' ? T('Покупатель добавлен') : T('Заявка отклонена')); clientsSheet(); } catch (e) { toast(e.message || String(e)); }
    return;
  }
  if (act === 'cl-edit') { const c = (S.clients || []).find(c => c.id === ds.id); if (c) openSheet(T('Покупатель'), '<div class="d-card">' + clientForm(c) + '</div>', true); return; }
  if (act === 'cl-save') { const f = t.closest('.cl-f'), v = n => f.querySelector('[name="' + n + '"]').value.trim(); const c = { id: f.dataset.id || null, name: v('name'), email: v('email'), dealerName: v('dealerName'), dealerEmail: v('dealerEmail') }; if (!c.name || !/@/.test(c.email) || !/@/.test(c.dealerEmail)) { toast(T('Заполните имя и обе почты')); return; } try { await Sync.saveClient(c); toast(T('Сохранено')); clientsSheet(); } catch (e) { toast(e.message || String(e)); } return; }
  if (act === 'cl-del') { try { await Sync.delClient(ds.id); toast(T('Покупатель удалён')); clientsSheet(); } catch (e) { toast(e.message || String(e)); } return; }
  if (act === 'cl-unsend') { try { await Sync.unsendLot(ds.c, ds.l); const r = t.closest('.cl-l'); if (r) r.remove(); toast(T('Лот убран у покупателя')); } catch (e) { toast(e.message || String(e)); } return; }
  if (act === 'fee-add') { const el = $('#feeEd'); const rows = el.querySelectorAll('.fee-r'); rows[rows.length - 1].insertAdjacentHTML('beforebegin', '<div class="fee-r"><span>' + T('машина $') + '</span><input type="number" inputmode="numeric" class="fe-to"><input type="number" inputmode="decimal" class="fe-pct"><span>%</span></div>'); return; }
  if (act === 'fee-save') { const g = [...document.querySelectorAll('#feeEd .fee-r')].filter(r => r.querySelector('.fe-to')).map(r => ({ at: +r.querySelector('.fe-to').value || 0, pct: +r.querySelector('.fe-pct').value })).filter(r => r.at > 0 && r.pct >= 0 && r.pct < 100); try { await Sync.saveFees({ grid: g, min: +$('#feeMin').value || 0 }); toast(T('Сохранено')); feeEditor(); } catch (e) { toast(e.message || String(e)); } }
}
window.addEventListener('sync-state', () => {
  if (!(window.Sync && Sync.st.user) || S.clients != null) return;
  S.clients = []; loadClients(true).then(() => { if (S.tab === 'more' && !sheetOpen) render(); });
  if (isMax()) {
    Sync.requests().then(r => { S.reqN = r.length; if (r.length) { if (S.tab === 'more' && !sheetOpen) render(); toast(T('Новые заявки покупателей: ') + r.length, T('Открыть'), clientsSheet); } });
    // подписку администратора помечаем, чтобы пуш о новых заявках приходил только ему
    try { if (Notification.permission === 'granted' && navigator.serviceWorker) navigator.serviceWorker.ready.then(reg => reg.pushManager.getSubscription()).then(sub => { if (sub) Sync.pushSub(sub.toJSON()); }).catch(() => {}); } catch (e) {}
  }
});
document.addEventListener('change', e => { const id = e.target.id; if (!/^mc_(y|mk|md|st)$/.test(id)) return;
  MCS[id.slice(3)] = e.target.value; if (id === 'mc_mk' || id === 'mc_md') { if (id === 'mc_mk') MCS.md = ''; MCS.st = ''; mmrcForm(); } mmrcDraw(); });
document.addEventListener('input', e => { const id = e.target.id; if (id !== 'mc_o' && id !== 'mc_g') return;
  MCS[id.slice(3)] = e.target.value; clearTimeout(mmrcDraw._t); mmrcDraw._t = setTimeout(mmrcDraw, 250); });
