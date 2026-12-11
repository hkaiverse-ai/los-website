(function () {
  var ENDPOINT = '/api/enquiries';
  var HOSTED_FORM = 'https://sales.leanovaopexsolutions.com/contact.html';
  /* These fixed campaign keys carry only a first-party content code. No Meta ID,
     name, URL or other free-form parameter is copied. A valid code is a hint. */
  var campaignKeys = ['utm_source','utm_medium','utm_campaign','utm_content'];
  var campaignParams = new URLSearchParams(location.search);
  var campaignCode = campaignParams.get('utm_content') || '';
  var campaignSource = campaignParams.get('utm_source');
  var postPrefix = campaignSource === 'instagram' ? 'ig-' : campaignSource === 'facebook' ? 'fb-' : '';
  var ORGANIC_POST = campaignKeys.every(function (key) { return campaignParams.getAll(key).length === 1; }) &&
    postPrefix !== '' && campaignCode.indexOf(postPrefix) === 0 &&
    campaignParams.get('utm_medium') === 'organic_social' &&
    campaignParams.get('utm_campaign') === 'leanova_enquiries' &&
    /^(?:ig|fb)-20\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])-(?:0[1-9]|[1-9]\d)$/.test(campaignCode) ? campaignCode : '';
  /* Source is a channel hint, not verified attribution. Never copy free-form campaign values. */
  function leadSource() {
    var source = new URLSearchParams(location.search).get('utm_source');
    if (source && ['google','bing','linkedin','meta','facebook','instagram'].includes(source.toLowerCase())) return source.toLowerCase();
    var ref = document.referrer || '';
    if (/^https?:\/\/(?:[a-z0-9-]+\.)*linkedin\.com(?:[/:?#]|$)/i.test(ref)) return 'linkedin';
    if (/^https?:\/\/(?:[a-z0-9-]+\.)*(?:facebook|instagram)\.com(?:[/:?#]|$)/i.test(ref)) return 'meta';
    return 'website';
  }
  function locationsHint() {
    var value = $('locations').value;
    return ['1 location','2–5 locations','6–20 locations','21+ locations'].includes(value) ? value : '';
  }
  var SOURCE = leadSource();

  var $ = function (id) { return document.getElementById(id); };
  var form = $('enq');
  if (!form) return;
  var contexts = {
    hospital: ['AI receptionist for hospitals', 'svc-agents', 'Example: our reception team needs help with appointment requests, doctor timings and patient follow-ups.'],
    inventory: ['Inventory and godowns', 'svc-inventory', 'Example: we need inward approvals, dispatch records and stock visibility across our godowns.'],
    sales: ['Sales enquiries and follow-ups', 'svc-sales', 'Example: enquiries arrive by phone and WhatsApp, and we need clear follow-up ownership.'],
    store: ['Website and online catalogue', 'svc-store', 'Example: customers should browse our products and request a quotation or delivery.'],
    procurement: ['Supplier quotations and procurement', 'svc-procurement', 'Example: we compare supplier quotations manually and want to track pending procurement.'],
    voice: ['AI voice assistance', 'svc-agents', 'Example: we want to capture missed enquiries and pass requests to the right staff member.'],
    lean: ['Lean consulting', 'svc-lean', 'Example: we want to reduce delays and repeated work in our operations.'],
    automation: ['Business workflow automation', 'svc-procurement', 'Example: we want to reduce repeated entry and track approvals.'],
    foundry: ['AI integration', 'svc-agents', 'Example: we want an assistant connected to approved business information.'],
    diagnostic: ['Process review', 'svc-lean', 'Example: we want to identify our main delays before choosing software.'],
    service: ['Service coordination', 'svc-procurement', 'Example: we need to track service requests, technician assignments and reminders.']
  };
  var solution = new URLSearchParams(location.search).get('solution');
  var context = Object.prototype.hasOwnProperty.call(contexts, solution) ? contexts[solution] : null;
  if (context) {
    $('svc-choose').checked = false;
    $(context[1]).checked = true;
    $('enquiry-topic').textContent = 'Your starting point: ' + context[0];
    $('enquiry-topic').hidden = false;
  }
  function updateHostedEnquiryLink() {
    var link = $('hosted-enquiry-link');
    if (!link) return;
    // Carry only approved topic/mode and the fixed organic campaign tuple.
    // No form fields, unrelated query values, return URLs or raw fragments.
    var query = new URLSearchParams();
    if (context) query.set('solution', solution);
    if (ORGANIC_POST) campaignKeys.forEach(function (key) { query.set(key, campaignParams.get(key)); });
    var href = HOSTED_FORM + (query.toString() ? '?' + query.toString() : '');
    var hash = mode === 'project' && ['#review', '#asf'].includes(location.hash) ? location.hash : '#' + mode;
    href += hash;
    link.href = href;
  }
  var mode = 'experts';
  var btnLabel = { experts: 'Send message', project: 'Send project enquiry' };

  function setMode(m) {
    mode = m;
    $('tab-experts').setAttribute('aria-selected', m === 'experts' ? 'true' : 'false');
    $('tab-project').setAttribute('aria-selected', m === 'project' ? 'true' : 'false');
    form.setAttribute('aria-labelledby', 'tab-' + m);
    $('f-project').hidden = m !== 'project';
    $('msg-label').textContent = m === 'project' ? 'Describe the project' : 'How can we help?';
    $('msg').placeholder = context ? context[2] : m === 'project'
      ? 'Example: we need to track enquiries, follow-ups and stock approvals across our branches.'
      : 'Example: our assembly line has frequent stoppages and we want to understand the main causes.';
    $('submit-btn').textContent = btnLabel[m];
    updateHostedEnquiryLink();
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
    if (h === 'review') { setMode('project'); showForm(); var ca = $('svc-agents'); if (ca) { ca.checked = true; $('svc-choose').checked = false; } if (!$('msg').value) $('msg').value = 'I would like to book the one-week agent readiness review. The agent or pilot we want reviewed: '; }
    if (h === 'asf') { setMode('project'); showForm(); var cb = $('svc-asf'); if (cb) { cb.checked = true; $('svc-choose').checked = false; var more = cb.closest('details'); if (more) more.open = true; } if (!$('msg').value) $('msg').value = 'I would like pilot access to the ASF Analysis Workspace. Our company and what we want to analyse: '; }
  }
  window.addEventListener('hashchange', function () { fromHash(); updateHostedEnquiryLink(); });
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
    if (e.target.name === 'service') {
      if (e.target.checked && e.target.id !== 'svc-choose') $('svc-choose').checked = false;
      if (services().length) bad(null, 'services-err', false);
    }
  });

  var onlineAvailable=null,lastSubmission=null;
  var resultHeading=$('result').querySelector('h3'),resultCopy=$('result').querySelector('p');
  resultHeading.textContent='Enquiry accepted for processing';
  resultCopy.textContent='Your enquiry was accepted for processing. Email delivery is not yet confirmed. Keep the request reference below.';
  var reference=document.createElement('p');reference.id='enquiry-reference';$('result').insertBefore(reference,$('again'));
  function readiness(available) {
    onlineAvailable = available === true;
    $('submit-btn').disabled = !onlineAvailable;
    $('submit-btn').hidden = !onlineAvailable;
    $('email-enquiry').hidden = onlineAvailable;
    var hosted = $('hosted-enquiry');
    var mainFallback = !onlineAvailable && hosted &&
      ['leanovaopexsolutions.com', 'www.leanovaopexsolutions.com'].includes(location.hostname);
    if (hosted) hosted.hidden = !mainFallback;
    updateHostedEnquiryLink();
    if (onlineAvailable) {
      $('email-draft-note').hidden = true;
      $('email-draft-copy').hidden = true;
      $('email-draft-text').value = '';
    }
    $('contact-availability').textContent = onlineAvailable
      ? 'Online enquiries are available. You can also email, call or use WhatsApp.'
      : mainFallback
        ? 'The online form on this page is currently unavailable. Open our online form on the sales site, prepare an email draft here, or contact us by email, phone or WhatsApp.'
        : 'The online form is currently unavailable. Use the form to prepare an email draft, or contact us by email, phone or WhatsApp.';
  }
  fetch('/api/enquiries/status', {cache:'no-store', credentials:'same-origin'})
    .then(function(r) { if (!r.ok) throw new Error('STATUS_UNAVAILABLE'); return r.json(); })
    .then(function(v) { readiness(v && v.available === true); })
    .catch(function() { readiness(false); });
  $('email-enquiry').addEventListener('click', function () {
    if (onlineAvailable !== false || $('botcheck').checked) return;
    var message = $('msg').value.trim();
    $('msg-err').textContent = 'Tell us briefly what you need.';
    if (bad($('msg'), 'msg-err', !message)) { $('msg').focus(); return; }
    var lines = [
      ['Name', $('name').value.trim()],
      ['Reply email', $('email').value.trim()],
      ['Organisation', $('org').value.trim()],
      ['Country', $('country').value.trim()],
      ['Phone', $('phone').value.trim()],
      ['Topics', services().join(', ')],
      ['Locations affected', locationsHint()],
      ['Starting point', context ? context[0] : ''],
      ['Source (channel hint)', SOURCE],
      ['Social post (unverified reference)', ORGANIC_POST]
    ];
    lines.push(['Timeline', $('timeline').value]);
    if (mode === 'project') lines.push(['Organisation size', $('size').value]);
    var details = lines.filter(function (row) { return row[1]; }).map(function (row) {
      return row[0] + ': ' + row[1];
    }).concat(['', message]).join('\r\n');
    var note = $('email-draft-note'), copy = $('email-draft-copy'), copyText = $('email-draft-text');
    var to = 'mailto:info@leanovaopexsolutions.com?subject=' +
      (mode === 'project' ? 'Leanova%20project%20enquiry' : 'Leanova%20website%20enquiry') + '&body=';
    var href = '';
    try { href = to + encodeURIComponent(details); } catch (_) { /* Copy the details if URL encoding fails. */ }
    note.hidden = false;
    // Keep the complete details available rather than handing mobile mail apps
    // an overlong URL or silently shortening a customer's enquiry.
    if (!href || href.length > 1800) {
      note.textContent = 'For a longer enquiry, copy the full text below and paste it into your email. Nothing has been sent.';
      copy.hidden = false;
      copyText.value = details;
      copyText.focus();
      return;
    }
    note.textContent = 'Review and send the draft in your email app. If it does not open, copy your enquiry below.';
    copy.hidden = false;
    copyText.value = details;
    location.href = href;
  });
  var sending = false;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (sending) return;
    if (onlineAvailable !== true) { readiness(false); return; }
    sendError('');
    var okNote = $('send-ok'); if (okNote) okNote.hidden = true;
    var first = null, any = false;
    function check(input, errId, cond) { if (bad(input, errId, cond)) { any = true; first = first || input; } }
    check(form.querySelector('input[name=service]'), 'services-err', !services().length);
    var message = $('msg').value.trim();
    $('msg-err').textContent = message.length > 3900 ? 'Use 3,900 characters or fewer, or send your full message by email.' : 'Tell us briefly what you need.';
    check($('msg'), 'msg-err', !message || message.length > 3900);
    check($('name'), 'name-err', !$('name').value.trim());
    $('email-err').textContent = $('email').value.trim().length>100 ? 'Use an email address of 100 characters or fewer.' : 'Enter a valid email address, like name@company.com.';
    check($('email'), 'email-err', $('email').value.trim().length>100 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test($('email').value.trim()));
    if (any) { first.focus(); return; }

    var name = $('name').value.trim(), email = $('email').value.trim(), org = $('org').value.trim();
    var picked = services();
    if ($('botcheck').checked) return;
    var data = {type:mode,name:name,email:email,org:org,country:$('country').value.trim(),phone:$('phone').value.trim(),services:picked,message:(locationsHint() ? 'Locations affected: '+locationsHint()+'\n\n' : '')+message,source:SOURCE,page:location.pathname+(context?'?solution='+encodeURIComponent(solution):'')+(ORGANIC_POST?(context?'&':'?')+'social_ref='+ORGANIC_POST:''),timeline:$('timeline').value,size:mode==='project'?$('size').value:'',hp:''};
    var encoded=JSON.stringify(data);
    if(!lastSubmission||lastSubmission.body!==encoded)lastSubmission={body:encoded,id:crypto.randomUUID()};
    var requestId=lastSubmission.id;

    sending = true;
    var btn = $('submit-btn');
    btn.disabled = true; btn.textContent = 'Checking acceptance\u2026';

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
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 85000);
    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json','X-Request-ID':requestId },
      credentials:'same-origin',
      body: JSON.stringify(data),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (res) {
        if(r.status===400&&res&&res.error&&res.error.code==='EMAIL_TOO_LONG'){var emailError=new Error('EMAIL_TOO_LONG');throw emailError;}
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
      form.reset();
      if (context) { $('svc-choose').checked = false; $(context[1]).checked = true; }
      setMode(mode);
      form.hidden = true;
      $('result').hidden = false;
      $('result').focus();
    }).catch(function (err) {

      if(err&&err.message==='EMAIL_TOO_LONG'){$('email-err').textContent='Use an email address of 100 characters or fewer.';bad($('email'),'email-err',true);$('email').focus();sendError('Your email address is too long. Your details are still here. Please check the highlighted field.');return;}
      reference.textContent='Acceptance unconfirmed. Request reference: '+requestId;
      var timedOut = err && err.name === 'AbortError';
      sendError((timedOut
        ? 'Acceptance could not be confirmed. Your details are still here. Retry the same request, or email info@leanovaopexsolutions.com.'
        : 'We could not confirm acceptance. Your details are still here. Retry, email info@leanovaopexsolutions.com or call +91 94918 87419.')+' Request reference: '+requestId);
    }).then(function () {
      clearTimeout(timer);
      sending = false; btn.disabled = onlineAvailable!==true; btn.textContent = btnLabel[mode];
    });
  });

  $('again').addEventListener('click', function () { lastSubmission=null;showForm(); $('msg').focus(); });
})();
