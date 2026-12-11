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

  /* ---------- consent ---------- */
  var KEY = 'csment-consent';
  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function apply(v) {
    var g = v === 'granted' ? 'granted' : 'denied';
    gt('consent', 'update', { analytics_storage: g, ad_storage: g, ad_user_data: g, ad_personalization: g });
  }
  function choose(v) {
    try { localStorage.setItem(KEY, v); } catch (e) {}
    apply(v);
    var b = document.querySelector('.cs-consent'); if (b) b.remove();
  }
  function showBanner() {
    if (document.querySelector('.cs-consent')) return;
    var d = document.createElement('div');
    d.className = 'cs-consent'; d.setAttribute('role', 'dialog');
    d.setAttribute('aria-label', T('Файли cookie', 'Cookies'));
    d.innerHTML = '<p>' + T(
      'Ми використовуємо cookie Google Analytics, щоб рахувати відвідування і бачити, які інструменти корисні. Реєстрації немає, і ми не знаємо, хто саме заходить. <a href="' + ROOT + 'privacy/">Докладніше</a>',
      'We use Google Analytics cookies to count visits and see which tools are useful. There is no sign-up and we don\'t know who you are. <a href="' + ROOT + 'privacy/?lang=en">Learn more</a>'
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

  function init() {
    if (!saved()) showBanner();
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('[data-consent-open]');
      if (a) { e.preventDefault(); showBanner(); }
    });
    initAds();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
