(function () {
  'use strict';
  var MAIN = ['leanovaopexsolutions.com', 'www.leanovaopexsolutions.com'];
  var WORKSPACE = ['sales','inventory','store'].map(function (name) { return name + '.leanovaopexsolutions.com'; });
  var HOSTS = MAIN.concat(WORKSPACE);
  var CONTACT = ['/contact.html','/contact'];
  var EXAMPLES = ['/sales.html','/inventory.html','/store.html'];
  var TARGET = 'https://sales.leanovaopexsolutions.com/contact.html';
  var TOPICS = ['hospital','inventory','sales','store','procurement','voice','lean','automation','foundry','diagnostic','service'];
  var MODES = ['#experts','#project','#review','#asf'];
  var CHANNELS = ['google','bing','linkedin','meta','facebook','instagram'];
  function knownUrl(input) {
    var url;
    try { url = new URL(input, location.href); } catch (_) { return null; }
    return url.protocol === 'https:' && HOSTS.includes(url.hostname) && !url.port &&
      !url.username && !url.password ? url : null;
  }
  function destination(url) {
    if (!CONTACT.includes(url.pathname)) return null;
    if (!MAIN.includes(url.hostname) && !MAIN.includes(location.hostname) && url.hostname !== location.hostname) return null;
    var query = new URLSearchParams();
    var topic = url.searchParams.get('solution');
    if (TOPICS.includes(topic)) query.set('solution', topic);
    var organicKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];
    var page = new URL(location.href);
    // One complete tuple must come from a single location. Explicit incomplete
    // or duplicate tags on a link never borrow values from its landing page.
    var tagged = organicKeys.some(function (key) { return url.searchParams.has(key); }) ? url : page;
    var campaign = globalThis.leanovaOrganicPost?.(tagged.search);
    if (campaign) {
      campaign.forEach(function (value, key) { query.set(key, value); });
    } else {
      var candidates = url.searchParams.has('utm_source') ? url.searchParams : page.searchParams;
      var channels = candidates.getAll('utm_source');
      var channel = channels.length === 1 ? channels[0].toLowerCase() : '';
      if (CHANNELS.includes(channel)) query.set('utm_source', channel);
    }
    var target = MAIN.includes(url.hostname) ? TARGET : url.origin + '/contact.html';
    return target + (query.size ? '?' + query.toString() : '') + (MODES.includes(url.hash) ? url.hash : '');
  }
  if (!HOSTS.includes(location.hostname)) return;
  // This parser-blocking script runs in the head, before any enquiry fields exist.
  // Never schedule a later redirect that could discard a visitor's typed draft.
  var here = knownUrl(location.href);
  if (!here) return;
  if (CONTACT.includes(here.pathname)) {
    if (MAIN.includes(here.hostname)) location.replace(destination(here));
    return;
  }
  function rewrite(link) {
    var url = knownUrl(link.href);
    if (!url) return;
    var target = destination(url);
    // Keep a bounded post hint on plain workspace entry links, so a visitor can
    // try the example first and still carry the same hint into their enquiry.
    // Never rewrite sample record links, external URLs, or links with their own query.
    if (!target && (EXAMPLES.includes(url.pathname) || (WORKSPACE.includes(url.hostname) && url.pathname === '/')) && !url.search) {
      var campaign = globalThis.leanovaOrganicPost?.(here.search);
      if (campaign) { url.search = campaign.toString(); target = url.href; }
    }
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
