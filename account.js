/* My account (account.html) for the Leanova website's own login.
   The account state comes from site.js (window.leanovaAccount). */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var page = (document.querySelector('main') || {}).dataset ? document.querySelector('main').dataset.page : '';
  var LOGO = window.leanovaLogos || {};
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function param(name) { var m = new RegExp('[?&]' + name + '=([^&#]*)').exec(location.search); return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : ''; }
  function show(id, text) { var el = $(id); if (!el) return; el.textContent = text; el.hidden = !text; }
  function post(url, body) {
    return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.error || 'Something went wrong. Please try again.'); return d; }); });
  }
  var account = window.leanovaAccount || Promise.resolve(null);
  show('acct-error', window.leanovaSigninError || ''); // read by site.js before it tidies the address bar

  if (page === 'account') {
    var connectedMsg = { google: 'Google', microsoft: 'Microsoft', apple: 'Apple' }[param('connected')];
    account.then(function (a) {
      if (!a) {
        show('acct-error', '');
        show('acct-ok', '');
        $('acct-who').innerHTML = '<p class="acct-name">Website accounts are not enabled on this public site.</p><p>For a configured workspace, <a href="contact.html#project">request a walkthrough</a>. Leanova Voice has its own <a href="https://aireceptionist.leanovaopexsolutions.com">application and sign-in</a>.</p>';
        $('acct-body').hidden = true;
        return;
      }
      if (!a.user) { location.replace('./?signin=1'); return; } // not signed in: open the sign-in panel on the home page
      if (connectedMsg) show('acct-ok', connectedMsg + ' is now connected. You can sign in with it next time.');
      $('acct-who').innerHTML = '<p class="acct-name">' + esc(a.user.name || 'Signed in') + '</p><p class="small muted">' + esc(a.user.email) + '</p>';
      $('acct-body').hidden = false;
      if (a.stateless) { simple(a); return; }
      render(a);
      passwordForm(a);
    });
  }

  // The live site keeps no accounts: the sign-in is only a signed cookie in this browser.
  // So there is nothing to connect, no password and nothing to delete; only Sign out.
  function simple(a) {
    var p = (a.connected || [])[0], label = { google: 'Google', microsoft: 'Microsoft' }[p] || '';
    $('idp-section').hidden = true;
    $('pw-section').hidden = true;
    var del = $('acct-delete'); if (del) del.hidden = true;
    $('acct-end-h').textContent = 'Sign out';
    if (label) $('acct-who').innerHTML += '<p class="small muted">Signed in with ' + esc(label) + '. Leanova does not keep an account for you: signing out removes it from this browser.</p>';
  }

  function render(a) {
    var rows = $('idp-rows'), connected = a.connected || [];
    rows.innerHTML = (a.signIn || []).map(function (p) {
      var on = connected.indexOf(p.key) >= 0;
      return '<li><span class="idp-name">' + (LOGO[p.key] || '') + esc(p.label) + '</span>' +
        (on ? '<span class="idp-state">Connected</span>' + (connected.length > 1 || a.hasPassword ? '<button class="btn btn-line btn-sm" type="button" data-off="' + p.key + '">Disconnect</button>' : '')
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

  function passwordForm(a) {
    var form = $('pw-form');
    $('pw-current-wrap').hidden = !a.hasPassword;
    $('pw-state').textContent = a.hasPassword
      ? 'You can sign in with your email and password. Changing it signs you out on your other devices.'
      : 'You have no password yet. Add one to also sign in with your email and password.';
    $('pw-save').textContent = a.hasPassword ? 'Change password' : 'Add password';
    form.onsubmit = function (e) {
      e.preventDefault();
      var b = $('pw-save'); b.disabled = true;
      post('/api/auth/password', { current: form.current.value, password: form.password.value })
        .then(function () { form.reset(); a.hasPassword = true; passwordForm(a); show('acct-error', ''); show('acct-ok', 'Your password is saved.'); },
              function (err) { show('acct-ok', ''); show('acct-error', err.message); })
        .then(function () { b.disabled = false; });
    };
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
