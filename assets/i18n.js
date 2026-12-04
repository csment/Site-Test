/* CSMENT site language: Ukrainian (default) or English.
   Pick order: ?lang=en|uk in the URL, then the saved choice, then Ukrainian.
   Static text: the element holds the Ukrainian text and data-en="..." holds the English
   (applied as HTML). data-en-aria / data-en-title / data-en-content swap those attributes.
   Scripts use T('укр', 'eng') and LOC for number formatting. */
(function () {
  var q = null, saved = null;
  try { q = new URLSearchParams(location.search).get('lang'); } catch (e) {}
  try { saved = localStorage.getItem('csment-lang'); } catch (e) {}
  var l = (q || saved || 'uk') === 'en' ? 'en' : 'uk';
  if (q) { try { localStorage.setItem('csment-lang', l); } catch (e) {} }
  var EN = l === 'en';
  window.LANG = l; window.EN = EN; window.LOC = EN ? 'en-US' : 'uk-UA';
  window.T = function (uk, en) { return EN ? en : uk; };
  document.documentElement.lang = l;
  function apply() {
    if (EN) {
      document.querySelectorAll('[data-en]').forEach(function (el) { el.innerHTML = el.getAttribute('data-en'); });
      [['data-en-aria', 'aria-label'], ['data-en-title', 'title'], ['data-en-content', 'content']].forEach(function (p) {
        document.querySelectorAll('[' + p[0] + ']').forEach(function (el) { el.setAttribute(p[1], el.getAttribute(p[0])); });
      });
      var t = document.querySelector('meta[name="title-en"]');
      if (t) document.title = t.content;
    }
    document.querySelectorAll('.lang-sw button').forEach(function (b) {
      b.setAttribute('aria-pressed', b.dataset.lang === l ? 'true' : 'false');
      b.addEventListener('click', function () {
        if (b.dataset.lang === l) return;
        try { localStorage.setItem('csment-lang', b.dataset.lang); } catch (e) {}
        var u = new URL(location.href); u.searchParams.set('lang', b.dataset.lang); location.href = u.toString();
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', apply); else apply();
})();
