/* Sign in (signin.html) and My account (account.html) for the Leanova website's own login.
   The account state comes from site.js (window.leanovaAccount). */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var page = (document.querySelector('main') || {}).dataset ? document.querySelector('main').dataset.page : '';
  var LOGO = {
    google: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>',
    microsoft: '<svg viewBox="0 0 21 21" aria-hidden="true"><path fill="#F25022" d="M1 1h9v9H1z"/><path fill="#7FBA00" d="M11 1h9v9h-9z"/><path fill="#00A4EF" d="M1 11h9v9H1z"/><path fill="#FFB900" d="M11 11h9v9h-9z"/></svg>',
    apple: '<svg viewBox="0 0 17 20" aria-hidden="true"><path fill="currentColor" d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8s2 .8 3.4.8c1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.7-1-2.7-4.1zM11.5 3c.7-.9 1.2-2 1.1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.1.1 2.3-.6 3-1.5z"/></svg>'
  };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function param(name) { var m = new RegExp('[?&]' + name + '=([^&#]*)').exec(location.search); return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : ''; }
  function show(id, text) { var el = $(id); if (!el) return; el.textContent = text; el.hidden = !text; }
  function post(url, body) {
    return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.error || 'Something went wrong. Please try again.'); return d; }); });
  }
  function idpButton(p, href, verb) {
    return '<a class="idp idp-' + p.key + '" href="' + esc(href) + '">' + (LOGO[p.key] || '') + '<span>' + verb + ' ' + esc(p.label) + '</span></a>';
  }
  var account = window.leanovaAccount || Promise.resolve(null);
  show('acct-error', param('error'));

  if (page === 'signin') {
    account.then(function (a) {
      if (a && a.user) { location.replace('account.html'); return; }
      var list = $('idp-list'), next = param('next');
      if (!a || !a.signIn || !a.signIn.length) { list.innerHTML = ''; $('acct-off').hidden = false; return; }
      var q = /^\/[^/\\]/.test(next) ? '?next=' + encodeURIComponent(next) : '';
      list.innerHTML = a.signIn.map(function (p) { return idpButton(p, '/auth/' + p.key + '/start' + q, 'Sign in with'); }).join('');
    });
  }

  if (page === 'account') {
    var connectedMsg = { google: 'Google', microsoft: 'Microsoft', apple: 'Apple' }[param('connected')];
    if (connectedMsg) show('acct-ok', connectedMsg + ' is now connected. You can sign in with it next time.');
    account.then(function (a) {
      if (!a || !a.user) { location.replace('signin.html' + (param('error') ? '?error=' + encodeURIComponent(param('error')) : '')); return; }
      $('acct-who').innerHTML = '<p class="acct-name">' + esc(a.user.name || 'Signed in') + '</p><p class="small muted">' + esc(a.user.email) + '</p>';
      $('acct-body').hidden = false;
      render(a);
    });
  }

  function render(a) {
    var rows = $('idp-rows'), connected = a.connected || [];
    rows.innerHTML = (a.signIn || []).map(function (p) {
      var on = connected.indexOf(p.key) >= 0;
      return '<li><span class="idp-name">' + (LOGO[p.key] || '') + esc(p.label) + '</span>' +
        (on ? '<span class="idp-state">Connected</span>' + (connected.length > 1 ? '<button class="btn btn-line btn-sm" type="button" data-off="' + p.key + '">Disconnect</button>' : '')
            : '<a class="btn btn-line btn-sm" href="/auth/' + p.key + '/start?link=1">Connect</a>') + '</li>';
    }).join('');
    Array.prototype.forEach.call(rows.querySelectorAll('[data-off]'), function (b) {
      b.addEventListener('click', function () {
        b.disabled = true;
        post('/api/auth/disconnect', { provider: b.getAttribute('data-off') })
          .then(function (d) { a.connected = d.connected; show('acct-ok', ''); render(a); }, function (e) { b.disabled = false; show('acct-error', e.message); });
      });
    });
  }

  var out = $('acct-signout');
  if (out) out.addEventListener('click', function () {
    post('/api/auth/signout').then(function () { location.href = './'; }, function (e) { show('acct-error', e.message); });
  });
  var del = $('acct-delete');
  if (del) del.addEventListener('click', function () {
    if (!confirm('Delete your Leanova website account? Your sign-in connections are removed and this cannot be undone. Enquiries you already sent are not affected.')) return;
    post('/api/auth/delete').then(function () { location.href = './'; }, function (e) { show('acct-error', e.message); });
  });
})();
