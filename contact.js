(function () {
  var ENDPOINT = '/api/enquiries';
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

  var onlineAvailable=null,lastSubmission=null;
  var resultHeading=$('result').querySelector('h3'),resultCopy=$('result').querySelector('p');
  resultHeading.textContent='Enquiry accepted for processing';
  resultCopy.textContent='Your enquiry was accepted for processing. Email delivery is not yet confirmed. Keep the request reference below.';
  var reference=document.createElement('p');reference.id='enquiry-reference';$('result').insertBefore(reference,$('again'));
  fetch('/api/enquiries/status',{cache:'no-store',credentials:'same-origin'}).then(function(r){return r.json();}).then(function(v){onlineAvailable=v.available===true;if(!onlineAvailable){sendError('Online enquiries are not connected. Please email info@leanovaopexsolutions.com or call +91 94918 87419.');$('submit-btn').disabled=true;}}).catch(function(){sendError('We could not check online enquiries. You can email info@leanovaopexsolutions.com or call +91 94918 87419.');});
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
    if ($('botcheck').checked) return;
    var data = {type:mode,name:name,email:email,org:org,country:$('country').value.trim(),phone:$('phone').value.trim(),services:picked,message:$('msg').value.trim(),source:SOURCE,page:location.pathname,timeline:mode==='project'?$('timeline').value:'',size:mode==='project'?$('size').value:'',hp:''};
    var encoded=JSON.stringify(data);
    if(!lastSubmission||lastSubmission.body!==encoded)lastSubmission={body:encoded,id:crypto.randomUUID()};
    var requestId=lastSubmission.id;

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
      headers: { 'Content-Type': 'application/json', Accept: 'application/json','X-Request-ID':requestId },
      credentials:'same-origin',
      body: JSON.stringify(data),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (res) {
        if(r.status!==202||!res||res.status!=='accepted'||res.requestId!==requestId)throw new Error('ACCEPTANCE_UNCONFIRMED');
        return res;
      });
    }).then(function () {
      reference.textContent='Request reference: '+requestId;
      if (editedSinceSend()) {
        /* Sent, but keep what the visitor has typed since. */
        sendError('');
        var ok = $('send-ok');
        ok.textContent = 'Your enquiry was accepted for processing. Delivery is not confirmed. You have since edited the form; submit those changes separately. Reference: '+requestId;
        ok.hidden = false;
        return;
      }
      form.reset(); setMode(mode);
      form.hidden = true;
      $('result').hidden = false;
      $('result').focus();
    }).catch(function (err) {

      var timedOut = err && err.name === 'AbortError';
      sendError(timedOut
        ? 'Acceptance could not be confirmed. Your details are still here. Retry the same request, or email info@leanovaopexsolutions.com.'
        : 'We could not confirm acceptance. Your details are still here. Retry, email info@leanovaopexsolutions.com or call +91 94918 87419.');
    }).then(function () {
      clearTimeout(timer);
      sending = false; btn.disabled = onlineAvailable===false; btn.textContent = btnLabel[mode];
    });
  });

  $('again').addEventListener('click', function () { lastSubmission=null;showForm(); $('msg').focus(); });
})();
