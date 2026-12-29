/* Leanova site assistant: text chat + ElevenLabs voice agent.
   ------------------------------------------------------------------
   SETUP (one line): paste your ElevenLabs Conversational AI agent ID below.
   ElevenLabs dashboard -> Agents -> your agent -> copy the Agent ID.
   In the agent's Security settings, make it public (no auth) and add
   leanovaopexsolutions.com to the allowed domains.
   ------------------------------------------------------------------ */
(function () {
  if (document.getElementById('la-assistant')) return;
  var ELEVENLABS_AGENT_ID = window.LEANOVA_ELEVENLABS_AGENT_ID || 'agent_2101m7hfh7t6e97r6zyc4t2p9x8v';

  var PHONE = '+91 94918 87419', TEL = '+919491887419';
  var EMAIL = 'info@leanovaopexsolutions.com';
  var ICONS = {
    chat: '<path d="M4 5h16v11H9l-5 4V5z"/><path d="M8 9h8M8 12h5"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'
  };
  function ic(n) { return '<svg class="la-ic" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[n] || '') + '</svg>'; }
  var SCRIPT = document.currentScript;
  var LOGO = (SCRIPT && SCRIPT.getAttribute('data-logo')) || 'img/logo-mark.png';

  /* ---------- What the assistant knows (from the site's own pages) ---------- */
  var KB = [
    'Leanova Opex Solutions Private Limited, Hyderabad, India: an operational excellence and technology company. Our team covers automation & AI, websites & software, and operations & people improvement. Principle: process first, technology second; never automate a broken process; people stay in control (important steps wait for a person to approve).',
    'Founder: Vijay Sekhar Danaboyina, Founder and Director. 30+ years in Lean, Six Sigma, Industrial Engineering and Operational Excellence across 6 manufacturing organisations. Lean Six Sigma Master Black Belt / Black Belt, ISO 9001/14001/45001 Lead Auditor, MSME ZED Consultant, IATF 16949 Internal Auditor, M.Tech Industrial Engineering & Management. Page: founder.html',
    "Leanova helps businesses improve how work gets done with Lean consulting, automate repetitive steps, build websites and custom business software, and host enterprise applications on Azure. We start with the process and agree the scope before work begins.",
    "Leanova can host new or existing enterprise applications on Microsoft Azure, sized for normal demand and able to scale as usage grows. If agreed, we can set up private access for internal applications and separate public and private traffic. We scope access, monitoring and ongoing support for each project. Page: services.html#cloud",
    "Leanova can design and build AI agents and workflows using Microsoft Foundry and Azure. Our U.S. cloud expertise and India engineering team work together on design and delivery. We agree what the agent can access, who approves important actions, and what must be tested before launch. Leanova is independent and does not claim Microsoft partner status. Page: ai-agents-microsoft-foundry.html",
    "The Leanova AI receptionist can answer approved questions by voice on your website and collect a request for your team to review. Visitor chat is still in testing. Your team confirms appointments. Phone lines, calendars and WhatsApp are scoped and tested separately. For clinics, use routine questions only: no medical advice, patient information or emergency handling. Page: hospital-ai-receptionist.html",
    'Agentic business orchestration (services.html#automation), meaning AI agents, people and systems working as one flow with human approval: workflow & business process automation (approvals, reminders, hand-offs); Power Automate flows; CRM and sales automation; WhatsApp integration (scoped, with consent and message approval agreed first); document processing (data from invoices, forms, PDFs, checked against records, exceptions flagged to a person); dashboards & reporting; AI agents & assistants (chat and voice, support reply drafting, knowledge assistants for your documents); AI-enabled operations (demand/downtime forecasting, quality prediction).',
    'App launch for AI-built apps (services.html#launch): for people who built an app with tools such as Lovable, Bolt, Replit, Cursor or Claude Code. Four steps: review the process and the app; fix sign-in, permissions, exposed keys, data access and tests; launch on Azure with separate test and live setups; monitor and improve against KPIs. Scope, price and code ownership are agreed in writing. Not a formal penetration test or compliance certificate.',
    'Websites & software (services.html#websites): website development, website maintenance & support, business software development, online payments & bookings, cloud setup & hosting, infrastructure support (servers, staff access, backups, updates, monitoring), AI-generated video (explainer, training, marketing clips).',
    'Operations & people (services.html#operations): digital transformation, Lean transformation, operational excellence, productivity improvement, quality excellence, training & capability development. Tools: VSM, 5S, Kaizen, Kanban, TPM, SMED, OEE, line balancing, Six Sigma DMAIC, SPC, Poka-Yoke, root cause analysis.',
    'ASF (Adaptive Systems Framework) improvement cycle, 7 stages: Understand, Diagnose, Prioritise, Design, Implement, Measure, Adapt. ASF Analysis Workspace (pilot, asf.html): sign in with Microsoft, upload company documents and website, ask business questions, get an evidence-backed report as PDF, PowerPoint, CSV or Markdown. Pilot access via contact.html#asf.',
    'Agent readiness review (ai-agents-microsoft-foundry.html#review): for a team with an AI agent pilot or a plan, and open questions. One week, fixed price agreed in writing, read-only: we change nothing. One agent reviewed against six checks: identity, tool access, audit trail, spend limits, evaluation and network. The client gets a written report in plain language, a fix plan with effort estimates, and a walkthrough with their team. Book via contact.html#review.',
    'Our work (work.html): capabilities include AI agents, multi-agent systems, voice AI agents, LLM solutions, workflow and intelligent process automation. 14 agents in the register, each labelled live, built or prototype. Ventures: HKAIVERSE (AI learning platform with the HKAIVERSE Capability Studio) and the business analysis workspace.',
    'Industries: manufacturing, logistics & supply chain, healthcare, education, retail, finance, technology (industries.html).',
    'Pricing: depends on scope. After a short conversation Leanova sends a written scope and quote before any work begins, no obligation. Usually no need to change existing software. Projects outside India can be discussed; time zones, delivery arrangements and any on-site work are agreed for each project. Replies by email usually within one working day.',
    'Contact: contact.html#experts (general consultation) or contact.html#project (scoped project). Email ' + EMAIL + ', phone/WhatsApp ' + PHONE + '. Registered office: H.No. 5-12/424 B, Road No. 2, Near Sai Baba Temple, Ameenpur, Hyderabad 502032, Telangana.'
  ].join('\n');

  var RULES = 'You are the website assistant for Leanova Opex Solutions. Answer visitor questions using ONLY the facts below. ' +
    'Tone: practical, plain and credible, like someone who understands factory and business operations. No hype, no jargon, no emojis. ' +
    'Keep answers under 110 words. Never invent prices, timelines, client names or results; never promise outcomes. ' +
    "Do not claim Microsoft partnership, existing private access, a deployed Foundry integration, live telephone routing, or bookings unless verified for the specific project. Never request patient details or provide medical advice. Urgent care and emergency calls are outside scope. " +
    'If you do not know, say so and suggest talking to the team. For anything about a specific project, invite them to the contact page. ' +
    'If the question is unrelated to Leanova or business operations, politely steer back. ' +
    'Write plain text (short "- " bullets are fine). At the very end you may add up to two lines in the exact form "LINK: page.html#anchor | Label" pointing to the most useful pages from the facts.';

  /* ---------- Offline answers (used on the live site, where there is no AI backend) ---------- */
  /* Each answer lists whole-word patterns. A question scores the summed length
     of the patterns it contains, and the highest score wins; ties go to the
     earlier entry, so more specific entries sit above broader ones. Answers say
     only what this website already says. */
  var diagnosticSummary = 'Our paid Order-to-Delivery Diagnostic follows one product family at one site. You receive an evidence-backed process map showing handoffs and waits, a verifiable baseline for lead time, shortage response and delays, and a replay of one shortage with a recommendation on what to change first.';
  var privateQuote = 'Pricing is private and depends on scope. We discuss scope on a short discovery call and follow up with timing and a written quote before any work begins.';
  var discoveryAnswer = 'Open Contact and choose Discuss your project, or email ' + EMAIL + '. Include the affected site and one example of where an order got stuck. The team will follow up to arrange a time.';
  var FAQ = [
    { p: ['price of (a |the )?website', 'website (cost|price)', 'how much', 'price', 'pricing', 'cost', 'quote', 'quotation', 'charge', 'fees?', 'budget', 'rate card'],
      a: 'It depends on scope. After a short conversation we send a written scope and quote before any work begins, with no obligation.', l: [['contact.html#project', 'Discuss your project']] },
    { p: ['how long', 'timeline', 'time ?frame', 'duration', 'how (soon|quickly|fast)', 'when can (you|we) start', 'deadline'],
      a: 'It depends on the scope. Timing is agreed in writing before work starts, so you know what is delivered and when.', l: [['contact.html#project', 'Discuss your project']] },
    { p: ['case stud(y|ies)', 'clients?', 'customers?( list)?', 'references?', 'testimonials?', 'portfolio', 'past (work|projects)', 'who have you worked'],
      a: 'We share client results only when the client has approved them, so ask us during a consultation about examples close to your situation. The process examples on our home page are illustrative, not results from a named client.', l: [['contact.html#experts', 'Talk to our experts'], ['work.html', 'Our work']] },
    { p: ['founder', 'founded', 'director', 'owner', 'vijay', 'who (runs|leads|started)', 'experience of (the )?team'],
      a: 'Leanova is led by Vijay Sekhar Danaboyina, Founder and Director: 30+ years in Lean, Six Sigma and industrial engineering across six manufacturing organisations, a Lean Six Sigma Master Black Belt and an ISO 9001, 14001 and 45001 Lead Auditor.', l: [['founder.html', 'Meet our founder']] },
    { p: ['what is leanova', 'about (leanova|you|your company)', 'who are you', 'tell me about (leanova|yourselves|your company)', 'what do you do'],
      a: 'Leanova Opex Solutions is an operational excellence and technology company in Hyderabad. Our team fixes how the work flows, takes repetitive steps off your people with automation and AI, and builds the websites and software that keep it running. Process first, technology second.', l: [['about.html', 'About us'], ['services.html', 'Our services']] },
    { p: ['services', 'what (do you|can you) (offer|do)', 'help (us )?with', 'offerings?', 'solutions'],
      a: "Leanova helps businesses improve how work gets done with Lean consulting, automate repetitive steps, build websites and custom business software, and host enterprise applications on Azure. We start with the process and agree the scope before work begins.", l: [['services.html', 'See all services'], ['services.html#cloud', 'Enterprise Azure hosting']] },
    { p: ['paperwork', 'paper', 'documents?', 'invoices?', 'pdfs?', 'forms', 'data entry', 'retyp\\w*'],
      a: 'We read details from invoices, forms and PDFs, check them against your orders and records, and flag exceptions to a person instead of guessing. We fix the process first, then automate what repeats.', l: [['services.html#automation', 'Document processing']] },
    { p: ['automat\\w*', 'workflows?', 'repetitive', 'manual work', 'approvals?', 'reminders?', 'rpa'],
      a: 'We map the process first, remove the waste, then automate the routine steps (approvals, reminders, hand-offs and reports), with a person approving anything important.', l: [['services.html#automation', 'Automation & AI']] },
    { p: ['crm', 'leads?', 'follow[- ]?ups?', 'sales pipeline'],
      a: 'We set up or connect your CRM so leads, customers and follow-ups live in one place, with connections to email and forms, data migration and automatic follow-up reminders.', l: [['services.html#automation', 'CRM systems & integrations']] },
    { p: ['sap', 'erp', 'tally', 'oracle', 'integrat\\w*', 'connect (to|with)', 'existing (software|systems?)', 'api'],
      a: 'We connect the systems you already use, and usually there is no need to change your existing software. Which systems and how they connect is confirmed during scoping.', l: [['services.html#automation', 'Integrations'], ['contact.html#project', 'Discuss your project']] },
    { p: ['dashboards?', 'reports?', 'reporting', 'kpis?', 'mis', 'power ?bi'],
      a: 'We build dashboards and reports that pull from one source of truth and are sent automatically on schedule, so managers see problems as they happen.', l: [['services.html#automation', 'Dashboards & reporting']] },
    { p: ['downtime', 'breakdowns?', 'oee', 'tpm', 'stoppages?', 'machine (losses|availability)', 'utili[sz]ation'],
      a: 'We tackle downtime from both sides: OEE and loss analysis, TPM and focused improvement on the shop floor, plus downtime dashboards and, where good data exists, downtime forecasting.', l: [['services.html#operations', 'Operations & people'], ['services.html#automation', 'Dashboards & AI']] },
    { p: ['chat ?bots?', 'voice (agents?|bots?|ai)', 'ai agents?', 'agents?', 'assistants?', 'llm', 'gpt'],
      a: 'We build chat and voice agents that answer, draft and route work within clear limits, with a person approving what matters. The voice and chat assistant on this website is one example.', l: [['work.html#built', 'Systems we have built'], ['services.html#automation', 'AI agents & assistants']] },
    { p: ['maintenance', 'maintain', 'care plan', 'updates?', 'backups?', 'support for (my|our) (site|website)'],
      a: 'Our website care plans keep your site current, secure and working: content and page updates, software and security updates, backups, form, link and speed checks, and fixes, with one contact for every change. What a plan covers and costs is agreed in writing.', l: [['services.html#websites', 'Website maintenance & support']] },
    { p: ['websites?', 'web ?sites?', 'web design', 'landing page', 'hosting', 'domain', 'payments?', 'bookings?', 'e-?commerce'],
      a: 'We plan and build business websites around your customers, with enquiry forms to your inbox or CRM, online payments and bookings, cloud hosting, and ongoing care plans.', l: [['services.html#websites', 'Websites & software']] },
    { p: ['custom software', 'software', 'apps?', 'application', 'internal tools?', 'portal'],
      a: 'We build custom business software when off-the-shelf tools do not fit: web apps and internal tools, connected to your systems, tested and handed over as agreed.', l: [['services.html#websites', 'Websites & software']] },
    { p: ['(see|watch|show me|have) (a |an |your )?(company |intro |introduction )?(videos?|films?)( about (leanova|you|your company))?', '(videos?|films?) (about|of|on) (leanova|you|your company)', 'intro(duction)? (video|film)'],
      a: 'There is no company video on this website at the moment. Our About page explains who we are and how we work. We also make AI-generated explainer, training and marketing videos for clients.', l: [['about.html', 'About us'], ['services.html#websites', 'AI-generated video']] },
    { p: ['videos?', 'films?', 'animation', 'explainer', '(training|marketing|explainer|product|promo\\w*) videos?', 'make (a |an )?videos?'],
      a: 'We make AI-generated explainer, training and marketing videos, scoped per project.', l: [['services.html#websites', 'AI-generated video']] },
    { p: ['iso', 'iatf', '9001', '14001', '45001', 'certification', 'audit\\w*', 'zed'],
      a: 'We help set up and improve ISO and IATF quality systems and prepare for ZED. Our founder is an ISO 9001, 14001 and 45001 Lead Auditor. The certificate itself is issued by an accredited certification body.', l: [['services.html#operations', 'Quality excellence'], ['founder.html', 'Our founder']] },
    { p: ['lean', 'six sigma', 'kaizen', '5s', 'smed', 'vsm', 'value stream', 'quality', 'productivity', 'defects?', 'training', 'operational excellence'],
      a: 'This is where Leanova began: Lean transformation, quality excellence, productivity improvement and practical training, led by a founder with 30+ years on the shop floor.', l: [['services.html#operations', 'Operations & people']] },
    { p: ['asf', 'adaptive systems', 'analysis workspace', 'framework'],
      a: 'Our improvement method is an adaptive loop: observe, decide, execute, feedback, learn, adapt. It is based on our Adaptive Systems Framework (ASF™). The business analysis workspace (pilot) reads your documents and website together and returns an evidence-backed report as PDF, PowerPoint, CSV or Markdown.', l: [['asf.html#demo', 'Try the walkthrough'], ['contact.html#asf', 'Request pilot access']] },
    { p: ['pharma\\w*', 'pharmaceuticals?', 'gmp', 'capa', 'deviations?'],
      a: 'Our founder\'s industry experience includes pharmaceuticals, and we work across manufacturing and healthcare, for example shortening the time from a deviation being found to its CAPA being closed.', l: [['industries.html', 'Industries'], ['contact.html#experts', 'Talk to our experts']] },
    { p: ['industr(y|ies)', 'sectors?', 'manufactur\\w*', 'factory', 'factories', 'plants?', 'logistics', 'healthcare', 'hospitals?', 'retail', 'finance', 'education'],
      a: 'We work across manufacturing, logistics & supply chain, healthcare, education, retail, finance and technology.', l: [['industries.html', 'Industries']] },
    { p: ['replace (my |our )?(staff|people|team|employees|jobs?)', 'job losses', 'layoffs?', 'redundan\\w*'],
      a: 'No. The aim is to take repetitive work off your people so they can focus on customers and decisions. Important steps always wait for a person to approve them.', l: [] },
    { p: ['data', 'privacy', 'secure', 'security', 'confidential\\w*', 'safe', 'gdpr', 'nda'],
      a: 'We only use what we need for the work and agree access before we start. Enquiry details are handled as set out in our privacy policy, and the business analysis workspace is built for confidential company material. Ask us if you need an NDA.', l: [['privacy.html', 'Privacy policy']] },
    { p: ['outside india', 'international\\w*', 'abroad', 'overseas', 'other countr\\w*', 'remote\\w*', 'usa', 'uk', 'europe', 'dubai', 'uae'],
      a: 'We can discuss projects outside India. Time zones, delivery arrangements and any on-site work are agreed for each project.', l: [['contact.html#experts', 'Talk to our experts']] },
    { p: ['jobs?', 'careers?', 'intern\\w*', 'hiring', 'vacanc\\w*', 'work (at|for) leanova', 'join (you|leanova|your team)'],
      a: 'We do not list openings on this website. You are welcome to write to info@leanovaopexsolutions.com with your details.', l: [] },
    { p: ['where are you', 'located', 'location', 'address', 'office', 'hyderabad', 'visit you'],
      a: 'Our registered office is in Ameenpur, Hyderabad, Telangana. Full address: H.No. 5-12/424 B, Road No. 2, Near Sai Baba Temple, Ameenpur, Hyderabad 502032.', l: [['contact.html', 'Contact us']] },
    { p: ['contact', 'email', 'call', 'phone', 'whats ?app', 'talk to (someone|a person|a human|an expert)', 'speak to', 'reach you', 'get in touch'],
      a: 'Email ' + EMAIL + ' or call/WhatsApp ' + PHONE + '. We usually reply within one working day. You can also use the form on our contact page.', l: [['contact.html#experts', 'Talk to our experts']] }
  ];
  var FAQ_RX = FAQ.map(function (f) { return f.p.map(function (x) { return new RegExp('(^|[^a-z0-9])(' + x + ')(?![a-z0-9])', 'i'); }); });
  var PUBLIC_SERVICE_FAQ = {
    overview: { text: "Leanova helps businesses improve how work gets done with Lean consulting, automate repetitive steps, build websites and custom business software, and host enterprise applications on Azure. We start with the process and agree the scope before work begins.", links: [['services.html', 'Our services'], ['services.html#cloud', 'Enterprise Azure hosting']] },
    hosting: { text: "Leanova can host new or existing enterprise applications on Microsoft Azure, sized for normal demand and able to scale as usage grows. If agreed, we can set up private access for internal applications and separate public and private traffic. We scope access, monitoring and ongoing support for each project.", links: [['services.html#cloud', 'Enterprise Azure hosting'], ['contact.html#project', 'Discuss your project']] },
    foundry: { text: "Leanova can design and build AI agents and workflows using Microsoft Foundry and Azure. Our U.S. cloud expertise and India engineering team work together on design and delivery. We agree what the agent can access, who approves important actions, and what must be tested before launch. Leanova is independent and does not claim Microsoft partner status.", links: [['ai-agents-microsoft-foundry.html', 'AI agents on Azure and Microsoft Foundry'], ['contact.html#project', 'Discuss your project']] },
    readiness: { text: "Our agent readiness review takes one week, at a fixed price agreed in writing. We review one AI agent or pilot against six checks: identity, tool access, audit trail, spend limits, evaluation and network. Access is read-only and we change nothing. You get a written report in plain language, a fix plan with effort estimates, and a walkthrough with your team.", links: [['ai-agents-microsoft-foundry.html#review', 'See the readiness review'], ['contact.html#review', 'Book the one-week review']] },
    reception: { text: "The Leanova AI receptionist can answer approved questions by voice on your website and collect a request for your team to review. Visitor chat is still in testing. Your team confirms appointments. Phone lines, calendars and WhatsApp are scoped and tested separately. For clinics, use routine questions only: no medical advice, patient information or emergency handling.", links: [['hospital-ai-receptionist.html', 'Receptionist workflow']] },
    clinic: { text: "This assistant can explain Leanova’s front-desk service, but does not accept patient details, give medical advice, or handle urgent requests. Contact your clinic directly for appointments or care. If it’s an emergency, contact your local emergency services.", links: [] }
  };
  function faqAnswer(q) {
    var s = ' ' + String(q).toLowerCase().replace(/[’']/g, '').replace(/leanova opex( solutions)?/g, 'leanova') + ' ';
    if (/\b(?:my (?:symptoms?|diagnosis|prescription)|patient (?:details|records?|data|information)|medical advice|urgent care|medical emergency|(?:book|cancel|reschedule|confirm) (?:my |an? )?(?:hospital |clinic |doctors? )?appointment)\b/.test(s)
      && !/\b(?:receptionist|leanova (?:service|offer)|front desk)\b/.test(s)) return PUBLIC_SERVICE_FAQ.clinic;
    if (/\breadiness reviews?\b|\bone[-– ]week review\b/.test(s) || (/\breadiness (?:assessment|check)s?\b/.test(s) && /\b(?:ai|agents?|foundry)\b/.test(s))) return PUBLIC_SERVICE_FAQ.readiness;
    var diagnostic = /order[-– ]to[-– ]delivery|\bdiagnostic\b/.test(s);
    var discovery = /discovery call|(?:book|request|arrange|schedule) (?:a |an )?(?:call|meeting|consultation)/.test(s);
    var pricing = /\b(?:pricing|price|cost|fees?|quote|budget|ballpark|economics|margin|rate card)\b|how much/.test(s);
    if (diagnostic || discovery || pricing) {
      var reply = [];
      if (diagnostic && (!discovery && !pricing || /include|deliverable|receive|expect|what is|how does/.test(s))) reply.push(diagnosticSummary);
      if (pricing) reply.push(privateQuote);
      if (discovery) reply.push(discoveryAnswer);
      return { text: reply.join('\n\n'), links: diagnostic && !discovery && !pricing
        ? [['order-to-delivery-diagnostic.html', 'See the diagnostic'], [project, 'Request a discovery call']]
        : [[project, 'Request a discovery call']] };
    }
    if (/\b(?:foundry|microsoft partner(?:ship)?)\b|\b(?:u\.?s\.?|usa|united states)\b.*\b(?:india|engineer\w*|cloud|azure)\b|\bindia\b.*\b(?:u\.?s\.?|usa|united states)\b/.test(s)) return PUBLIC_SERVICE_FAQ.foundry;
    if (/\b(?:azure|enterprise host\w*|managed host\w*|cloud host\w*|private (?:access|network\w*)|host (?:our |my |an |the )?(?:applications?|apps?))\b/.test(s)) return PUBLIC_SERVICE_FAQ.hosting;
    if (/\b(?:ai receptionist|receptionists?|(?:hospital|clinic) front desk|web voice)\b|\b(?:hospital|clinic)\b.{0,48}\bappointments?\b|\bappointments?\b.{0,48}\b(?:hospital|clinic)\b/.test(s)) return PUBLIC_SERVICE_FAQ.reception;
    if (/\b(?:what (?:can|do) you (?:offer|do)|what does leanova (?:offer|do)|what is leanova|about leanova|tell me about leanova|who are you|do you offer (?:lean|automation|consulting))\b/.test(s)
    ) return PUBLIC_SERVICE_FAQ.overview;
    var best = -1, score = 0;
    FAQ_RX.forEach(function (rxs, i) {
      var n = 0;
      var seen = {};
      rxs.forEach(function (rx) { var m = rx.exec(s); if (m && !seen[m[2]]) { seen[m[2]] = 1; n += m[2].length; } });
      if (n > score) { score = n; best = i; }
    });
    if (best < 0) return { text: 'I can help with our services, how we work, pricing, the business analysis workspace and how to reach us. For anything specific to your business, our team can answer directly.', links: [['contact.html#experts', 'Talk to our experts']] };
    return { text: FAQ[best].a, links: FAQ[best].l };
  }

  var reviewMode = SCRIPT && SCRIPT.hasAttribute('data-local-review');
  var project = 'contact.html#project';
  var privacy = 'https://leanovaopexsolutions.com/privacy.html#assistant';
  /* Two separate launchers, stacked bottom-right: voice above, chat below. */
  var dock = document.createElement('div');
  dock.className = 'la-dock';
  function makeLauncher(mode, icon, label) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'la-launch' + (mode === 'voice' ? ' la-launch-voice' : '');
    b.setAttribute('aria-haspopup', 'dialog');
    b.setAttribute('aria-controls', 'la-assistant');
    b.innerHTML = ic(icon) + '<span>' + label + '</span>';
    dock.appendChild(b);
    return b;
  }
  var voiceLauncher = makeLauncher('voice', 'mic', 'Talk to us');
  var chatLauncher = makeLauncher('chat', 'chat', 'Chat with us');

  var panel = document.createElement('dialog');
  panel.className = 'la-panel';
  panel.id = 'la-assistant';
  panel.setAttribute('aria-labelledby', 'la-title');
  panel.innerHTML = [
    '<header class="la-head">',
    '<img src="' + LOGO + '" alt="" width="42" height="42">',
    '<div><h2 id="la-title">Chat with Leanova</h2><p id="la-sub">Typed answers about services and enquiries</p></div>',
    '<button type="button" class="la-x" aria-label="Close assistant">&times;</button>',
    '</header>',
    '<section class="la-view" id="la-v-chat" aria-label="Text chat">',
    '<div class="la-chat-body">',
    '<div class="la-log" id="la-log" role="log" aria-label="Chat messages"></div>',
    '<div class="la-chips" id="la-chips" aria-label="Suggested questions"></div>',
    '</div>',
    '<form class="la-form" id="la-form"><label for="la-in">Your question</label>',
    '<div><input id="la-in" autocomplete="off" maxlength="600" placeholder="Ask about the diagnostic or our services"><button type="submit" id="la-send">Send</button></div><p>Keep sensitive information out of chat. <a href="' + privacy + '">Privacy policy</a></p></form>',
    '</section>',
    '<section class="la-view la-voice" id="la-v-voice" aria-label="Voice call" hidden>',
    '<div class="la-call">',
    '<span class="la-orb" id="la-orb" aria-hidden="true">' + ic('mic') + '</span>',
    '<div><h3 class="la-status" id="la-vstatus" role="status">Ready to talk</h3>',
    '<p id="la-vsub">' + (reviewMode ? 'Local demo. No microphone or provider connection.' : 'We’ll ask to use your microphone when you start.') + '</p></div>',
    '</div>',
    '<button type="button" class="la-vbtn" id="la-vbtn">' + ic('mic') + (reviewMode ? 'Try sample call' : 'Start voice call') + '</button>',
    '<div id="la-vnote"></div>',
    '<p class="la-privacy">' + (reviewMode ? 'Sample conversation for UI review.' : 'Our voice provider processes and stores call audio and transcripts. Leanova may review them. Avoid sharing sensitive information.') + ' <a href="' + privacy + '">Privacy policy</a></p>',
    '<section class="la-transcript" id="la-transcript" aria-labelledby="la-transcript-title" hidden>',
    '<h3 id="la-transcript-title">Call transcript</h3>',
    '<div class="la-tx" id="la-tx" role="log" aria-label="Call transcript messages"></div>',
    '</section>',
    '</section>',
    '<footer class="la-foot"><a href="' + project + '">Request a discovery call <span aria-hidden="true">&rarr;</span></a><a href="tel:' + TEL + '">Call the team</a></footer>'
  ].join('');
  document.body.append(dock, panel);
  /* On narrower screens the launchers sit under the page heading instead of floating over content. The homepage has its own place for them. */
  var dockSlot = document.querySelector && !document.querySelector('[data-home-assistant-dock]') && (document.querySelector('main .page-hero .wrap') || document.querySelector('main .wrap') || document.querySelector('main'));
  if (dockSlot && window.matchMedia) {
    var narrow = window.matchMedia('(max-width: 1500px)');
    var placeDock = function () { var to = narrow.matches ? dockSlot : document.body; if (dock.parentNode !== to) to.appendChild(dock); };
    placeDock();
    if (narrow.addEventListener) narrow.addEventListener('change', placeDock);
  }

  var $ = function (id) { return document.getElementById(id); };
  var log = $('la-log'), form = $('la-form'), inp = $('la-in'), send = $('la-send');
  var openWhich = 'chat', returnFocus = null;

  function openPanel(which, trigger) {
    which = which === 'voice' ? 'voice' : 'chat';
    if (openWhich === 'voice' && which === 'chat') stopVoice();
    openWhich = which;
    $('la-v-chat').hidden = which !== 'chat';
    $('la-v-voice').hidden = which !== 'voice';
    $('la-title').textContent = which === 'voice' ? 'Talk to Leanova' : 'Chat with Leanova';
    $('la-sub').textContent = which === 'voice' ? 'Voice call with our AI assistant' : 'Typed answers about services and enquiries';
    if (!panel.open) {
      returnFocus = trigger || document.activeElement;
      panel.showModal();
      (which === 'voice' ? $('la-vbtn') : inp).focus();
    }
  }

  voiceLauncher.addEventListener('click', function () { openPanel('voice', voiceLauncher); });
  chatLauncher.addEventListener('click', function () { openPanel('chat', chatLauncher); });
  panel.querySelector('.la-x').addEventListener('click', function () { panel.close(); });
  panel.addEventListener('close', function () {
    stopVoice();
    if (returnFocus && returnFocus.isConnected) returnFocus.focus();
  });
  window.leanovaAssistant = { open: openPanel };

  /* ---------- Chat ---------- */
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  /* Optional data-pages="index,about,..." lists the pages this site has; links to other pages are remapped. */
  var PAGES = SCRIPT && SCRIPT.getAttribute('data-pages') ? SCRIPT.getAttribute('data-pages').split(',').map(function (x) { return x.trim(); }) : null;
  var REMAP = { founder: 'about', work: 'case-studies', capabilities: 'services', ventures: 'asf' };
  function safeHref(h) {
    h = String(h).trim();
    var m = /^([a-z0-9_-]+)\.html(#[a-z0-9_-]+)?$/i.exec(h); if (!m) return null;
    if (!PAGES || PAGES.indexOf(m[1]) > -1) return h;
    if (reviewMode) return 'https://leanovaopexsolutions.com/' + h;
    var alt = REMAP[m[1]];
    return (alt && PAGES.indexOf(alt) > -1) ? alt + '.html' : 'contact.html';
  }
  function bubble(cls) { var d = document.createElement('div'); d.className = 'la-msg ' + cls; log.appendChild(d); log.scrollTop = log.scrollHeight; return d; }
  function renderBot(el, text, links) {
    var parsed = [], body = String(text).replace(/^\s*LINK:\s*(\S+)\s*\|\s*(.+)$/gim, function (m, h, l) { parsed.push([h, l]); return ''; }).trim();
    links = (links || []).concat(parsed);
    var html = esc(body);
    var good = links.map(function (l) { var h = safeHref(l[0]); return h ? '<a href="' + h + '">' + esc(l[1]) + ' &rarr;</a>' : ''; }).join('');
    el.innerHTML = html + (good ? '<div class="la-links">' + good + '</div>' : '');
    log.scrollTop = log.scrollHeight;
  }

  var history = [], busy = false, samplerP = null, aiOff = false;
  function getSampler() {
    if (aiOff || reviewMode) return Promise.resolve(null);
    if (!samplerP) samplerP = (window.claude && typeof window.claude.use === 'function') ? window.claude.use('sample').catch(function () { return null; }) : Promise.resolve(null);
    return samplerP;
  }

  function ask(q) {
    q = String(q || '').trim(); if (!q || busy) return;
    busy = true; send.disabled = true; inp.value = '';
    $('la-chips').hidden = true;
    bubble('me').textContent = q;
    history.push({ who: 'Visitor', text: q });
    var out = bubble('bot'); out.textContent = 'Finding an answer…';
    getSampler().then(function (sample) {
      if (!sample) return offline();
      var convo = history.slice(-8).map(function (m) { return m.who + ': ' + m.text; }).join('\n');
      var prompt = RULES + '\n\nFACTS:\n' + KB + '\n\nCONVERSATION SO FAR:\n' + convo + '\n\nReply to the visitor\'s last message.';
      return sample(prompt, {
        cache: false, modelTier: 'quick',
        onText: function (p) { renderBot(out, p.text.replace(/^\s*LINK:.*$/gim, '')); }
      }).then(function (r) {
        renderBot(out, r.text || 'Sorry, I could not answer that. Our team can help directly.', r.text ? [] : [['contact.html#experts', 'Talk to our experts']]);
        history.push({ who: 'Assistant', text: (r.text || '').replace(/^\s*LINK:.*$/gim, '').trim() });
      }, function (err) {
        if (err && (err.code === 'not_granted' || err.code === 'unavailable')) aiOff = true;
        offline();
      });
    }).then(done, function () { offline(); done(); });

    function offline() { var a = faqAnswer(q); renderBot(out, a.text, a.links); history.push({ who: 'Assistant', text: a.text }); }
    function done() { busy = false; send.disabled = false; if (panel.open && openWhich === 'chat') inp.focus(); }
  }
  form.addEventListener('submit', function (e) { e.preventDefault(); ask(inp.value); });

  renderBot(bubble('bot'), 'Ask about Lean consulting, automation, software, enterprise Azure hosting, or our AI receptionist.');
  ['What does the diagnostic include?', 'How is pricing handled?', 'How do I request a discovery call?'].forEach(function (question) {
    var button = document.createElement('button');
    button.type = 'button';
    button.textContent = question;
    button.addEventListener('click', function () { ask(question); });
    $('la-chips').appendChild(button);
  });

  /* ---------- Voice (ElevenLabs Conversational AI) ---------- */
  var orb = $('la-orb'), vbtn = $('la-vbtn'), vstatus = $('la-vstatus'), vsub = $('la-vsub'), vnote = $('la-vnote'), tx = $('la-tx');
  var convo = null, connecting = false, sampleActive = false, sampleTimer = null;
  var inPreview = /(^|\.)claude\.ai$|claudeusercontent\.com$|claude\.site$/i.test(location.hostname);

  function note(html) { vnote.innerHTML = html ? '<div class="la-note">' + html + '</div>' : ''; }
  function setIdle(msg, sub) {
    orb.className = 'la-orb'; vstatus.textContent = msg || 'Ready to talk';
    if (sub) vsub.textContent = sub;
    vbtn.className = 'la-vbtn'; vbtn.innerHTML = ic('mic') + (reviewMode ? 'Try sample call' : 'Start voice call'); vbtn.disabled = false;
  }
  function addTx(who, text) {
    /* The agent's text carries delivery cues for the voice, such as [gentle] or
       [friendly]. They are for the speech engine, not the visitor, so drop them.
       A transcript of silence arrives as "..."; skip it. */
    text = String(text || '').replace(/\[[a-z][a-z ,'-]{0,30}\]\s*/gi, '').trim();
    if (!text || /^[.\u2026\s]+$/.test(text)) return;
    var d = document.createElement('div'); d.className = 'la-msg ' + (who === 'user' ? 'me' : 'bot'); var speaker = document.createElement('strong');
    speaker.textContent = who === 'user' ? 'You' : 'Leanova assistant';
    var words = document.createElement('p');
    words.textContent = text;
    d.append(speaker, words);
    $('la-transcript').hidden = false;
    tx.appendChild(d);
    d.scrollIntoView({ block: 'nearest' });
  }

  if (!ELEVENLABS_AGENT_ID) {
    note('Voice agent not connected yet. Please use chat, or call us.');
  } else if (inPreview) {
    note('This preview blocks microphone access, so the voice call runs only on the live site (leanovaopexsolutions.com).');
  }

  function loadSdk() {
    return import('https://cdn.jsdelivr.net/npm/@elevenlabs/client@1.36.1/+esm').then(function (m) { return m.Conversation; });
  }

  /* Each call attempt gets an id. Closing the panel (or the page) bumps the id,
     so an attempt still waiting on the microphone, the SDK or ElevenLabs is
     abandoned at whatever step it has reached, and a session that connects
     after the visitor left is ended immediately instead of running unseen. */
  var attempt = 0;
  function stopSession(c) { if (c) { try { c.endSession(); } catch (e) {} } }

  /* Silence hang-up: while the agent is listening, if the visitor says nothing
     for SILENCE_MS the call is ended, so an abandoned call stops using credits.
     The timer pauses while the agent speaks and restarts whenever the
     visitor's voice is detected. */
  var SILENCE_MS = 10000, silenceTimer = null;
  function clearSilence() { if (silenceTimer) { clearTimeout(silenceTimer); silenceTimer = null; } }
  function armSilence() {
    clearSilence();
    silenceTimer = setTimeout(function () {
      silenceTimer = null;
      if (convo || connecting) stopVoice('Call ended after 10 seconds of silence');
    }, SILENCE_MS);
  }

  function resetTranscript() {
    tx.replaceChildren();
    $('la-transcript').hidden = true;
  }

  function startSample() {
    resetTranscript();
    sampleActive = true;
    vstatus.textContent = 'Sample in progress';
    vsub.textContent = 'Example transcript for an Order-to-Delivery enquiry.';
    orb.className = 'la-orb live';
    vbtn.className = 'la-vbtn end';
    vbtn.textContent = 'End sample';
    addTx('ai', 'Hello, this is Leanova’s AI assistant. What would you like to know?');
    addTx('user', 'What does the Order-to-Delivery Diagnostic include?');
    sampleTimer = setTimeout(function () {
      addTx('ai', diagnosticSummary);
      addTx('user', 'How can I request a discovery call?');
      addTx('ai', discoveryAnswer);
      stopVoice('Sample complete');
    }, 800);
  }

  function startVoice() {
    if (!ELEVENLABS_AGENT_ID) { note('Voice agent not connected yet. Please use chat, or call ' + esc(PHONE) + '.'); return; }
    if (connecting || convo) return;
    resetTranscript();
    var id = ++attempt;
    var current = function () { return id === attempt; };
    connecting = true; vstatus.textContent = 'Connecting\u2026'; note('');
    vbtn.className = 'la-vbtn end'; vbtn.innerHTML = 'Cancel'; vbtn.disabled = false;
    var mic = (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) ? navigator.mediaDevices.getUserMedia({ audio: true }) : Promise.reject(new Error('nomic'));
    mic.then(function (stream) {
      stream.getTracks().forEach(function (t) { t.stop(); });
      if (!current()) throw { cancelled: true };
      return loadSdk();
    }).then(function (Conversation) {
      if (!current()) throw { cancelled: true };
      return Conversation.startSession({
        agentId: ELEVENLABS_AGENT_ID,
        /* Use the WebSocket connection. The SDK's default (WebRTC) does not carry the
           page's origin, so the agent's allowed-domains check rejects it and the call
           drops the moment it connects. The WebSocket handshake carries the origin. */
        connectionType: 'websocket',
        onConnect: function () {
          if (!current()) return;
          connecting = false; orb.className = 'la-orb live'; vstatus.textContent = 'Listening\u2026';
          vsub.textContent = 'Speak naturally. The call ends after 10 seconds of silence.';
          vbtn.className = 'la-vbtn end'; vbtn.innerHTML = 'End call'; vbtn.disabled = false;
          armSilence();
        },
        onDisconnect: function () { if (!current()) return; clearSilence(); convo = null; connecting = false; setIdle('Call ended', 'Start again any time, or close this and use Chat with us.'); },
        onModeChange: function (m) {
          if (!current()) return;
          var speaking = m && m.mode === 'speaking';
          orb.className = 'la-orb live' + (speaking ? ' speaking' : '');
          vstatus.textContent = speaking ? 'Leanova is speaking\u2026' : 'Listening\u2026';
          if (speaking) clearSilence(); else armSilence();
        },
        onVadScore: function (v) { if (current() && v && v.vadScore > 0.5 && silenceTimer) armSilence(); },
        onMessage: function (m) {
          if (!m || !current()) return;
          var user = (m.role || m.source) === 'user';
          if (user && silenceTimer) armSilence();
          addTx(user ? 'user' : 'ai', m.message);
        },
        onError: function (e) { console.warn('[Leanova voice]', e); }
      });
    }).then(function (c) {
      if (!current()) { stopSession(c); return; }
      convo = c;
    }, function (err) {
      if (!current() || (err && err.cancelled)) return;
      connecting = false; console.warn('[Leanova voice]', err);
      var denied = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError' || err.message === 'nomic');
      setIdle('Voice call unavailable', denied
        ? 'Microphone access was blocked. Allow the microphone for this site and try again, or use chat.'
        : 'We could not connect the voice agent just now. Please try again, use chat, or call us.');
      if (inPreview) note('This preview blocks microphone access, so the voice call runs only on the live site (leanovaopexsolutions.com).');
    });
  }
  /* Ends an active call and cancels one still connecting. */
  function stopVoice(msg) {
    var hadCall = !!convo || connecting || sampleActive;
    clearTimeout(sampleTimer);
    sampleActive = false;
    clearSilence();
    attempt++;
    var c = convo; convo = null; connecting = false;
    stopSession(c);
    if (hadCall) setIdle(msg || (reviewMode ? 'Sample ended' : 'Call ended'), 'Start again any time, or close this and use Chat with us.');
  }
  vbtn.addEventListener('click', function () {
    if (sampleActive) stopVoice('Sample ended');
    else if (reviewMode) startSample();
    else if (convo || connecting) stopVoice(connecting && !convo ? 'Call cancelled' : 'Call ended');
    else startVoice();
  });
  window.addEventListener('pagehide', function () { stopVoice(); });

  /* Any element with data-open-assistant="chat|voice" opens the panel. */
  document.querySelectorAll('[data-open-assistant]').forEach(function (el) {
    el.addEventListener('click', function (e) { e.preventDefault(); openPanel(el.getAttribute('data-open-assistant') || 'chat', el); });
  });
})();
