/* CSMENT: export of your own CS2 drops. https://csmentgg.com/tools/my-drops/
 *
 * What it does: turns the pages of YOUR inventory history on steamcommunity.com,
 * keeps only item drops and saves them to csment-drops.json on your computer.
 *
 * What it does NOT do: it sends nothing anywhere except the same history requests
 * the Steam page makes itself, does not touch your items, trades or market, and does
 * not read or save your password, cookies, nickname or Steam ID.
 * The file holds only dates and item names. You can open it in any text editor.
 * Until it is done, the progress is kept in this browser (on steamcommunity.com), so that
 * you can close the tab and continue later. It is deleted once the file is complete.
 */
(async () => {
  'use strict';
  if (location.hostname !== 'steamcommunity.com') {
    alert('CSMENT: відкрий сторінку steamcommunity.com/my/inventoryhistory і запусти скрипт там.\nOpen steamcommunity.com/my/inventoryhistory and run the script there.');
    return;
  }
  const open = document.getElementById('csment-export');
  if (open && !open.dataset.done) return;
  if (open) open.remove();

  const UK = /uk|ru/.test(navigator.language || '');
  const t = (uk, en) => (UK ? uk : en);
  const FIRST_DROPS = Date.UTC(2013, 7, 13) / 1000; // Arms Deal update: no drops before it
  const DAY = 86400;
  const PAUSE = 1200;                                // between pages, to be gentle with Steam
  const KINDS = { 'got an item drop': 'drop', 'earned a new rank and got a drop': 'rank' };
  // "Mission reward" is left out on purpose: those are Armory Pass purchases, not drops
  const TZ = new Date().getTimezoneOffset() * 60;   // Steam shows local time
  const MONTHS = 'janfebmaraprmayjunjulaugsepoctnovdec';

  /* ---------- progress window ---------- */
  const box = document.createElement('div');
  box.id = 'csment-export';
  box.style.cssText = 'position:fixed;right:24px;bottom:24px;z-index:99999;width:320px;padding:20px 22px;border-radius:18px;background:#1d1d1f;border:1px solid #2f5c4c;color:#f4f4f5;font:14px/1.45 Inter,Arial,sans-serif;box-shadow:0 18px 50px rgba(0,0,0,.6)';
  const line = (css) => { const el = document.createElement('div'); el.style.cssText = css; box.appendChild(el); return el; };
  const title = line('font-weight:700;font-size:16px;margin-bottom:6px');
  const count = line('font-weight:800;font-size:30px;line-height:1.2;color:#22d18b');
  const note = line('color:#b5b5ba;margin:4px 0 14px');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.style.cssText = 'border:0;border-radius:10px;padding:10px 16px;background:#22d18b;color:#0c1a14;font:700 14px Inter,Arial,sans-serif;cursor:pointer';
  btn.textContent = t('Зупинити і зберегти', 'Stop and save');
  box.appendChild(btn);
  document.body.appendChild(box);
  title.textContent = t('CSMENT читає твої дропи', 'CSMENT is reading your drops');

  let stopped = false;
  const stop = new AbortController();
  btn.onclick = () => { stopped = true; stop.abort(); note.textContent = t('Зупиняю…', 'Stopping…'); };

  /* ---------- helpers ---------- */
// One timer per pause, not a chain of short ones: browsers slow those down in a hidden tab
  const sleep = (ms) => new Promise((r) => {
    if (stopped) return r();
    setTimeout(r, ms);
    stop.signal.addEventListener('abort', r, { once: true });
  });

  // "24 Dec, 2026" + "3:49pm" -> {day: "2026-12-24", unix}
  function parseDate(date, time) {
    const d = date.match(/(\d{1,2})\s+([a-z]{3})[a-z]*,?\s+(\d{4})/i) || (date.match(/([a-z]{3})[a-z]*\s+(\d{1,2}),?\s+(\d{4})/i) || []).map((x, i, a) => [a[0], a[2], a[1], a[3]][i]);
    if (!d || !d.length) return null;
    const month = MONTHS.indexOf(d[2].toLowerCase()) / 3;
    if (month < 0 || month % 1) return null;
    const c = time.match(/(\d{1,2}):(\d{2})\s*(am|pm)?/i);
    let hour = c ? +c[1] : 0;
    if (c && c[3]) hour = (hour % 12) + (/pm/i.test(c[3]) ? 12 : 0);
    const ms = Date.UTC(+d[3], month, +d[1], hour, c ? +c[2] : 0);
    return { day: new Date(ms).toISOString().slice(0, 10), unix: ms / 1000 };
  }

  const PATH = /\/inventoryhistory\/?$/.test(location.pathname) ? location.pathname : '/my/inventoryhistory/';
  const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  const drops = new Map();
  let oldest = Infinity;   // oldest event seen, drops or not

  function readPage(data) {
    const doc = new DOMParser().parseFromString(data.html || '', 'text/html');
    const info = (data.descriptions || {})[730] || {};
    const rows = doc.querySelectorAll('.tradehistoryrow');
    let newest = -Infinity, lowest = Infinity;
    rows.forEach((row) => {
      const timeEl = row.querySelector('.tradehistory_timestamp');
      const time = text(timeEl);
      const when = parseDate(text(row.querySelector('.tradehistory_date')).replace(time, ''), time);
      if (!when) return;
      oldest = Math.min(oldest, when.unix);
      lowest = Math.min(lowest, when.unix);
      newest = Math.max(newest, when.unix);
      const kind = KINDS[text(row.querySelector('.tradehistory_event_description')).toLowerCase().replace(/[.!]$/, '')];
      if (!kind) return;
      const same = {};
      row.querySelectorAll('.history_item[data-appid="730"]').forEach((item) => {
        const d = info[item.dataset.classid + '_' + (item.dataset.instanceid || 0)];
        const name = d && (d.market_hash_name || d.name);
        if (!name) return;
        same[name] = (same[name] || 0) + 1;
        drops.set(when.unix + '|' + name + '|' + same[name], [when.day, name, kind]);
      });
    });
    return { rows: rows.length, span: newest - lowest };
  }

  // a week gives several items, so say what the number is made of
  function kinds() {
    const names = [...drops.values()].map((d) => d[1]);
    const cases = names.filter((n) => /( Case( \d)?| Terminal)$/.test(n)).length;
    const skins = names.filter((n) => /\((Factory New|Minimal Wear|Field-Tested|Well-Worn|Battle-Scarred)\)$/.test(n)).length;
    return t(`предметів із дропу: кейси ${cases}, скіни ${skins}, графіті та інше ${names.length - cases - skins}`, `dropped items: cases ${cases}, skins ${skins}, graffiti and other ${names.length - cases - skins}`);
  }

  async function request(cursor) {
    const q = new URLSearchParams({ ajax: 1, l: 'english', sessionid: window.g_sessionID || '' });
    q.append('cursor[time]', cursor.time);
    q.append('cursor[time_frac]', cursor.time_frac || 0);
    q.append('cursor[s]', cursor.s || 0);
    q.append('app[]', 730);
    for (let tries = 0; tries < 8 && !stopped; tries++) {
      let status = 0;
      try {
        const r = await fetch(PATH + '?' + q, { credentials: 'same-origin', signal: AbortSignal.any([stop.signal, AbortSignal.timeout(30000)]) });
        status = r.status;
        if (r.ok) {
          const data = await r.json().catch(() => null);
          if (data && data.success) return data;
          if (!data && tries > 1 && /\/login/.test(r.url)) throw new Error('login');
        }
      } catch (e) {
        if (e.message === 'login') throw e;
      }
      // 500 is how Steam says "nothing here": after two of them look further back
      if (status === 500 && tries) return { success: true, html: '' };
      const wait = status === 429 ? [20, 30, 45, 60, 90, 120, 180, 240][tries] : status === 500 ? 1.5 : 4 * (tries + 1);
      note.textContent = status === 429
        ? t(`Steam просить паузу, чекаю ${wait} с. Не закривай вкладку.`, `Steam asked for a break, waiting ${wait} s. Keep this tab open.`)
        : t('Steam не відповів, пробую ще раз…', 'Steam did not answer, trying again…');
      await sleep(wait * 1000);
    }
    return null;
  }

  /* ---------- walk the history from today back to 2013 ---------- */
  const langCookie = (document.cookie.match(/(?:^|; )Steam_Language=([^;]*)/) || [])[1];
  let cursor = { time: Math.floor(Date.now() / 1000) + DAY };
  const HOUR = 3600;
  const START = cursor;
  const asked = new Set();
  const key = (c) => [c.time, c.time_frac || 0, c.s || 0].join();
  let events = 0, jump = 1, complete = true, problem = '';

  // continue where the last run on this account stopped (kept for a day)
  const SAVED = 'csment-drops-' + [...PATH.toLowerCase()].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  try {
    // "/my/" does not say whose history it is, so nothing is kept there
    const old = PATH.startsWith('/my/') ? null : JSON.parse(localStorage.getItem(SAVED));
    if (old && Date.now() - old.at < DAY * 1000) {
      old.drops.forEach(([k, d]) => drops.set(k, d));
      old.asked.forEach((k) => asked.add(k));
      ({ cursor, events, jump } = old);
      oldest = old.oldest || Infinity;   // JSON has no Infinity
    }
  } catch (e) { /* nothing saved */ }
  const remember = () => {
    if (PATH.startsWith('/my/')) return;
    try { localStorage.setItem(SAVED, JSON.stringify({ at: Date.now(), drops: [...drops], asked: [...asked], cursor, oldest, events, jump })); } catch (e) { /* storage is full or off */ }
  };
  const pageTitle = document.title;
  const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
  addEventListener('beforeunload', warn);
  try {
    while (!stopped && cursor.time > FIRST_DROPS) {
      asked.add(key(cursor));
      const data = await request(cursor);
      if (stopped) break;
      if (!data) { complete = false; problem = t('Steam перестав відповідати.', 'Steam stopped answering.'); break; }
      const before = oldest;
      const page = readPage(data);
      events += page.rows;
      count.textContent = drops.size;
      // days with mass listings or storage unit moves take many pages: show that it is not stuck
      note.textContent = kinds() + t('. Дійшли до ', '. Back to ') + new Date(Math.min(oldest, cursor.time) * 1000).toISOString().slice(0, 10).split('-').reverse().join('.')
        + t(`, прочитано подій: ${events}`, `, events read: ${events}`);

      // Where to look next, best option first. Steam's own cursor can skip events when it leaves
      // a busy day, so it is used only inside such days; elsewhere we ask by time.
      const own = data.cursor && data.cursor.time ? data.cursor : null;
      const next = [];
      if (cursor.s && page.span > HOUR) next.push({ time: cursor.time + 1 });
      if (own && page.span > 120 && own.time + 1 < cursor.time) next.push({ time: own.time + 1 });
      if (own) next.push(own);
      // No cursor means the end, but Steam also loses it halfway: look further back to be sure
      else if (oldest < before) next.push({ time: Math.min(cursor.time - 1800, oldest + TZ + 7200) });
      const go = next.find((c) => !asked.has(key(c)));
      if (go) {
        cursor = go;
        jump = 1;
      } else {
        cursor = { time: Math.min(cursor.time, own ? own.time : Infinity) - HOUR * jump };
        jump *= 4;
      }
      remember();
      document.title = `${drops.size} · CSMENT`;
      await sleep(PAUSE);
    }
    // reached 2013 on empty answers only because Steam is down? The newest page tells
    if (!stopped && !((await request(START)) || {}).html) { complete = false; problem = t('Steam перестав відповідати.', 'Steam stopped answering.'); }
  } catch (e) {
    complete = false;
    problem = e.message === 'login' ? t('Увійди у свій акаунт Steam і запусти скрипт ще раз.', 'Sign in to Steam and run the script again.') : String(e.message || e);
  }
  if (stopped) complete = false;
  removeEventListener('beforeunload', warn);
  box.dataset.done = '1';
  if (complete) try { localStorage.removeItem(SAVED); } catch (e) { /* off */ }
  document.title = (complete ? '✓ ' + t('Готово', 'Done') + ' · CSMENT · ' : '') + pageTitle;
  // requests above ask Steam for English item names: put the site language back
  if (langCookie) document.cookie = `Steam_Language=${langCookie}; path=/; max-age=31536000; secure`;

  /* ---------- save the file ---------- */
  const list = [...drops.values()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  function save() {
    const file = { app: 'csment-drops', v: 1, exported: new Date().toISOString().slice(0, 10), complete, drops: list };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: 'application/json' }));
    a.download = 'csment-drops.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  // two short notes, so that you hear it from another tab
  function chime() {
    try {
      const au = new AudioContext();
      [660, 880].forEach((hz, i) => {
        const o = au.createOscillator(), g = au.createGain(), at = au.currentTime + i * 0.18;
        o.frequency.value = hz;
        g.gain.setValueAtTime(0.12, at);
        g.gain.exponentialRampToValueAtTime(0.001, at + 0.35);
        o.connect(g).connect(au.destination);
        o.start(at); o.stop(at + 0.36);
      });
    } catch (e) { /* no sound */ }
  }
  count.textContent = list.length;
  if (!list.length) {
    title.textContent = t('Дропів не знайдено', 'No drops found');
    note.textContent = problem || t('В історії цього акаунта немає дропів CS2.', 'This account has no CS2 drops in its history.');
    btn.textContent = t('Закрити', 'Close');
    btn.onclick = () => box.remove();
    return;
  }
  save();
  if (complete) chime();
  title.textContent = complete ? t('Готово!', 'Done!') : t('Збережено не всю історію', 'Saved part of the history');
  note.textContent = (problem ? problem + ' ' : '') + (complete ? '' : t('Щоб дочитати решту, натисни закладку ще раз. ', 'Click the bookmark again to read the rest. ')) + t('Файл csment-drops.json у завантаженнях. Перетягни його на сторінку CSMENT.', 'csment-drops.json is in your downloads. Drop it onto the CSMENT page.');
  btn.textContent = t('Зберегти ще раз', 'Save again');
  btn.onclick = save;
})();
