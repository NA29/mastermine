// While a new version spreads over Cloudflare's servers, one of them can hand out a page and another not yet, or no longer,
// know its files. Then nothing would ever appear. Try again shortly; main.tsx clears the count once the game runs.
addEventListener('error', function (e) {
  var t = e.target, key = 'mastermine.tries', n;
  if (!t || !(t.tagName === 'SCRIPT' || (t.tagName === 'LINK' && t.rel === 'stylesheet'))) return;
  try { n = +(sessionStorage.getItem(key) || 0) + 1; sessionStorage.setItem(key, n); } catch (x) { return; }
  if (n <= 6) setTimeout(function () { location.reload(); }, n * 1000);
}, true);
