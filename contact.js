(function () {
  /* Web3Forms emails each enquiry to info@leanovaopexsolutions.com (the inbox the access key was
     created for). The key is meant to be public in page code; it can only send to that inbox. */
  var ENDPOINT = 'https://api.web3forms.com/submit';
  var WEB3FORMS_KEY = 'da072c00-0f8b-44dd-a0e5-121f7a016a1e';

  /* Copy of each enquiry for Leanova's CRM (Dynamics 365, flow "Leanova - Website enquiries to leads").
     Best effort only: the email above stays the record of truth, and a CRM failure never blocks
     or changes what the visitor sees. Sent as text/plain so the browser makes no CORS preflight.
     The URL is a Power Automate trigger link; if it is ever abused, regenerate it in the flow and
     update it here. */
  var CRM_ENDPOINT = 'https://a00bd7921a63e96ea26ac3901d4af4.de.environment.api.powerplatform.com:443/powerautomate/automations/direct/cu/29/workflows/a1f2191572644e0686a1002d975dfe2b/triggers/manual/paths/invoke?api-version=1&sp=%2Ftriggers%2Fmanual%2Frun&sv=1.0&sig=Vq0uhPvaghh6GpUWNzm3X1La8CboLjLR9-nuHYHgTcE';

  /* Where the visitor came from: ?utm_source=... (e.g. the LinkedIn Page button) or the referring site. */
  function leadSource() {
    var m = /[?&]utm_source=([^&#]+)/.exec(location.search);
    if (m) return decodeURIComponent(m[1]).toLowerCase().slice(0, 40);
    var ref = document.referrer || '';
    if (/linkedin\.com/i.test(ref)) return 'linkedin';
    if (/(facebook|instagram)\.com/i.test(ref)) return 'meta';
    return 'website';
  }
  var SOURCE = leadSource();

  /* Resolves true when the flow accepted the enquiry (HTTP 2xx), false otherwise; never rejects.
     The flow allows any origin, so the status is readable. If the email service is down, a
     CRM acceptance alone still counts as delivered (see the submit handler). */
  function sendToCrm(payload) {
    try {
      return fetch(CRM_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify(payload),
        keepalive: true
      }).then(function (r) {
        if (!r.ok) console.warn('[Leanova contact] CRM copy refused: HTTP ' + r.status);
        return r.ok;
      }, function (err) { console.warn('[Leanova contact] CRM copy not sent', err); return false; });
    } catch (err) { console.warn('[Leanova contact] CRM copy not sent', err); return Promise.resolve(false); }
  }

  var $ = function (id) { return document.getElementById(id); };
  var form = $('enq');
  if (!form) return;
  var mode = 'experts';
  var btnLabel = { experts: 'Send message', project: 'Send project enquiry' };

  function setMode(m) {
    mode = m;
    $('tab-experts').setAttribute('aria-selected', m === 'experts' ? 'true' : 'false');
    $('tab-project').setAttribute('aria-selected', m === 'project' ? 'true' : 'false');
    form.setAttribute('aria-labelledby', 'tab-' + m);
    $('f-project').hidden = m !== 'project';
    $('msg-label').textContent = m === 'project' ? 'Describe the project' : 'How can we help?';
    $('msg').placeholder = m === 'project'
      ? 'Example: we want a voice agent to handle first-round screening calls, connected to our recruitment system.'
      : 'Example: our assembly line has frequent stoppages and we want to understand the main causes.';
    $('submit-btn').textContent = btnLabel[m];
  }
  /* Signed in to the Leanova website (optional)? Fill in name and email, unless already typed. */
  if (window.leanovaAccount) window.leanovaAccount.then(function (a) {
    if (!a || !a.user) return;
    if ($('name') && !$('name').value && a.user.name) $('name').value = a.user.name;
    if ($('email') && !$('email').value && a.user.email) $('email').value = a.user.email;
  });

  $('tab-experts').addEventListener('click', function () { setMode('experts'); });
  $('tab-project').addEventListener('click', function () { setMode('project'); });
  function fromHash() {
    var h = (location.hash || '').slice(1);
    if (h === 'project' || h === 'experts') { setMode(h); showForm(); }
    if (h === 'review') { setMode('project'); showForm(); var ca = $('svc-agents'); if (ca) ca.checked = true; if (!$('msg').value) $('msg').value = 'I would like to book the one-week agent readiness review. The agent or pilot we want reviewed: '; }
    if (h === 'asf') { setMode('project'); showForm(); var cb = $('svc-asf'); if (cb) cb.checked = true; if (!$('msg').value) $('msg').value = 'I would like pilot access to the ASF Analysis Workspace. Our company and what we want to analyse: '; }
  }
  window.addEventListener('hashchange', fromHash);
  setMode('experts');
  fromHash();

  function bad(input, errId, isBad) {
    if (input) input.setAttribute('aria-invalid', isBad ? 'true' : 'false');
    $(errId).hidden = !isBad;
    return isBad;
  }
  function services() {
    return Array.prototype.map.call(form.querySelectorAll('input[name=service]:checked'), function (x) { return x.value; });
  }
  function showForm() { form.hidden = false; $('result').hidden = true; var o = $('send-ok'); if (o) o.hidden = true; }
  function sendError(text) { var e = $('send-err'); e.textContent = text; e.hidden = !text; }
  form.addEventListener('change', function (e) {
    if (e.target.name === 'service' && services().length) bad(null, 'services-err', false);
  });

  var sending = false;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (sending) return;
    sendError('');
    var okNote = $('send-ok'); if (okNote) okNote.hidden = true;
    var first = null, any = false;
    function check(input, errId, cond) { if (bad(input, errId, cond)) { any = true; first = first || input; } }
    check(form.querySelector('input[name=service]'), 'services-err', !services().length);
    check($('msg'), 'msg-err', !$('msg').value.trim());
    check($('name'), 'name-err', !$('name').value.trim());
    check($('email'), 'email-err', !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test($('email').value.trim()));
    if (any) { first.focus(); return; }

    var name = $('name').value.trim(), email = $('email').value.trim(), org = $('org').value.trim();
    var picked = services();
    var data = {
      access_key: WEB3FORMS_KEY,
      subject: (mode === 'experts' ? 'Website enquiry: ' : 'Website project enquiry: ') + picked.join(', ') + (org ? ' (' + org + ')' : ''),
      from_name: 'Leanova website',
      email: email,
      'Enquiry type': mode === 'experts' ? 'Talk to our experts' : 'Discuss your project',
      'Services': picked.join(', '),
      'Message': $('msg').value.trim(),
      'Name': name,
      'Organisation': org,
      'Country': $('country').value.trim(),
      'Phone': $('phone').value.trim()
    };
    if ($('botcheck').checked) return;   // spam bot filled the hidden box
    if (mode === 'project') {
      data['Preferred timeline'] = $('timeline').value;
      data['Organisation size'] = $('size').value;
    }
    Object.keys(data).forEach(function (k) { if (data[k] === '') delete data[k]; });

    var crmMessage = $('msg').value.trim();
    if (mode === 'project') {
      if ($('timeline').value) crmMessage += '\n\nPreferred timeline: ' + $('timeline').value;
      if ($('size').value) crmMessage += '\nOrganisation size: ' + $('size').value;
    }
    var crmSent = sendToCrm({
      type: mode,
      name: name,
      email: email,
      org: org,
      country: $('country').value.trim(),
      phone: $('phone').value.trim(),
      services: picked,
      message: crmMessage,
      source: SOURCE,
      page: location.pathname + location.search,
      hp: ''
    });

    sending = true;
    var btn = $('submit-btn');
    btn.disabled = true; btn.textContent = 'Sending\u2026';

    /* Remember exactly what was sent. If the visitor edits the form while the
       request is in flight, a late reply must not wipe those edits. */
    var fields = Array.prototype.slice.call(form.querySelectorAll('input:not([type=checkbox]):not([type=radio]), textarea, select'));
    var boxes = Array.prototype.slice.call(form.querySelectorAll('input[type=checkbox], input[type=radio]'));
    var sent = fields.map(function (f) { return f.value; }).concat(boxes.map(function (b) { return b.checked; }));
    var sentMode = mode;
    function editedSinceSend() {
      if (mode !== sentMode) return true;
      var now = fields.map(function (f) { return f.value; }).concat(boxes.map(function (b) { return b.checked; }));
      return now.some(function (v, i) { return v !== sent[i]; });
    }

    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 20000);
    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(data),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (res) {
        /* Success only when the HTTP status is OK AND Web3Forms confirms it
           with success:true; the status alone is not enough. */
        if (!r.ok || !res || String(res.success) !== 'true') throw new Error((res && res.message) || ('HTTP ' + r.status));
        return res;
      });
    }).catch(function (err) {
      /* Email service failed or is down (e.g. Web3Forms unreachable). The enquiry
         still reached us if the CRM flow accepted it, so only fail when both failed. */
      console.warn('[Leanova contact] email copy not sent', err);
      return crmSent.then(function (ok) { if (!ok) throw err; });
    }).then(function () {
      $('done-name').textContent = ', ' + name.split(' ')[0];
      if (editedSinceSend()) {
        /* Sent, but keep what the visitor has typed since. */
        sendError('');
        var ok = $('send-ok');
        ok.textContent = 'Your message was sent. You have changed the form since sending; send it again if you want us to have those changes too.';
        ok.hidden = false;
        return;
      }
      form.reset(); setMode(mode);
      form.hidden = true;
      $('result').hidden = false;
      $('result').focus();
    }).catch(function (err) {
      console.warn('[Leanova contact]', err);
      var timedOut = err && err.name === 'AbortError';
      sendError(timedOut
        ? 'This is taking too long, so we stopped waiting. Your message may not have been sent. Please try again, or call +91 94918 87419.'
        : 'Sorry, your message could not be sent. Your details are still in the form. Please try again in a moment, or call +91 94918 87419.');
    }).then(function () {
      clearTimeout(timer);
      sending = false; btn.disabled = false; btn.textContent = btnLabel[mode];
    });
  });

  $('again').addEventListener('click', function () { showForm(); $('msg').focus(); });
})();
