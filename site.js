(function () {
  var EMAIL = 'info@leanovaopexsolutions.com';
  var PHONE = '+91 94918 87419', TEL = '+919491887419';
  var LI = 'https://www.linkedin.com/company/leanova-opex-solutions-pvt-ltd/';
  var IG = 'https://www.instagram.com/leanovaopex/';

  var I = {
    agent: '<rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01M9 16.5h6"/>',
    network: '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="18" r="2.5"/><circle cx="19" cy="18" r="2.5"/><path d="M10.7 7.2 6.3 15.8M13.3 7.2l4.4 8.6M7.5 18h9"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5z"/><path d="m3 13 9 5 9-5"/>',
    chat: '<path d="M4 5h16v11H9l-5 4V5z"/><path d="M8 9h8M8 12h5"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    flow: '<rect x="3" y="4" width="6" height="5" rx="1"/><rect x="15" y="15" width="6" height="5" rx="1"/><path d="M9 6.5h4a2 2 0 0 1 2 2v6.5"/><path d="m13 13 2 2 2-2"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4"/><path d="m12 8 1.5 2.5L16 12l-2.5 1.5L12 16l-1.5-2.5L8 12l2.5-1.5z"/>',
    lean: '<path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3"/><path d="M18 3v4h-4M6 21v-4h4"/>',
    gauge: '<path d="M4 17a8 8 0 1 1 16 0"/><path d="m12 17 4-6"/>',
    shield: '<path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6l-7-3z"/><path d="m9 12 2 2 4-4"/>',
    truck: '<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
    monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    people: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M15.5 14.2A5 5 0 0 1 21 19"/>',
    megaphone: '<path d="M3 10v4h4l8 5V5L7 10H3z"/><path d="M18 9a4 4 0 0 1 0 6"/>',
    factory: '<path d="M3 21V10l6 4v-4l6 4V5h6v16H3z"/>',
    health: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
    cap: '<path d="m2 9 10-5 10 5-10 5L2 9z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/>',
    cart: '<path d="M3 4h2l2.4 11h11L21 7H6.2"/><circle cx="9" cy="19.5" r="1.5"/><circle cx="17" cy="19.5" r="1.5"/>',
    box: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.5 8-4.5M12 12v9"/>',
    bank: '<path d="M3 9 12 4l9 5H3zM5 9v8M9.5 9v8M14.5 9v8M19 9v8M3 20h18"/>',
    code: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
    pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7"/>',
    instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',
    flask: '<path d="M9 3h6M10 3v6L4.5 18.5A2 2 0 0 0 6.2 21.5h11.6a2 2 0 0 0 1.7-3L14 9V3"/><path d="M7 15h10"/>',
    doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 15h6M9 18h4"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/>'
  };
  function icon(n) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + (I[n] || '') + '</svg>'; }
  window.leanovaIcon = icon;
  document.querySelectorAll('[data-icon]').forEach(function (el) { el.innerHTML = icon(el.getAttribute('data-icon')) + el.innerHTML; });

  /* The company's own infinity mark, cut out of its dark background so it sits on the page. */
  function mark(cls) {
    return '<img class="' + cls + '" src="img/logo-mark.png" alt="" width="569" height="224" decoding="async">';
  }
  window.leanovaMark = mark;
  document.querySelectorAll('[data-mark]').forEach(function (el) { el.innerHTML = mark(el.getAttribute('data-mark') || 'mark'); });

  var main = document.getElementById('main');
  var page = main ? main.getAttribute('data-page') : '';
  /* Leanova Voice has its own Azure Container Apps hostname. */
  var VOICE = 'https://aireceptionist.leanovaopexsolutions.com/';
  var NAV = [
    {label:'AI &amp; automation', links:[['automation','services.html#automation','AI & business automation'],['workflow','services.html#workflow','Workflow automation'],['crm','services.html#crm','Sales automation & CRM'],['whatsapp','services.html#whatsapp','WhatsApp follow-ups'],['documents','services.html#documents','Documents & reports'],['agents','ai-agents-microsoft-foundry.html','AI agents for business'],['hospital','hospital-ai-receptionist.html','AI receptionist for hospitals'],['procurement','index.html?solution=procurement#catalogue','Procurement & supplier quotations']]},
    {label:'Software', links:[['software','services.html#software','Custom software, made for you'],['products','services.html#building','Our products and their status'],['sales','sales.html','Sales CRM · demo, early access'],['inventory','inventory.html','Inventory · demo, early access'],['voice',VOICE,'AI receptionist · early access'],['distribution','inventory-for-distributors.html','Inventory for distributors'],['store','store.html','Store · design example']]},
    {label:'Services', links:[['services','services.html','All services'],['asf','services.html#asf-framework','Our improvement method'],['diagnostic','order-to-delivery-diagnostic.html','Order-to-Delivery Diagnostic'],['cloud','services.html#cloud','Enterprise cloud hosting'],['infrastructure','services.html#infrastructure','Infrastructure support'],['launch','services.html#launch','App launch for AI-built apps'],['website','services.html#website','Websites'],['work','work.html','Our work'],['about','about.html','About Leanova']]},
    {label:'Industries', links:[['industries','industries.html','Industries we work with'],['hospital','index.html?journey=hospital#solutions','Healthcare example'],['distribution','index.html?journey=distribution#solutions','Distribution example'],['manufacturing','index.html?journey=manufacturing#solutions','Manufacturing example']]}
  ];
  function navigationMarkup() {
    return NAV.map(function(group){return '<details class="mn-group"><summary>'+group.label+'</summary><div class="mn-panel">'+group.links.map(function(n){return '<a href="'+n[1]+'"'+(n[0]===page?' aria-current="page"':'')+'>'+n[2]+'</a>';}).join('')+'</div></details>';}).join('') + '<a class="mn-direct" href="lean-consultants-hyderabad.html">Lean consulting</a><a class="mn-direct" href="founder.html">Founder</a><a class="mn-direct" href="contact.html"'+(page==='contact'?' aria-current="page"':'')+'>Contact</a><a class="mn-voice" href="asf.html"'+(page==='asf'?' aria-current="page"':'')+'>Business analysis</a>';
  }
  var navCss=document.createElement('link');navCss.rel='stylesheet';navCss.href='marketing-nav.css?v=3';document.head.appendChild(navCss);

  var familyCss=document.createElement('link');familyCss.rel='stylesheet';familyCss.href='cohesive-home.css?v=9';document.head.appendChild(familyCss);
  var head = document.getElementById('site-header');
  if (head) {
    head.outerHTML =
      '<a class="skip" href="#main">Skip to main content</a>' +
      '<header class="top"><div class="wrap top-row">' +
      '<a class="brand" href="https://leanovaopexsolutions.com/" aria-label="Leanova Opex Solutions Private Limited, home">' + mark('brand-mark') +
      '<span class="brand-text"><b>LEANOVA OPEX SOLUTIONS</b><small>Private Limited</small></span></a>' +
      '<div class="acct" id="acct" hidden><button class="acct-btn" type="button" id="acct-btn" aria-expanded="false" aria-controls="acct-pop" aria-haspopup="dialog">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>' +
      '<span class="acct-label" id="acct-label">Sign in</span></button>' +
      '<div class="acct-pop" id="acct-pop" role="dialog" aria-labelledby="acct-title" hidden></div></div>' +
      '<a class="btn btn-gold btn-sm top-cta" href="contact.html#experts">Talk to our experts</a>' +
      '<button class="menu-btn" type="button" aria-expanded="false" aria-controls="nav">Menu</button></div>' +
      '<nav class="nav" id="nav" aria-label="Main"><div class="wrap nav-row">' +
      navigationMarkup() +
      '</div></nav></header>';
  }

  var foot = document.getElementById('site-footer');
  if (foot) {
    foot.outerHTML =
      '<footer class="foot"><div class="wrap"><div class="foot-grid">' +
      '<div><a class="foot-brand" href="https://leanovaopexsolutions.com/" aria-label="Leanova Opex Solutions Private Limited, home"><img class="foot-logo" src="img/logo-full.png" alt="Leanova Opex: Optimize. Perform. Excel. Xperience." width="889" height="493"></a>' +
      '<p class="small"><b style="color:var(--text)">Leanova Opex Solutions Private Limited.</b> Lean consulting, automation, software and enterprise cloud hosting.</p>' +
      '<div class="social"><a href="' + LI + '" target="_blank" rel="noopener" aria-label="Leanova on LinkedIn (opens in a new tab)">' + icon('linkedin') + '</a>' +
      '<a href="' + IG + '" target="_blank" rel="noopener" aria-label="Leanova on Instagram (opens in a new tab)">' + icon('instagram') + '</a></div></div>' +
      '<div><h2>Company</h2><ul><li><a href="https://leanovaopexsolutions.com/">Home</a></li><li><a href="founder.html">Founder</a></li><li><a href="about.html">About us</a></li><li><a href="work.html#capabilities">Capabilities</a></li><li><a href="asf.html">Business analysis workspace</a></li><li><a href="' + VOICE + '">Leanova Voice (AI receptionist)</a></li><li><a href="work.html">Our work</a></li><li><a href="work.html#studio">HKAIVERSE Capability Studio</a></li><li><a href="industries.html">Industries</a></li><li><a href="work.html#ventures">Related ventures</a></li><li><a href="contact.html">Contact</a></li></ul></div>' +
      '<div><h2>Services</h2><ul><li><a href="services.html#operations">Performance excellence</a></li><li><a href="lean-consultants-hyderabad.html">Lean consulting</a></li><li><a href="services.html#asf-framework">Our improvement method</a></li><li><a href="order-to-delivery-diagnostic.html">Order-to-Delivery Diagnostic</a></li><li><a href="services.html#automation">AI &amp; business automation</a></li><li><a href="services.html#workflow">Power Automate &amp; workflows</a></li><li><a href="services.html#crm">Sales automation &amp; CRM</a></li><li><a href="services.html#whatsapp">WhatsApp integration</a></li><li><a href="ai-agents-microsoft-foundry.html">AI agents for business</a></li><li><a href="services.html#launch">App launch for AI-built apps</a></li><li><a href="services.html#cloud">Enterprise cloud hosting</a></li><li><a href="services.html#websites">Websites &amp; software</a></li><li><a href="services.html#building">What we’re building</a></li></ul></div>' +
      '<div><h2>Contact</h2><address><b>LEANOVA OPEX SOLUTIONS PRIVATE LIMITED</b><br>Registered office: H.No. 5-12/424 B, Road No. 2, Near Sai Baba Temple, Ameenpur, Hyderabad \u2013 502032, Telangana, India.<br>CIN: U62099TS2026PTC221079</address>' +
      '<ul style="margin-top:12px"><li><a href="mailto:' + EMAIL + '">' + EMAIL + '</a></li><li><a href="tel:' + TEL + '">' + PHONE + '</a></li></ul></div>' +
      '</div><div class="foot-base"><span>\u00a9 ' + new Date().getFullYear() + ' Leanova Opex Solutions Private Limited. All rights reserved.</span>' +
      '<nav aria-label="Legal"><a href="privacy.html">Privacy Policy</a><a href="terms.html">Terms &amp; Conditions</a></nav></div></div></footer>';
  }

  /* Leanova website account (optional). Only the website's own server answers /api/auth/me; on a
     plain static host it does not exist, so nothing about sign-in is shown and every page works as before.
     "Sign in" in the header opens a "Welcome back" card over the page: email + password (with sign-up,
     emailed code and password reset) and the Google / Microsoft / Apple buttons. Other scripts
     (contact.js, account.js) read the result from window.leanovaAccount. */
  var LOGO = {
    google: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.9l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>',
    microsoft: '<svg viewBox="0 0 21 21" aria-hidden="true"><path fill="#F25022" d="M1 1h9v9H1z"/><path fill="#7FBA00" d="M11 1h9v9h-9z"/><path fill="#00A4EF" d="M1 11h9v9H1z"/><path fill="#FFB900" d="M11 11h9v9h-9z"/></svg>',
    apple: '<svg viewBox="0 0 17 20" aria-hidden="true"><path fill="currentColor" d="M14.1 10.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8s2 .8 3.4.8c1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.7-1-2.7-4.1zM11.5 3c.7-.9 1.2-2 1.1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.1.1 2.3-.6 3-1.5z"/></svg>'
  };
  window.leanovaLogos = LOGO;
  function escHtml(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  /* Read once from the address bar, then removed from it:
     ?signin_error=...  a Google / Microsoft sign-in did not work (shown in the card)
     ?signin=1          open the sign-in card
     ?reset=<token>     the link from a "Reset your password" email */
  var signinError = '', resetToken = '', openCard = /[?&]signin=1(&|$)/.test(location.search);
  (function () {
    var m = /[?&]signin_error=([^&#]*)/.exec(location.search), r = /[?&]reset=([A-Za-z0-9_-]{20,})/.exec(location.search);
    if (m) { try { signinError = decodeURIComponent(m[1].replace(/\+/g, ' ')); } catch (e) {} openCard = true; }
    if (r) { resetToken = r[1]; openCard = true; }
    window.leanovaSigninError = signinError;
    if (m || r || openCard) {
      var clean = location.search.replace(/([?&])(signin_error=[^&#]*|signin=1|reset=[^&#]*)(?=&|$)/g, '$1').replace(/&&+/g, '&').replace(/[?&]+$/, '').replace(/\?&/, '?');
      if (window.history && history.replaceState) history.replaceState(null, '', location.pathname + clean + location.hash);
    }
  })();
  window.leanovaAccount = (window.fetch ? fetch('/api/auth/me', { credentials: 'same-origin', cache: 'no-store' })
    .then(function (r) { return r.ok && /json/.test(r.headers.get('content-type') || '') ? r.json() : null; })
    .catch(function () { return null; }) : Promise.resolve(null));

  function postJson(url, body) {
    return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (!r.ok) { var e = new Error(d.error || 'Something went wrong. Please try again.'); e.field = d.field; throw e; }
          return d;
        });
      }, function () { throw new Error('No connection. Please check your internet and try again.'); });
  }

  window.leanovaAccount.then(function (a) {
    var wrap = document.getElementById('acct'), btn = document.getElementById('acct-btn'),
        pop = document.getElementById('acct-pop'), label = document.getElementById('acct-label');
    if (!a || !wrap) return;
    var here = location.pathname + location.search;

    /* ---------- signed in: a small menu under the name ---------- */
    if (a.user) {
      var first = String(a.user.name || '').split(' ')[0];
      label.textContent = first || 'My account';
      btn.setAttribute('aria-label', 'Your account' + (a.user.name ? ': ' + a.user.name : ''));
      btn.setAttribute('aria-haspopup', 'true');
      pop.innerHTML = '<p class="acct-title" id="acct-title">' + escHtml(a.user.name || 'Signed in') + '</p>' +
        '<p class="acct-sub">' + escHtml(a.user.email) + '</p>' +
        '<a class="acct-link" href="account.html">My account &amp; sign-in options</a>' +
        '<button class="acct-link" type="button" id="acct-out">Sign out</button>';
      wrap.hidden = false;
      var setOpen = function (on) {
        pop.hidden = !on; btn.setAttribute('aria-expanded', on ? 'true' : 'false');
        if (on) { var f = pop.querySelector('a,button'); if (f) f.focus(); }
      };
      btn.addEventListener('click', function () { setOpen(pop.hidden); });
      document.addEventListener('click', function (e) { if (!pop.hidden && !wrap.contains(e.target)) setOpen(false); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) { setOpen(false); btn.focus(); } });
      document.getElementById('acct-out').addEventListener('click', function () {
        postJson('/api/auth/signout').then(function () { location.reload(); }, function () { location.reload(); });
      });
      return;
    }

    /* ---------- signed out: "Welcome back" card over the page ---------- */
    var providers = a.signIn || [], email = !!a.emailSignIn;
    if (!providers.length && !email && !resetToken) return;
    wrap.hidden = false;
    btn.setAttribute('aria-controls', 'sc');
    var overlay = document.createElement('div');
    overlay.className = 'sc-overlay'; overlay.id = 'sc'; overlay.hidden = true;
    overlay.innerHTML = '<div class="sc-card" role="dialog" aria-modal="true" aria-labelledby="sc-title">' +
      '<button class="sc-close" type="button" aria-label="Close">×</button><div id="sc-body"></div></div>';
    document.body.appendChild(overlay);
    var body = overlay.querySelector('#sc-body'), lastEmail = '', signupData = null;

    function providerButtons(verb) {
      if (!providers.length) return '';
      return (email ? '<div class="sc-or"><span>or</span></div>' : '') + providers.map(function (p) {
        return '<a class="idp idp-' + p.key + '" href="/auth/' + p.key + '/start?next=' + encodeURIComponent(here) + '">' +
          (LOGO[p.key] || '') + '<span>' + verb + ' ' + escHtml(p.label) + '</span></a>';
      }).join('');
    }
    function field(name, type, label, auto, extra) {
      return '<label class="sc-field"><span class="sc-vh">' + label + '</span><input name="' + name + '" type="' + type + '" placeholder="' + label +
        '" autocomplete="' + auto + '"' + (extra || '') + '></label>';
    }
    var VIEWS = {
      signin: function () {
        return '<p class="sc-kicker">Please enter your details</p><h2 class="sc-title" id="sc-title">Welcome back</h2>' +
          '<p class="sc-err" role="alert" hidden></p>' +
          (email ? '<form class="sc-form" data-do="login" novalidate>' +
            field('email', 'email', 'Email address', 'email', ' required value="' + escHtml(lastEmail) + '"') +
            field('password', 'password', 'Password', 'current-password', ' required') +
            '<div class="sc-row"><label class="sc-check"><input type="checkbox" name="remember" checked> Remember for 30 days</label>' +
            '<button type="button" class="sc-link" data-view="forgot">Forgot password</button></div>' +
            '<button class="sc-primary" type="submit">Sign in</button></form>' : '') +
          providerButtons('Sign in with') +
          (email ? '<p class="sc-foot">Don’t have an account? <button type="button" class="sc-link" data-view="signup">Sign up</button></p>' : '') +
          '<p class="sc-fine">You don’t need an account to use this website. This account is only for the Leanova website. <a href="privacy.html#accounts">Privacy</a></p>';
      },
      signup: function () {
        return '<p class="sc-kicker">Join Leanova</p><h2 class="sc-title" id="sc-title">Create your account</h2>' +
          '<p class="sc-err" role="alert" hidden></p>' +
          '<form class="sc-form" data-do="signup" novalidate>' +
          field('name', 'text', 'Full name', 'name', ' required') +
          field('email', 'email', 'Email address', 'email', ' required value="' + escHtml(lastEmail) + '"') +
          field('password', 'password', 'Password (at least 8 characters)', 'new-password', ' required minlength="8"') +
          '<div class="sc-row"><label class="sc-check"><input type="checkbox" name="remember" checked> Remember for 30 days</label></div>' +
          '<button class="sc-primary" type="submit">Sign up</button></form>' +
          providerButtons('Sign up with') +
          '<p class="sc-foot">Already have an account? <button type="button" class="sc-link" data-view="signin">Sign in</button></p>';
      },
      verify: function () {
        return '<p class="sc-kicker">One more step</p><h2 class="sc-title" id="sc-title">Check your email</h2>' +
          '<p class="sc-text">We sent a 6-digit code to <b>' + escHtml(lastEmail) + '</b>. It works for 15 minutes.</p>' +
          '<p class="sc-err" role="alert" hidden></p><p class="sc-ok" role="status" hidden></p>' +
          '<form class="sc-form" data-do="verify" novalidate>' +
          field('code', 'text', '6-digit code', 'one-time-code', ' required inputmode="numeric" maxlength="7" pattern="[0-9 ]*"') +
          '<button class="sc-primary" type="submit">Verify and continue</button></form>' +
          '<p class="sc-foot">No email? Check spam, or <button type="button" class="sc-link" data-do-click="resend">send a new code</button>. ' +
          '<button type="button" class="sc-link" data-view="signup">Use a different email</button></p>';
      },
      forgot: function () {
        return '<p class="sc-kicker">Forgot password</p><h2 class="sc-title" id="sc-title">Reset your password</h2>' +
          '<p class="sc-text">Enter your email and we’ll send you a link to choose a new password.</p>' +
          '<p class="sc-err" role="alert" hidden></p><p class="sc-ok" role="status" hidden></p>' +
          '<form class="sc-form" data-do="forgot" novalidate>' + field('email', 'email', 'Email address', 'email', ' required value="' + escHtml(lastEmail) + '"') +
          '<button class="sc-primary" type="submit">Send reset link</button></form>' +
          '<p class="sc-foot"><button type="button" class="sc-link" data-view="signin">← Back to sign in</button></p>';
      },
      reset: function () {
        return '<p class="sc-kicker">Reset password</p><h2 class="sc-title" id="sc-title">Choose a new password</h2>' +
          '<p class="sc-err" role="alert" hidden></p>' +
          '<form class="sc-form" data-do="reset" novalidate>' +
          field('password', 'password', 'New password (at least 8 characters)', 'new-password', ' required minlength="8"') +
          field('confirm', 'password', 'Type it again', 'new-password', ' required') +
          '<button class="sc-primary" type="submit">Save and sign in</button></form>';
      }
    };
    function show(view, message) {
      body.innerHTML = VIEWS[view]();
      if (message) say(message);
      var f = body.querySelector('input:not([type=checkbox]):not([value]), input[value=""]') || body.querySelector('input,a,button');
      if (f) f.focus();
    }
    function say(msg, ok) {
      var e = body.querySelector(ok ? '.sc-ok' : '.sc-err'), other = body.querySelector(ok ? '.sc-err' : '.sc-ok');
      if (other) other.hidden = true;
      if (e) { e.textContent = msg || ''; e.hidden = !msg; }
    }
    function busy(form, on) { var b = form && form.querySelector('.sc-primary'); if (b) { b.disabled = on; b.classList.toggle('is-busy', on); } }
    function failed(form, err) {
      busy(form, false); say(err.message);
      var bad = err.field && form && form.querySelector('[name="' + err.field + '"]');
      if (bad) bad.focus();
    }
    var ACTIONS = {
      login: function (v, form) {
        lastEmail = v.email;
        return postJson('/api/auth/login', { email: v.email, password: v.password, remember: !!v.remember }).then(function () { location.reload(); });
      },
      signup: function (v) {
        lastEmail = v.email; signupData = { name: v.name, email: v.email, password: v.password, remember: !!v.remember };
        return postJson('/api/auth/signup', signupData).then(function () { show('verify'); });
      },
      verify: function (v) {
        return postJson('/api/auth/signup/verify', { email: lastEmail, code: v.code, remember: signupData ? signupData.remember : true }).then(function () { location.reload(); });
      },
      forgot: function (v, form) {
        lastEmail = v.email;
        return postJson('/api/auth/forgot', { email: v.email }).then(function () {
          busy(form, false);
          say('If there is a Leanova account for ' + v.email + ', we’ve sent an email. Please check your inbox (and spam).', true);
        });
      },
      reset: function (v) {
        if (v.password !== v.confirm) { var e = new Error('The two passwords are not the same.'); e.field = 'confirm'; return Promise.reject(e); }
        return postJson('/api/auth/reset', { token: resetToken, password: v.password }).then(function () { location.reload(); });
      }
    };
    body.addEventListener('submit', function (e) {
      e.preventDefault();
      var form = e.target, v = {};
      Array.prototype.forEach.call(form.elements, function (el) { if (el.name) v[el.name] = el.type === 'checkbox' ? el.checked : el.value.trim(); });
      if (v.email !== undefined && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(v.email)) { failed(form, { message: 'Please enter a valid email address.', field: 'email' }); return; }
      busy(form, true); say('');
      ACTIONS[form.getAttribute('data-do')](v, form).catch(function (err) { failed(form, err); });
    });
    body.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-view],[data-do-click]') : null;
      if (!t) return;
      if (t.getAttribute('data-view')) { var inp = body.querySelector('input[name=email]'); if (inp && inp.value) lastEmail = inp.value.trim(); show(t.getAttribute('data-view')); return; }
      if (t.getAttribute('data-do-click') === 'resend' && signupData) {
        t.disabled = true;
        postJson('/api/auth/signup', signupData).then(function () { say('A new code is on its way (it can take a minute).', true); }, function (err) { say(err.message); })
          .then(function () { setTimeout(function () { t.disabled = false; }, 45000); });
      }
    });

    var lastFocus = null;
    function open(view, message) {
      lastFocus = document.activeElement;
      overlay.hidden = false; document.documentElement.classList.add('sc-lock');
      btn.setAttribute('aria-expanded', 'true');
      show(view, message);
    }
    function close() {
      overlay.hidden = true; document.documentElement.classList.remove('sc-lock');
      btn.setAttribute('aria-expanded', 'false');
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    btn.addEventListener('click', function () { open('signin'); });
    overlay.querySelector('.sc-close').addEventListener('click', close);
    overlay.addEventListener('mousedown', function (e) { if (e.target === overlay) close(); });
    document.addEventListener('keydown', function (e) {
      if (overlay.hidden) return;
      if (e.key === 'Escape') { close(); return; }
      if (e.key === 'Tab') { // keep the keyboard inside the card
        var f = overlay.querySelectorAll('a[href],button:not([disabled]),input:not([disabled])');
        if (!f.length) return;
        var firstEl = f[0], lastEl = f[f.length - 1];
        if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl.focus(); }
        else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
      }
    });
    window.leanovaOpenSignIn = open;
    if (resetToken) open('reset');
    else if (openCard) open('signin', signinError);
  });

  /* Accessible disclosure navigation: native summary keyboard behavior, no hover requirement. */
  var btn = document.querySelector('.menu-btn'), nav = document.getElementById('nav');
  var groups=nav?Array.from(nav.querySelectorAll('.mn-group')):[];
  function closeGroups(except){groups.forEach(function(g){if(g!==except)g.open=false;});}
  function closeNavigation(returnFocus){closeGroups();if(nav)nav.classList.remove('open');if(btn){btn.setAttribute('aria-expanded','false');btn.textContent='Menu';if(returnFocus)btn.focus();}}
  groups.forEach(function(g){g.addEventListener('toggle',function(){if(g.open)closeGroups(g);});});
  if(btn&&nav)btn.addEventListener('click',function(){var open=nav.classList.toggle('open');btn.setAttribute('aria-expanded',String(open));btn.textContent=open?'Close':'Menu';if(!open)closeGroups();});
  document.addEventListener('keydown',function(e){if(e.key!=='Escape')return;var opened=groups.find(function(g){return g.open;});if(opened){opened.open=false;opened.querySelector('summary').focus();}else if(nav&&nav.classList.contains('open'))closeNavigation(true);});
  document.addEventListener('click',function(e){if(nav&&!nav.contains(e.target)&&!(btn&&btn.contains(e.target)))closeNavigation(false);});
  if(nav)nav.addEventListener('focusout',function(){setTimeout(function(){if(!nav.contains(document.activeElement))closeGroups();},0);});
  if(nav)nav.addEventListener('click',function(e){if(e.target.closest('a'))closeNavigation(false);});

  var nb = document.getElementById('notes-btn');
  function setNotes(on) {
    document.body.classList.toggle('notes', on);
    if (nb) { nb.setAttribute('aria-pressed', on ? 'true' : 'false'); nb.textContent = on ? 'Hide review notes' : 'Show review notes'; }
    try { localStorage.setItem('leanova-notes', on ? '1' : '0'); } catch (e) {}
  }
  var saved = false;
  try { saved = localStorage.getItem('leanova-notes') === '1'; } catch (e) {}
  setNotes(saved);
  if (nb) nb.addEventListener('click', function () { setNotes(!document.body.classList.contains('notes')); });

  document.querySelectorAll('[data-copy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var text = b.getAttribute('data-copy'), label = b.textContent;
      var done = function (m) { b.textContent = m; setTimeout(function () { b.textContent = label; }, 1800); };
      try { navigator.clipboard.writeText(text).then(function () { done('Copied'); }, function () { done('Select and copy'); }); }
      catch (e) { done('Select and copy'); }
    });
  });

  /* Site assistant: chat + ElevenLabs voice agent (see assistant.js). */
  var assistantCss = document.createElement('link');
  assistantCss.rel = 'stylesheet';
  assistantCss.href = 'assistant.css?v=5';
  document.head.appendChild(assistantCss);
  var assistant = document.createElement('script');
  assistant.src = 'assistant.js?v=14';
  document.body.appendChild(assistant);
})();
