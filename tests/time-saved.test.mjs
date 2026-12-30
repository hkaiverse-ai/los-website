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
test('homepage names each service once, in three groups, then shows the improvement loop',()=>{
 const home=read('index.html'),groups=home.match(/<div class="ch-groups">([\s\S]*?)<\/div>/)[1],links=[...groups.matchAll(/href="([^"]+)"/g)].map(m=>m[1]);
 assert.ok(home.indexOf('id="how-we-help"')<home.indexOf('id="asf-loop"')&&home.indexOf('id="asf-loop"')<home.indexOf('id="products"'));
 for(const stage of ['Observe','Decide','Execute','Feedback','Learn','Adapt'])assert.ok(home.includes('<li><strong>'+stage+'</strong>'),stage);
 assert.equal((groups.match(/<article>/g)||[]).length,3);assert.equal(new Set(links).size,links.length,'no service is listed twice');
 for(const href of links)if(href!=='services.html#software')assert.equal(home.split('href="'+href+'"').length-1,1,href+' is linked once on the homepage');
 for(const gone of ['ch-bar','ch-problems','ch-ai-grid','ch-quick-paths','hr-library'])assert.ok(!home.includes('class="'+gone+'"'),gone);
 assert.match(home,/We agree each connection with you and test it before it goes live/);
});
test('three services can be tried, each with a working next step, and sign-in is offered only where it is live',()=>{
 const home=read('index.html'),start=home.indexOf('id="products"'),section=home.slice(start,home.indexOf('</section>',start));
 assert.equal((section.match(/<article /g)||[]).length,3);
 for(const href of ['sales.html','inventory.html'])assert.ok(section.includes('href="'+href+'"'),href);
 assert.deepEqual([...section.matchAll(/href="(https:[^"]+)"/g)].map(m=>m[1]),['https://aireceptionist.leanovaopexsolutions.com/login','https://aireceptionist.leanovaopexsolutions.com/']);
 assert.equal((section.match(/Customer sign-in opens later/g)||[]).length,2);
});
test('this site has no open sign-up: only the receptionist is early access, and sales and stock take interest through the enquiry form',()=>{
 const home=read('index.html'),services=read('services.html'),start=home.indexOf('id="products"'),section=home.slice(start,home.indexOf('</section>',start));
 assert.deepEqual([...section.matchAll(/href="(contact[^"]+)">([^<]+)</g)].map(m=>m.slice(1)),[['contact.html?solution=sales#project','Register your interest'],['contact.html?solution=inventory#project','Register your interest'],['contact.html?solution=voice#project','Request early access']]);
 for(const page of [home,services]){assert.doesNotMatch(page,/Start free|\/signup"/);assert.doesNotMatch(page,/<b>AI receptionist<\/b>(?:(?!<div><div>)[\s\S])*<span class="tag">Live</);}
 assert.match(section,/<span class="tag">Early access<\/span><h3>AI receptionist/);assert.match(services,/Early access = ask us, and we set it up and test it with you first\./);
 const route=read('enquiry-route.js'),form=read('contact.js');for(const topic of ['sales','inventory','voice']){assert.match(route,new RegExp("'"+topic+"'"));assert.match(form,new RegExp('\\b'+topic+': \\['));}
});
test('HKAIVERSE is named once as a Leanova venture, with no unexplained hours',()=>{
 const home=read('index.html');
 assert.match(home,/A Leanova venture<\/span><h3>HKAIVERSE/);assert.equal((home.match(/<h3>HKAIVERSE<\/h3>/g)||[]).length,1);
 assert.equal((home.match(/<h3>AI receptionist<\/h3>/g)||[]).length,1);assert.doesNotMatch(home,/~700 h|proven hours/);
});
test('the homepage presents services, not products, and shows them before results',()=>{
 const home=read('index.html');
 assert.ok(home.indexOf('id="products"')<home.indexOf('id="time-saved"'));
 for(const page of [home,read('services.html')])assert.doesNotMatch(page.replace(/<script[\s\S]*?<\/script>|<[^>]+>/g,' '),/\b(?:our|software) products?\b|SaaS/i);
 assert.match(home,/Need something made only for you\? See <a class="link" href="services\.html#software">custom software/);
});
