import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mount,flush} from './contact-fixture.mjs';
const target='https://sales.leanovaopexsolutions.com/contact.html';
for(const hostname of ['leanovaopexsolutions.com','www.leanovaopexsolutions.com'])test('main fallback exposes a new-tab online form only after unavailable readiness: '+hostname,async()=>{
 const m=mount({hostname,search:'?solution=inventory&email=private%40example.invalid&next=https://foreign.invalid/&utm_source=linkedin',hash:'#project',referrer:'https://foreign.invalid/private?name=private'});
 assert.equal(m.get('hosted-enquiry').hidden,true);m.fill();const draft=m.fields.map(x=>[x.value,x.checked]);await m.ready(false);
 assert.equal(m.get('hosted-enquiry').hidden,false);assert.equal(m.get('hosted-enquiry-link').href,target+'?solution=inventory#project');
 assert.match(m.get('contact-availability').textContent,/sales site/);assert.equal(m.get('submit-btn').hidden,true);assert.equal(m.get('email-enquiry').hidden,false);
 assert.deepEqual(m.fields.map(x=>[x.value,x.checked]),draft);assert.equal(m.resets,0);assert.equal(m.location.href,undefined);assert.equal(m.posts().length,0);assert.deepEqual(m.requests.map(x=>x.url),['/api/enquiries/status']);
});
for(const hostname of ['sales.leanovaopexsolutions.com','inventory.leanovaopexsolutions.com','leanovaopexsolutions.com.foreign.invalid','localhost',''])test('unavailable non-main host never offers a self-loop or unsolicited destination: '+hostname,async()=>{
 const m=mount({hostname});await m.ready(false);assert.equal(m.get('hosted-enquiry').hidden,true);assert.equal(m.get('email-enquiry').hidden,false);
});
test('available same-origin form keeps its submission and hides the hosted fallback',async()=>{
 const m=mount();await m.ready(true);assert.equal(m.get('hosted-enquiry').hidden,true);assert.equal(m.get('submit-btn').disabled,false);assert.equal(m.get('email-enquiry').hidden,true);
});
for(const outcome of ['404','network','malformed'])test('readiness '+outcome+' offers the main fallback without claiming acceptance',async()=>{
 const m=mount();if(outcome==='network')m.status.reject(Error('synthetic unavailable'));else m.status.resolve({ok:outcome!=='404',json:()=>Promise.reject(Error('synthetic invalid JSON'))});await flush();
 assert.equal(m.get('hosted-enquiry').hidden,false);assert.equal(m.get('result').hidden,true);assert.equal(m.posts().length,0);assert.equal(m.get('submit-btn').disabled,true);
});
test('only approved topic and fragment enums survive; current hash changes are bounded',async()=>{
 const topics=['hospital','inventory','sales','store','procurement','voice','lean','automation','foundry','diagnostic','service'];
 for(const solution of topics){const m=mount({search:'?solution='+solution+'&message=private',hash:'#review'});await m.ready(false);assert.equal(m.get('hosted-enquiry-link').href,target+'?solution='+solution+'#review');}
 for(const solution of ['__proto__','unknown','https://foreign.invalid/','private@example.invalid']){const m=mount({search:'?solution='+encodeURIComponent(solution)+'&name=private',hash:'#private@example.invalid'});await m.ready(false);assert.equal(m.get('hosted-enquiry-link').href,target+'#experts');}
 const m=mount({search:'?solution=sales'});await m.ready(false);for(const hash of ['#experts','#project','#review','#asf']){m.hash(hash);assert.equal(m.get('hosted-enquiry-link').href,target+'?solution=sales'+hash);}m.hash('#project?email=private');assert.equal(m.get('hosted-enquiry-link').href,target+'?solution=sales#project');
});
test('real anchor explicitly isolates its new tab and suppresses referrer data',()=>{
 const html=readFileSync(new URL('../contact.html',import.meta.url),'utf8');const link=html.match(/<a\b[^>]*id="hosted-enquiry-link"[^>]*>/)?.[0];assert.ok(link);for(const attr of ['target="_blank"','rel="noopener noreferrer"','referrerpolicy="no-referrer"','aria-describedby="hosted-enquiry-note"'])assert.ok(link.includes(attr),attr);assert.match(html,/Opens in a new tab\. Details entered here are not transferred\./);
});

test('selected enquiry tabs update the hosted mode and preserve the current draft',async()=>{
 for(const initialHash of ['', '#project', '#review', '#asf']){
  const m=mount({search:'?solution=inventory&email=private%40example.invalid',hash:initialHash});await m.ready(false);m.fill();const draft=m.fields.map(x=>[x.value,x.checked]);
  m.click('tab-experts');assert.equal(m.get('hosted-enquiry-link').href,target+'?solution=inventory#experts');
  m.click('tab-project');assert.equal(m.get('hosted-enquiry-link').href,target+'?solution=inventory'+(['#review','#asf'].includes(initialHash)?initialHash:'#project'));
  assert.deepEqual(m.fields.map(x=>[x.value,x.checked]),draft);assert.equal(m.posts().length,0);assert.equal(m.resets,0);
 }
});
