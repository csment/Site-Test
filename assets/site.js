/* CSMENT shared site script: cookie consent banner (Google Consent Mode v2) and ad slots.
   Load with <script src=".../assets/site.js" data-root="../" defer></script>; data-root points to the site root.

   Consent: the defaults are set inline in <head> before the Google tag (denied for EEA/UK/CH,
   granted elsewhere). This file shows the banner until the visitor chooses, stores the choice
   in localStorage "csment-consent" ("granted" | "denied") and sends gtag('consent','update').
   Any element with [data-consent-open] reopens the banner.

   Ad slots: <aside class="pl-box" data-place="home-banner"></aside>. Content comes from
   data/placements.json ({"slots":{"home-banner":{...}}}); without an entry the slot is hidden; {"house": true} shows the 'your ad here' block.
   Each slot sends GA4 events banner_view (once per page view, >=50% visible for 1 s) and
   banner_click, with parameters banner_slot and banner_campaign. */
(function () {
  var me = document.currentScript;
  var ROOT = (me && me.getAttribute('data-root')) || './';
  function en() {
    if (typeof window.EN === 'boolean') return window.EN;
    try { return localStorage.getItem('csment-lang') === 'en'; } catch (e) { return false; }
  }
  function T(uk, eng) { return en() ? eng : uk; }
  function gt() { if (typeof window.gtag === 'function') window.gtag.apply(null, arguments); }

  var css = ''
    + '.cs-consent{position:fixed;left:16px;right:16px;bottom:16px;z-index:9999;max-width:560px;margin-left:auto;'
    + 'background:#1d1d1f;color:#f4f4f5;border:1px solid rgba(54,227,178,.3);border-radius:18px;padding:18px 20px;'
    + 'box-shadow:0 18px 50px rgba(0,0,0,.55);font:14px/1.5 Inter,system-ui,-apple-system,"Segoe UI",sans-serif}'
    + '.cs-consent p{margin:0 0 14px;color:rgba(255,255,255,.78)}'
    + '.cs-consent a{color:#36e3b2}'
    + '.cs-consent .b{display:flex;gap:10px;flex-wrap:wrap}'
    + '.cs-consent button{height:42px;padding:0 18px;border-radius:12px;font:700 14px Inter,system-ui,sans-serif;cursor:pointer;border:1px solid rgba(255,255,255,.14);background:#2b2b2e;color:#f4f4f5}'
    + '.cs-consent button.ok{background:#0f3a31;border-color:rgba(54,227,178,.45);color:#36e3b2}'
    + '.cs-consent button:focus-visible{outline:2px solid #36e3b2;outline-offset:2px}'
    + '.pl-box{display:block;position:relative;border-radius:22px;overflow:hidden;border:1px solid rgba(255,255,255,.08);background:#1d1d1f}'
    + '.pl-box:empty{display:none}'
    + '.pl-box .pl-mark{position:absolute;top:8px;right:10px;z-index:1;font:600 11px Inter,system-ui,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:rgba(255,255,255,.55);background:rgba(0,0,0,.45);padding:2px 7px;border-radius:6px}'
    + '.pl-box a.pl-img{display:block}'
    + '.pl-box a.pl-img img{display:block;width:100%;height:auto}'
    + '.pl-house{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;padding:20px 24px;text-decoration:none;color:#f4f4f5;'
    + 'background:linear-gradient(90deg,rgba(34,209,139,.10),transparent 60%)}'
    + '.pl-house b{font:700 1.05rem Inter,system-ui,sans-serif;display:block}'
    + '.pl-house span{color:rgba(255,255,255,.6);font-size:.9rem}'
    + '.pl-house i{font-style:normal;height:40px;display:inline-flex;align-items:center;padding:0 16px;border-radius:12px;background:#0f3a31;color:#36e3b2;font-weight:700;font-size:.9rem;border:1px solid rgba(54,227,178,.3)}'
    + '.pl-house:hover i{border-color:rgba(54,227,178,.7)}'
    + '@media (max-width:520px){.cs-consent{left:10px;right:10px;bottom:10px}.cs-consent button{flex:1}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);


  /* ---------- site footer ---------- */
  var fcss = ''
    + '.sf{position:relative;overflow:hidden;display:grid;gap:26px;justify-content:stretch;max-width:none;width:100%;box-sizing:border-box;margin:0;padding:32px 36px 22px;border-radius:22px;border:1px solid rgba(255,255,255,.08);'
    + 'background:linear-gradient(180deg,#252528,#1d1d1f);color:#f4f4f5;font:15px/1.5 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;text-align:left}'
    + '.sf .sf-wm{position:absolute;right:-10px;bottom:-40px;font:400 190px/1 "Bebas Neue",Oswald,"Arial Narrow",Impact,sans-serif;color:rgba(255,255,255,.03);pointer-events:none;user-select:none;white-space:nowrap}'
    + '.sf .sf-cols{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr) minmax(0,1.3fr);gap:28px;position:relative}'
    + '.sf .sf-logo{font:400 2.9rem/1 "Bebas Neue",Oswald,"Arial Narrow",Impact,sans-serif;letter-spacing:.02em}'
    + '.sf p{margin:0;color:rgba(255,255,255,.72);max-width:34ch}'
    + '.sf .sf-tl{margin-top:8px}'
    + '.sf h3{margin:0 0 12px;font-size:.9rem;color:rgba(255,255,255,.55);font-weight:600}'
    + '.sf ul{list-style:none;margin:0;padding:0;display:grid;gap:9px}'
    + '.sf ul a{color:#f4f4f5;text-decoration:none;font-weight:500}'
    + '.sf ul a:hover{color:#36e3b2}'
    + '.sf .sf-soc{display:flex;gap:8px;margin-top:16px}'
    + '.sf .sf-ico{width:48px;height:48px;border-radius:14px;background:#0f3a31;border:1px solid rgba(54,227,178,.25);display:inline-flex;align-items:center;justify-content:center;color:#36e3b2}'
    + '.sf .sf-ico svg{width:22px;height:22px}'
    + '.sf .sf-ico:hover,.sf .sf-mail:hover{border-color:rgba(54,227,178,.6)}'
    + '.sf .sf-mail{display:inline-flex;align-items:center;gap:10px;min-height:48px;padding:0 18px;margin-top:14px;border-radius:14px;background:#0f3a31;border:1px solid rgba(54,227,178,.3);color:#36e3b2;font-weight:700;text-decoration:none;max-width:100%;overflow-wrap:anywhere}'
    + '.sf .sf-mail+.sf-mail{margin-top:10px}.sf h3+.sf-mail{margin-top:2px}'
    + '.sf .sf-mail svg{width:20px;height:20px;flex:none}'
    + '.sf .sf-legal{position:relative;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;border-top:1px solid rgba(255,255,255,.08);padding-top:18px;font-size:.82rem;color:rgba(255,255,255,.48)}'
    + '.sf .sf-legal p{flex:0 0 100%;max-width:none;margin:0;font-size:inherit;line-height:1.55;color:inherit}'
    + '.sf .sf-legal a{color:rgba(255,255,255,.72);text-decoration:none}'
    + '.sf .sf-legal a:hover{color:#36e3b2}'
    + '.sf a:focus-visible{outline:2px solid #36e3b2;outline-offset:2px}'
    + '@media (max-width:900px){.sf .sf-cols{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.sf .sf-cols>:first-child{grid-column:1/-1}}'
    + '@media (max-width:560px){.sf{padding:26px 22px 18px}.sf .sf-cols{grid-template-columns:minmax(0,1fr)}.sf .sf-mail{font-size:.92rem;padding:0 14px}}';
  var fl = document.createElement('link'); fl.rel = 'stylesheet'; fl.href = 'https://fonts.googleapis.com/css2?family=Bebas+Neue&text=CSMENTG&display=swap'; document.head.appendChild(fl);
  var fst = document.createElement('style'); fst.textContent = fcss; document.head.appendChild(fst);
  var MAIL = 'csment.business@gmail.com';
  var ICONS = '<a class="sf-ico" href="https://t.me/csmentgg" target="_blank" rel="noopener" aria-label="Telegram"><svg viewBox="277 18 37 32" fill="currentColor" aria-hidden="true"><path d="M310.266 19.6447C310.266 19.6447 313.569 18.359 313.293 21.4847C313.2 22.7732 312.376 27.2802 311.731 32.1529L309.531 46.591C309.531 46.591 309.349 48.7066 307.697 49.0752C306.046 49.4409 303.57 47.7866 303.111 47.4209C302.746 47.1452 296.233 43.004 293.94 40.9812C293.296 40.4297 292.561 39.3269 294.03 38.0384L303.66 28.8416C304.763 27.7387 305.863 25.1645 301.277 28.2902L288.434 37.0284C288.434 37.0284 286.968 37.9484 284.214 37.1184L278.258 35.2813C278.258 35.2813 276.055 33.9028 279.817 32.5214C288.988 28.1973 300.27 23.7832 310.268 19.6447H310.266Z"/></svg></a><a class="sf-ico" href="https://x.com/csmentgg" target="_blank" rel="noopener" aria-label="X (Twitter)"><svg viewBox="358 18 34 32" fill="currentColor" aria-hidden="true"><path d="M384.071 19.6816H388.908L378.341 31.8116L390.773 48.3178H381.039L373.414 38.3069L364.69 48.3178H359.85L371.154 35.3434L359.227 19.6816H369.209L376.1 28.832L384.071 19.6816ZM382.374 45.4101H385.054L367.752 22.4366H364.876L382.374 45.4101Z"/></svg></a><a class="sf-ico" href="https://www.youtube.com/@CSMENT" target="_blank" rel="noopener" aria-label="YouTube"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.2 3.6-6.2 3.6Z"/></svg></a>';
  function renderFooter(el) {
    el.className = (el.className ? el.className + ' ' : '') + 'sf';
    el.innerHTML = '<div class="sf-wm" aria-hidden="true">CSMENTGG</div><div class="sf-cols">'
      + '<div><div class="sf-logo">CSMENT</div><p class="sf-tl">' + T('Ваш гід у світ інвестицій Steam', 'Your guide to Steam investing') + '</p>'
      + '<div class="sf-soc">' + ICONS + '</div></div>'
      + '<div><h3>' + T('Інструменти', 'Tools') + '</h3><ul><li><a href="' + ROOT + 'tools/weekly-drop/">Weekly Drop</a></li><li><a href="' + ROOT + 'recap-2026/">CS2 Recap 2026</a> <span style="color:rgba(255,255,255,.48)">' + T('скоро', 'coming soon') + '</span></li><li><a href="' + ROOT + 'methodology/' + (en() ? '?lang=en' : '') + '">' + T('Як ми рахуємо', 'Methodology') + '</a></li><li><a href="' + ROOT + 'about/' + (en() ? '?lang=en' : '') + '">' + T('Про CSMENT', 'About CSMENT') + '</a></li></ul></div>'
      + '<div><h3>' + T('Співпраця та реклама', 'Partnerships and ads') + '</h3>'
      + '<a class="sf-mail" href="mailto:' + MAIL + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></svg>' + MAIL + '</a>'
      + '<a class="sf-mail sf-tgm" href="https://t.me/martin_csment" target="_blank" rel="noopener"><svg viewBox="277 18 37 32" fill="currentColor" aria-hidden="true"><path d="M310.266 19.6447C310.266 19.6447 313.569 18.359 313.293 21.4847C313.2 22.7732 312.376 27.2802 311.731 32.1529L309.531 46.591C309.531 46.591 309.349 48.7066 307.697 49.0752C306.046 49.4409 303.57 47.7866 303.111 47.4209C302.746 47.1452 296.233 43.004 293.94 40.9812C293.296 40.4297 292.561 39.3269 294.03 38.0384L303.66 28.8416C304.763 27.7387 305.863 25.1645 301.277 28.2902L288.434 37.0284C288.434 37.0284 286.968 37.9484 284.214 37.1184L278.258 35.2813C278.258 35.2813 276.055 33.9028 279.817 32.5214C288.988 28.1973 300.27 23.7832 310.268 19.6447H310.266Z"/></svg>@martin_csment</a></div>'
      + '</div><div class="sf-legal"><p>' + T('Усі кейси, предмети та їхні зображення належать Valve Corporation; CSMENT не повʼязаний з Valve. Цифри є оцінками, а не фінансовою порадою: минулі результати не гарантують майбутніх. Ціни: Steam Market, дані Steam Data API.', 'All cases, items and their images are the property of Valve Corporation; CSMENT is not affiliated with Valve. The numbers are estimates, not financial advice: past performance does not guarantee future results. Prices: Steam Market, data by Steam Data API.') + '</p><span>© 2026 CSMENT</span>'
      + '<span><a href="' + ROOT + 'privacy/' + (en() ? '?lang=en' : '') + '">' + T('Конфіденційність', 'Privacy') + '</a> · <a href="#" data-consent-open>' + T('Cookie', 'Cookies') + '</a></span></div>';
  }

  /* ---------- consent ---------- */
  var KEY = 'csment-consent';
  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function apply(v) {
    var g = v === 'granted' ? 'granted' : 'denied';
    gt('consent', 'update', { analytics_storage: g, ad_storage: g, ad_user_data: g, ad_personalization: g });
  }
  // "Decline" also removes the Google Analytics cookies that were set before the choice
  function dropGa() {
    var h = location.hostname, past = '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    document.cookie.split(';').forEach(function (c) {
      var n = c.split('=')[0].trim();
      if (!/^_ga(_|$)/.test(n)) return;
      document.cookie = n + past;
      document.cookie = n + past + '; domain=' + h;
      document.cookie = n + past + '; domain=.' + h;
    });
  }
  function choose(v) {
    try { localStorage.setItem(KEY, v); } catch (e) {}
    apply(v);
    if (v === 'denied') dropGa();
    var b = document.querySelector('.cs-consent'); if (b) b.remove();
  }
  function showBanner() {
    if (document.querySelector('.cs-consent')) return;
    var d = document.createElement('div');
    d.className = 'cs-consent'; d.setAttribute('role', 'dialog');
    d.setAttribute('aria-label', T('Файли cookie', 'Cookies'));
    d.innerHTML = '<p>' + T(
      'Ми використовуємо cookie Google Analytics, щоб рахувати відвідування і розуміти нашу аудиторію: країна, пристрій, вік та інтереси, лише загальними цифрами. Хто саме заходить, ми не бачимо. Якщо відхилите, сайт працюватиме так само. <a href="' + ROOT + 'privacy/">Докладніше</a>',
      'We use Google Analytics cookies to count visits and understand our audience: country, device, age and interests, as overall numbers only. We can\'t see who you are. If you decline, the site works just the same. <a href="' + ROOT + 'privacy/?lang=en">Learn more</a>'
    ) + '</p><div class="b"><button type="button" class="ok">' + T('Прийняти', 'Accept') + '</button><button type="button" class="no">' + T('Відхилити', 'Decline') + '</button></div>';
    d.querySelector('.ok').addEventListener('click', function () { choose('granted'); });
    d.querySelector('.no').addEventListener('click', function () { choose('denied'); });
    document.body.appendChild(d);
  }

  /* ---------- ad slots ---------- */
  function utm(url, slot, camp) {
    try {
      var u = new URL(url, location.href);
      if (u.origin === location.origin) return u.toString();
      if (!u.searchParams.has('utm_source')) {
        u.searchParams.set('utm_source', 'csment');
        u.searchParams.set('utm_medium', 'banner');
        u.searchParams.set('utm_campaign', camp || slot);
      }
      return u.toString();
    } catch (e) { return url; }
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function render(el, ad) {
    var slot = el.getAttribute('data-place');
    var camp, html;
    if (ad && ad.url && (ad.img || ad.img_mobile)) {
      camp = ad.campaign || 'unnamed';
      var alt = en() ? (ad.alt_en || ad.alt || '') : (ad.alt || ad.alt_en || '');
      var src = ROOT + (ad.img || ad.img_mobile), srcM = ROOT + (ad.img_mobile || ad.img);
      html = '<span class="pl-mark">' + T('Реклама', 'Ad') + '</span>'
        + '<a class="pl-img" href="' + esc(utm(ad.url, slot, camp)) + '" target="_blank" rel="noopener sponsored">'
        + '<picture><source media="(max-width:640px)" srcset="' + esc(srcM) + '"><img src="' + esc(src) + '" alt="' + esc(alt) + '" loading="lazy"></picture></a>';
    } else {
      camp = 'house';
      html = '<a class="pl-house" href="https://t.me/csmentgg" target="_blank" rel="noopener">'
        + '<div><b>' + T('Тут може бути ваша реклама', 'Your ad could be here') + '</b><span>'
        + T('Аудиторія CSMENT: гравці і трейдери CS2. Пишіть нам у Telegram.', 'The CSMENT audience: CS2 players and traders. Message us on Telegram.')
        + '</span></div><i>' + T('Написати', 'Contact us') + '</i></a>';
    }
    el.innerHTML = html;
    var p = { banner_slot: slot, banner_campaign: camp };
    el.addEventListener('click', function (e) { if (e.target.closest('a')) gt('event', 'banner_click', p); });
    if (!('IntersectionObserver' in window)) { gt('event', 'banner_view', p); return; }
    var timer = null, done = false;
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (x) {
        if (done) return;
        if (x.isIntersecting && x.intersectionRatio >= 0.5) {
          if (!timer) timer = setTimeout(function () { done = true; io.disconnect(); gt('event', 'banner_view', p); }, 1000);
        } else if (timer) { clearTimeout(timer); timer = null; }
      });
    }, { threshold: [0, 0.5, 1] });
    io.observe(el);
  }
  function initAds() {
    var els = document.querySelectorAll('.pl-box[data-place]');
    if (!els.length) return;
    fetch(ROOT + 'data/placements.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : {}; })
      .catch(function () { return {}; })
      .then(function (cfg) {
        var slots = (cfg && cfg.slots) || {};
        els.forEach(function (el) {
          var ad = slots[el.getAttribute('data-place')];
          if (!ad || ad.off) { el.remove(); return; } // no entry = hidden; {"house": true} = 'your ad here' block
          render(el, ad);
        });
      });
  }

  // header menu: tap/click toggles (hover/focus still open it on desktop)
  function initNav() {
    document.querySelectorAll('.snav .dd-b').forEach(function (b) {
      var dd = b.parentNode;
      b.addEventListener('click', function (e) { e.stopPropagation(); var o = dd.classList.toggle('open'); b.setAttribute('aria-expanded', o ? 'true' : 'false'); if (!o) b.blur(); });
    });
    document.addEventListener('click', function (e) { document.querySelectorAll('.snav .dd.open').forEach(function (dd) { if (!dd.contains(e.target)) { dd.classList.remove('open'); dd.querySelector('.dd-b').setAttribute('aria-expanded', 'false'); } }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') document.querySelectorAll('.snav .dd.open').forEach(function (dd) { dd.classList.remove('open'); var b = dd.querySelector('.dd-b'); b.setAttribute('aria-expanded', 'false'); b.focus(); }); });
  }
  function init() {
    initNav();
    document.querySelectorAll('[data-site-footer]').forEach(renderFooter);
    if (!saved()) showBanner();
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('[data-consent-open]');
      if (a) { e.preventDefault(); showBanner(); }
    });
    initAds();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
