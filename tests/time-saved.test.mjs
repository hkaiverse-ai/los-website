import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=n=>fs.readFileSync(new URL('../'+n,import.meta.url),'utf8');
test('results section shows undated engineering totals, labels projections and client estimates, and explains the method',()=>{
 const home=read('index.html'),start=home.indexOf('<section class="ch-results" id="time-saved"'),section=home.slice(start,home.indexOf('</section>',start));
 assert.ok(start>home.indexOf('id="how-we-help"')&&start<home.indexOf('id="catalogue"'));
 assert.equal((section.match(/<li>/g)||[]).length,7);
 assert.doesNotMatch(section,/\b20\d\d\b|\b(?:Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\b/);
 assert.match(section,/Projected at about 1,800 a year/);
 assert.match(section,/yearly release figure is a projection/);
 assert.equal((section.match(/<small>Estimate/g)||[]).length,3);
 assert.match(section,/not measured results/);
 assert.doesNotMatch(section,/all tests pass|everything is blocked/i);
 assert.match(section,/<details class="ch-method"><summary>How we counted<\/summary>/);
 assert.match(read('cohesive-home.css'),/\.ch-stats\{grid-template-columns:repeat\(4,minmax\(0,1fr\)\)\}/);
});
test('homepage leads with the improvement loop and presents voice AI as one of four automation services',()=>{
 const home=read('index.html');
 assert.ok(home.indexOf('id="asf-loop"')>home.indexOf('id="ch-heading"')&&home.indexOf('id="asf-loop"')<home.indexOf('id="how-we-help"'));
 for(const stage of ['Observe','Decide','Execute','Feedback','Learn','Adapt'])assert.ok(home.includes('<li><strong>'+stage+'</strong>'),stage);
 const grid=home.match(/<div class="ch-ai-grid">([\s\S]*?)<\/div>/)[1];
 assert.equal((grid.match(/<a /g)||[]).length,4);assert.match(grid,/id="ai-receptionist"[^>]*><strong>Voice AI/);
 assert.match(home,/We agree each connection with you and test it before it goes live/);assert.match(home,/<h2 id="ch-how-heading">Infinite problems\. One solution\.<\/h2>/);assert.equal((home.match(/<nav class="ch-problems"[\s\S]*?<\/nav>/)[0].match(/<a /g)||[]).length,8);
});
test('three products are marketed with a working next step, and sign-in is offered only where it is live',()=>{
 const home=read('index.html'),start=home.indexOf('id="products"'),section=home.slice(start,home.indexOf('</section>',start));
 assert.equal((section.match(/<article /g)||[]).length,3);
 for(const href of ['sales.html','inventory.html'])assert.ok(section.includes('href="'+href+'"'),href);
 assert.deepEqual([...section.matchAll(/href="(https:[^"]+)"/g)].map(m=>m[1]),['https://aireceptionist.leanovaopexsolutions.com/login']);
 assert.equal((section.match(/Customer sign-in opens later/g)||[]).length,2);
});
test('this site has no open sign-up: only the receptionist is early access, and sales and stock take interest through the enquiry form',()=>{
 const home=read('index.html'),services=read('services.html'),start=home.indexOf('id="products"'),section=home.slice(start,home.indexOf('</section>',start));
 assert.deepEqual([...section.matchAll(/href="(contact[^"]+)">([^<]+)</g)].map(m=>m.slice(1)),[['contact.html?solution=sales#project','Register your interest'],['contact.html?solution=inventory#project','Register your interest'],['contact.html?solution=voice#project','Request early access']]);
 for(const page of [home,services]){assert.doesNotMatch(page,/Start free|\/signup"/);assert.doesNotMatch(page,/<b>AI receptionist<\/b>(?:(?!<div><div>)[\s\S])*<span class="tag">Live</);}
 assert.match(section,/<span class="tag">Early access<\/span><h3>AI receptionist/);assert.match(services,/Early access = ask us, and we set it up and test it with you first\./);
 const route=read('enquiry-route.js'),form=read('contact.js');for(const topic of ['sales','inventory','voice']){assert.match(route,new RegExp("'"+topic+"'"));assert.match(form,new RegExp('\\b'+topic+': \\['));}
});
test('proof names both as Leanova’s own, keeps hours as estimates and shows the sum',()=>{
 const home=read('index.html'),start=home.indexOf('id="proof"'),s=home.slice(start,home.indexOf('</section>',start));
 assert.match(s,/A Leanova venture<\/span><h3>HKAIVERSE/);assert.match(s,/A Leanova product<\/span><h3>AI receptionist/);
 assert.equal((s.match(/~\d+ h<\/strong>/g)||[]).length,(s.match(/<small>Estimate:/g)||[]).length);
 assert.doesNotMatch(s,/\bclients?\b|proven hours|measured|ASF/i);assert.match(home,/1,400 releases &times; an assumed 30 minutes/);
});
test('the homepage shows AI automation and software products early, and separates custom work from products',()=>{
 const home=read('index.html'),bar=home.match(/<nav class="ch-bar"[\s\S]*?<\/nav>/)[0];
 assert.equal((bar.match(/<a /g)||[]).length,8);assert.match(bar,/href="services\.html#automation"><strong>AI &amp; business automation/);assert.match(bar,/href="#products"><strong>Software products \(SaaS\)/);
 assert.ok(home.indexOf('id="ai-services"')<home.indexOf('id="time-saved"'));assert.ok(home.indexOf('data-home-assistant-dock')<home.indexOf('class="ch-bar"'));
 assert.match(home,/Need something made only for you\? See <a class="link" href="services\.html#software">custom software/);
});
