/* My drops: reads csment-drops.json (made by export.js) and counts it in the browser.
   Nothing is uploaded; the drops are kept only in sessionStorage of this tab,
   because the language and currency switches reload the page. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const ROOT = '../../';
  const KEY = 'csment-my-drops';
  const RARITY = ['#b0c3d9', '#5e98d9', '#4b69ff', '#8847ff', '#d32ce6', '#eb4b4b', '#e4ae39'];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (n) => n.toLocaleString('en-US').replace(/,/g, EN ? ',' : ' ');
  const plural = (n, one, few, many) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many);
  const short = (n) => (/^CS:GO Weapon/.test(n) ? n : n.replace(/^Operation (?=.*Weapon Case)/, '').replace(/ Weapon Case$/, '').replace(/ Case$/, '').replace(/^Sealed /, ''));
  const get = (u) => fetch(ROOT + u, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(u); return r.json(); });

  const data = Promise.all(['data/drop-prices.json', 'data/weekly-drop.json', 'data/periods.json', 'data/history/weekly-drop-held-series.json'].map(get)).then(([prices, live, periods, held]) => {
    const items = prices.items;
    // cases: the same hourly prices as on the Weekly Drop pages
    for (const [name, c] of Object.entries({ ...live.rare, ...live.containers })) {
      const p = c.live ?? c.d24 ?? c.d7 ?? c.d30;
      if (p != null && items[name]) items[name][0] = p;
    }
    return { items, updated: prices.updated, img: { ...periods.img, ...live.img }, periods: periods.periods, held: held.periods };
  });
  data.catch(() => {});

  /* ---------- counting ---------- */
  const DAY = 864e5;
  // drops reset on Wednesday: the Wednesday that starts the week of this date
  const weekOf = (d) => { const t = Date.parse(d + 'T00:00Z'); return t - ((new Date(t).getUTCDay() + 4) % 7) * DAY; };

  function count(drops, D) {
    const groups = {}, years = {}, weeks = new Set();
    const r = { cases: 0, skins: 0, total: 0, noPrice: 0, from: '9', to: '' };
    for (const [date, name] of drops) {
      const it = Object.prototype.hasOwnProperty.call(D.items, name) ? D.items[name] : null;
      if (!it) continue;                                  // graffiti, charms and so on
      const price = it[0] || 0;
      r[it[1] === 'c' ? 'cases' : 'skins']++;
      if (it[0] == null) r.noPrice++;
      r.total += price;
      const g = groups[name] || (groups[name] = { name, type: it[1], rarity: it[2], price: it[0], n: 0, sum: 0 });
      g.n++; g.sum += price;
      const y = years[date.slice(0, 4)] || (years[date.slice(0, 4)] = { n: 0, sum: 0 });
      y.n++; y.sum += price;
      weeks.add(weekOf(date));
      if (date < r.from) r.from = date;
      if (date > r.to) r.to = date;
    }
    // average player: today's value of an average package of each week with a drop
    r.average = 0;
    for (const w of weeks) {
      const mid = new Date(w + 3 * DAY).toISOString().slice(0, 10);
      const p = D.held.find((h) => h.from <= mid && mid <= (h.to || '9')) || D.held[0];
      r.average += p.v[p.v.length - 1];
    }
    r.weeks = weeks.size;
    r.luck = r.average ? r.total / r.average - 1 : 0;
    r.years = years;
    r.groups = Object.values(groups).sort((a, b) => b.sum - a.sum || b.n - a.n);
    return r;
  }

  function parse(text) {
    let f;
    try { f = JSON.parse(text); } catch (e) { throw new Error(T('Це не схоже на файл csment-drops.json. Спробуй зберегти його ще раз.', 'This does not look like csment-drops.json. Try saving it again.')); }
    if (!f || f.app !== 'csment-drops' || !Array.isArray(f.drops)) throw new Error(T('Це інший файл. Потрібен csment-drops.json, який зберіг наш скрипт.', 'This is a different file. You need csment-drops.json saved by our script.'));
    const drops = f.drops.filter((d) => Array.isArray(d) && /^20\d\d-\d\d-\d\d$/.test(d[0]) && !isNaN(Date.parse(d[0])) && typeof d[1] === 'string' && d[2] !== 'mission').slice(0, 50000);
    return { drops, complete: f.complete !== false };
  }

  /* ---------- example: made-up drops, not a real account ---------- */
  function example(D) {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const skins = Object.keys(D.items).filter((n) => D.items[n][1] === 's' && D.items[n][2] < 3 && D.items[n][0] < 3);
    const drops = [];
    for (let t = Date.UTC(2015, 2, 4); t < Date.UTC(2026, 11, 20); t += 7 * DAY) {
      if (rnd() < 0.35) continue;
      const day = new Date(t).toISOString().slice(0, 10);
      const p = D.periods.find((x) => x.from <= day && day <= (x.to || '9'));
      if (!p) continue;
      drops.push([day, pick(p.cases)]);
      if (rnd() < 0.45) drops.push([day, pick(skins)]);
    }
    return drops;
  }

  /* ---------- result ---------- */
  function show(state, D) {
    const r = count(state.drops, D);
    if (!r.cases && !r.skins) throw new Error(T('У файлі немає кейсів чи скінів із дропу.', 'There are no dropped cases or skins in this file.'));
    $('start').hidden = true; $('result').hidden = false;
    const f = (d) => d.split('-').reverse().join('.');
    $('info').innerHTML = (state.example ? `<span class="ex">${T('ПРИКЛАД', 'EXAMPLE')}</span>${T('Вигаданий акаунт', 'Made-up account')}` : T('Твої дропи', 'Your drops')) + ` · ${f(r.from)} – ${f(r.to)}`
      + (state.complete === false ? ` · ${T('історія збережена не повністю', 'the history is incomplete')}` : '');
    $('again').textContent = state.example ? T('Порахувати свій акаунт', 'Check my own account') : T('Завантажити інший файл', 'Load another file');
    $('total').textContent = M(r.total);
    const pct = Math.round(Math.abs(r.luck) * 100), up = r.luck >= 0;
    $('luck').innerHTML = T('Середній гравець за стільки ж тижнів мав би ', 'An average player would have ') + esc(M(r.average)) + T('. ', ' from the same weeks. ')
      + (pct < 3 ? T('Твоя удача рівно середня.', 'Your luck is exactly average.') : up ? T(`Тобі пощастило <b>на ${pct}% більше</b>.`, `You got <b>${pct}% more</b>.`) : T(`Тобі пощастило <b class="dn">на ${pct}% менше</b>.`, `You got <b class="dn">${pct}% less</b>.`));
    const kinds = r.groups.filter((g) => g.type === 'c');
    $('tiles').innerHTML = [
      [num(r.cases), T(plural(r.cases, 'кейс вибито', 'кейси вибито', 'кейсів вибито'), 'cases dropped')],
      [num(r.skins), T(plural(r.skins, 'скін вибито', 'скіни вибито', 'скінів вибито'), 'skins dropped')],
      [num(kinds.length), T(plural(kinds.length, 'різний кейс', 'різні кейси', 'різних кейсів'), 'different cases')],
      [num(r.weeks), T(plural(r.weeks, 'тиждень із дропом', 'тижні з дропом', 'тижнів із дропом'), 'weeks with a drop')],
    ].map(([v, k]) => `<div class="tile"><div class="v">${v}</div><div class="k">${k}</div></div>`).join('');

    const ys = []; for (let y = +r.from.slice(0, 4); y <= +r.to.slice(0, 4); y++) ys.push([y, r.years[y] || { n: 0, sum: 0 }]);
    const max = Math.max(...ys.map((y) => y[1].sum), 0.01);
    $('years').innerHTML = ys.map(([y, v]) => `<div title="${y}: ${num(v.n)} ${T(plural(v.n, 'дроп', 'дропи', 'дропів'), 'drops')}, ${esc(M(v.sum))}"><b>${esc(M(v.sum))}</b><i style="height:${(v.sum / max * 190).toFixed(1)}px;--w:${(v.sum / max * 100).toFixed(1)}%"></i><span>${y}</span></div>`).join('');

    const skins = r.groups.filter((g) => g.type === 's').sort((a, b) => (b.price ?? 1e9) - (a.price ?? 1e9)).slice(0, 10);
    $('skins').innerHTML = skins.map((g) => {
      const m = g.name.match(/^(.*) \((.*)\)$/);
      return `<li><i style="--c:${RARITY[g.rarity]}"></i><span>${esc(m[1])}${g.n > 1 ? ` ×${g.n}` : ''}<small>${esc(m[2])}</small></span><b>${g.price == null ? T('немає на Steam', 'not on Steam') : esc(M(g.price))}</b></li>`;
    }).join('') || `<li><i></i><span>${T('Скінів ще не випадало', 'No skins yet')}</span></li>`;

    $('caseGrid').innerHTML = kinds.map((g) => `<div class="card on"><div class="name">${esc(short(g.name))} ×${num(g.n)}</div><div class="pic">${D.img[g.name] ? `<img src="${ROOT}${esc(D.img[g.name])}" alt="" loading="lazy">` : ''}</div><div class="row2"><span class="price">${esc(M(g.sum))}</span></div><div class="muted">${T('по', '')} ${esc(M(g.price || 0))}${T('', ' each')}</div></div>`).join('');

    $('foot').textContent = T('Ціни Steam Market без комісії. Кейси оновлюються щогодини, скіни станом на ', 'Steam Market prices before fees. Cases are updated hourly, skins as of ') + f(D.updated) + '. '
      + T('Графіті, брелоки та інші дрібниці не рахуємо. Середній гравець: середня вартість пакета за кожен твій тиждень із дропом, у сьогоднішніх цінах.', 'Graffiti, charms and other small items are not counted. Average player: the average package of each week you had a drop, at today\'s prices.')
      + (r.noPrice ? ' ' + T(`Предметів, яких немає на Steam Market через ціну: ${r.noPrice}, до суми не входять.`, `Items too expensive for the Steam Market: ${r.noPrice}, not included in the total.`) : '');
    draw(r, D, state.example);
    scrollTo(0, 0);
  }

  /* ---------- picture 1080x1350 ---------- */
  const load = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  async function draw(r, D, isExample) {
    const cv = $('card'), c = cv.getContext('2d');
    const top = r.groups.filter((g) => g.price != null).slice(0, 4);
    const all = T('Мій Weekly Drop', 'My Weekly Drop');
    const [topo, ...pics] = await Promise.all([load(ROOT + 'assets/img/topo.svg'), ...top.map((g) => (D.img[g.name] ? load(ROOT + D.img[g.name]) : null)),
      ...['700 100px Oswald', '800 40px Inter', '600 40px Inter', '400 40px Inter'].map((f) => document.fonts.load(f, 'Aя$').catch(() => 0))]);
    const G = '#22d18b', F = '#f4f4f4', S = '#a9a9ae';
    const text = (s, x, y, font, color, maxW, align) => {
      c.textAlign = align || 'left'; c.fillStyle = color;
      let size = +font.match(/(\d+)px/)[1];
      do { c.font = font.replace(/\d+px/, size + 'px'); size -= 2; } while (maxW && c.measureText(s).width > maxW && size > 12);
      c.fillText(s, x, y);
    };
    const box = (x, y, w, h, fill, stroke) => { c.beginPath(); c.roundRect(x, y, w, h, 24); c.fillStyle = fill; c.fill(); c.strokeStyle = stroke; c.lineWidth = 2; c.stroke(); };
    c.clearRect(0, 0, 1080, 1350);
    c.fillStyle = '#111112'; c.fillRect(0, 0, 1080, 1350);
    if (topo) { const h = 1500 * (topo.height / topo.width || 1); for (let y = -80; y < 1350; y += h) c.drawImage(topo, -210, y, 1500, h); }
    const glow = c.createRadialGradient(540, 1350, 0, 540, 1350, 760);
    glow.addColorStop(0, 'rgba(34,209,139,.22)'); glow.addColorStop(1, 'rgba(34,209,139,0)');
    c.fillStyle = glow; c.fillRect(0, 0, 1080, 1350);

    const n = Math.max(1, Math.round((Date.parse(r.to) - Date.parse(r.from)) / (365.25 * DAY)));
    text('CSMENT', 60, 100, '700 36px Oswald', F);
    if (isExample) text(T('ПРИКЛАД', 'EXAMPLE'), 1020, 100, '700 32px Oswald', '#f1c75b', 0, 'right');
    text(all.toUpperCase(), 60, 236, '700 104px Oswald', F, 960);
    text(T(`за ${n} ${plural(n, 'рік', 'роки', 'років')}`, `over ${n} ${n === 1 ? 'year' : 'years'}`).toUpperCase(), 60, 348, '700 104px Oswald', G, 960);

    const kinds = r.groups.filter((g) => g.type === 'c').length;
    [[r.cases, T(plural(r.cases, 'кейс', 'кейси', 'кейсів'), 'cases')], [r.skins, T(plural(r.skins, 'скін', 'скіни', 'скінів'), 'skins')], [kinds, T(plural(kinds, 'різний кейс', 'різні кейси', 'різних кейсів'), 'different cases')]].forEach(([v, k], i) => {
      const x = 60 + i * 326; box(x, 396, 308, 146, '#1c1c1e', '#2f2f32');
      text(num(v), x + 28, 470, '700 62px Oswald', F); text(k, x + 28, 514, '400 24px Inter', S, 252);
    });
    box(60, 562, 960, 190, '#12251e', 'rgba(34,209,139,.45)');
    text(T('Якби не продав жодного', 'If I had sold nothing'), 92, 616, '400 26px Inter', '#c2c2c7');
    text(M(r.total), 92, 706, '800 84px Inter', G, 540);
    const pct = Math.round(Math.abs(r.luck) * 100);
    text(T('Удача', 'Luck'), 988, 616, '400 26px Inter', '#c2c2c7', 0, 'right');
    text((pct ? (r.luck >= 0 ? '+' : '−') : '') + pct + '%', 988, 690, '800 60px Inter', r.luck >= 0 ? G : '#ff5a5a', 280, 'right');
    text(T('до середнього гравця', 'vs an average player'), 988, 726, '400 21px Inter', S, 300, 'right');

    top.forEach((g, i) => {
      const x = 60 + (i % 2) * 489, y = 772 + (i >> 1) * 178;
      box(x, y, 471, 160, '#1c1c1e', '#2f2f32');
      const pic = pics[i];
      if (pic) { const k = Math.min(170 / pic.width, 150 / pic.height); c.drawImage(pic, x + 92 - pic.width * k / 2, y + 80 - pic.height * k / 2, pic.width * k, pic.height * k); }
      else { c.fillStyle = RARITY[g.rarity] || G; c.beginPath(); c.roundRect(x + 28, y + 34, 8, 92, 4); c.fill(); }
      const tx = x + (pic ? 180 : 58), w = 471 - (tx - x) - 20;
      text(short(g.name).replace(/ \(.*\)$/, '') + (g.n > 1 ? ' ×' + g.n : ''), tx, y + 68, '600 28px Inter', F, w);
      text(M(g.sum), tx, y + 114, '800 34px Inter', G, w);
    });
    text(T('Порахуй свій дроп', 'Check your own drops'), 60, 1212, '600 30px Inter', F);
    text('csmentgg.com', 60, 1274, '700 50px Oswald', G);
    cv.setAttribute('aria-label', `${all}: ${M(r.total)}`);
    cv.dataset.ready = '1';
  }

  /* ---------- controls ---------- */
  const store = (v) => { try { v ? sessionStorage.setItem(KEY, JSON.stringify(v)) : sessionStorage.removeItem(KEY); } catch (e) {} };
  const fail = (e) => { $('err').textContent = e instanceof TypeError || /^data\//.test(e.message) ? T('Не вдалося завантажити ціни. Онови сторінку.', 'Could not load the prices. Reload the page.') : e.message; $('err').hidden = false; };
  async function open(state) {
    $('err').hidden = true;
    try { show(state, await data); store(state); } catch (e) { store(null); fail(e); }
  }
  async function read(file) {
    if (!file) return;
    try { await open(parse(await file.text())); } catch (e) { fail(e); }
  }
  $('file').addEventListener('change', (e) => { read(e.target.files[0]); e.target.value = ''; });
  const drop = $('drop');
  // a file dropped next to the box must not open in the browser instead of the page
  addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  addEventListener('dragleave', (e) => { if (!e.relatedTarget) drop.classList.remove('over'); });
  addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); read(e.dataTransfer.files[0]); });
  $('demo').addEventListener('click', () => data.then((D) => open({ drops: example(D), example: true }), fail));
  $('again').addEventListener('click', () => { store(null); $('result').hidden = true; $('start').hidden = false; scrollTo(0, 0); });
  const script = fetch('./export.js', { cache: 'no-cache' }).then((r) => r.text());
  script.catch(() => {});
  // The bookmark holds the whole script (without comments), so it loads nothing from our site
  script.then((code) => {
    const small = code.replace(/^\/\*[\s\S]*?\*\/\s*/, '').replace(/^\s*\/\/.*$/gm, '').replace(/\n\s*/g, '\n').trim();
    $('bm').href = 'javascript:' + encodeURIComponent('void ' + small);
  }).catch(() => {});
  $('bm').addEventListener('click', (e) => { e.preventDefault(); $('bmTip').hidden = false; });
  $('copy').addEventListener('click', async (e) => {
    const b = e.currentTarget, old = b.textContent;
    try {
      const code = await script;
      await navigator.clipboard.writeText(code).catch(() => {   // clipboard API is off in some frames
        const a = document.createElement('textarea'); a.value = code; document.body.appendChild(a); a.select();
        const ok = document.execCommand('copy'); a.remove();
        if (!ok) throw new Error('copy');
      });
      b.textContent = T('Скопійовано', 'Copied'); setTimeout(() => { b.textContent = old; }, 2500);
    }
    catch (err) { window.open('./export.js', '_blank'); }
  });
  $('save').addEventListener('click', () => $('card').toBlob((blob) => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'csment-my-drops.png'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
  }));
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) {}
  if (saved) open(saved);
})();
