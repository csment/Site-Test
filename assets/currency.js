/* Currency switch ($ / ₴) for price pages. Prices are stored in USD; ₴ uses the rate
   from the page's #uah input (default 45, Martyn 2026-12-17). Choice is remembered. */
(function () {
  var KEY = 'csment-cur';
  var cur = 'usd';
  try { cur = localStorage.getItem(KEY) === 'uah' ? 'uah' : 'usd'; } catch (e) {}
  window.CUR = cur;
  window.RATE = function () { var el = document.getElementById('uah'); return (el && +el.value) || 45; };
  // money: 2 decimals always (site rule); dp lets chart axes drop decimals in ₴
  window.M = function (v, dp) {
    if (dp == null) dp = 2;
    if (window.CUR === 'uah') return (v * window.RATE()).toLocaleString('uk-UA', { minimumFractionDigits: dp, maximumFractionDigits: dp }) + ' ₴';
    return '$' + v.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  };
  document.addEventListener('DOMContentLoaded', function () {
    var y = null;
    try { y = sessionStorage.getItem('csment-cur-y'); sessionStorage.setItem('csment-cur-y', ''); } catch (e) {}
    if (y) setTimeout(function () { scrollTo(0, +y); }, 400);
    document.querySelectorAll('.cur-sw button').forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.cur === window.CUR ? 'true' : 'false');
      b.addEventListener('click', function () {
        if (b.dataset.cur === window.CUR) return;
        try { localStorage.setItem(KEY, b.dataset.cur); sessionStorage.setItem('csment-cur-y', String(scrollY)); } catch (e) {}
        location.reload();
      });
    });
  });
})();
