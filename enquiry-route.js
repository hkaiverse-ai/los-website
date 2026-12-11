(function () {
  'use strict';
  var MAIN = ['leanovaopexsolutions.com', 'www.leanovaopexsolutions.com'];
  var TARGET = 'https://sales.leanovaopexsolutions.com/contact.html';
  var TOPICS = ['hospital','inventory','sales','store','procurement','voice','lean','automation','foundry','diagnostic','service'];
  var MODES = ['#experts','#project','#review','#asf'];
  var CHANNELS = ['google','bing','linkedin','meta','facebook','instagram'];
  function destination(input) {
    var url;
    try { url = new URL(input, location.href); } catch (_) { return null; }
    if (url.protocol !== 'https:' || !MAIN.includes(url.hostname) || url.port ||
        url.username || url.password || !['/contact.html','/contact'].includes(url.pathname)) return null;
    var query = new URLSearchParams();
    var topic = url.searchParams.get('solution');
    if (TOPICS.includes(topic)) query.set('solution', topic);
    var channel = url.searchParams.get('utm_source');
    if (!channel) channel = new URL(location.href).searchParams.get('utm_source');
    if (channel && CHANNELS.includes(channel.toLowerCase())) query.set('utm_source', channel.toLowerCase());
    return TARGET + (query.size ? '?' + query.toString() : '') + (MODES.includes(url.hash) ? url.hash : '');
  }
  if (!MAIN.includes(location.hostname)) return;
  // This parser-blocking script runs in the head, before any enquiry fields exist.
  // Never schedule a later redirect that could discard a visitor's typed draft.
  var direct = destination(location.href);
  if (direct) { location.replace(direct); return; }
  function rewrite(link) {
    var target = destination(link.href);
    if (target) { link.href = target; link.removeAttribute('target'); link.referrerPolicy = 'no-referrer'; }
  }
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll('a[href]').forEach(rewrite);
  }, {once:true});
  // Catalogue/example links may be rendered after DOMContentLoaded. No observer,
  // preventDefault, custom navigation or new tab is needed for ordinary anchors.
  document.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('a[href]');
    if (link) rewrite(link);
  }, true);
})();
