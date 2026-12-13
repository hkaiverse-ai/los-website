import test from 'node:test';import assert from 'node:assert/strict';import vm from 'node:vm';import fs from 'node:fs';
const helper=fs.readFileSync(new URL('../organic-post.js',import.meta.url),'utf8');
const code=fs.readFileSync(new URL('../enquiry-route.js',import.meta.url),'utf8');
function mount(href){const url=new URL(href),events={},replaced=[],links=[];const location={href,hostname:url.hostname,replace:x=>replaced.push(x)};const document={addEventListener:(n,fn)=>events[n]=fn,querySelectorAll:()=>links};vm.runInNewContext(helper+'\n'+code,{location,document,URL,URLSearchParams});return{events,replaced,links};}
const base='https://leanovaopexsolutions.com/';
test('legacy apex contact redirects synchronously before any delayed form work; only bounded context survives',()=>{const m=mount(base+'contact.html?solution=inventory&utm_source=GOOGLE&email=private%40example.test&message=secret&return=https://evil.test#project');assert.deepEqual(m.replaced,['https://sales.leanovaopexsolutions.com/contact.html?solution=inventory&utm_source=google#project']);assert.deepEqual(Object.keys(m.events),[])});
test('unknown topics, channels, hashes and destination inputs cannot become redirects or PII',()=>{const m=mount(base+'contact.html?solution=__proto__&utm_source=secret&redirect=https://evil.test#name@example.test');assert.deepEqual(m.replaced,['https://sales.leanovaopexsolutions.com/contact.html'])});
test('Sales and other server-capable aliases retain their own form and readiness behaviour',()=>{for(const host of ['sales','inventory','store']){const m=mount('https://'+host+'.leanovaopexsolutions.com/contact.html#experts');assert.deepEqual(m.replaced,[]);assert.deepEqual(Object.keys(m.events),[])}});
test('homepage and dynamically rendered contacts become ordinary same-tab links, unrelated destinations stay unchanged',()=>{const m=mount(base+'?utm_source=linkedin&name=secret');function link(href){return{href,removed:[],removeAttribute(x){this.removed.push(x)}}}const good=link(base+'contact.html?solution=voice#review'),evil=link('https://evil.test/contact.html'),userinfo=link('https://evil@leanovaopexsolutions.com/contact.html'),other=link(base+'founder.html');m.links.push(good,evil,userinfo,other);m.events.DOMContentLoaded();assert.equal(good.href,'https://sales.leanovaopexsolutions.com/contact.html?solution=voice&utm_source=linkedin#review');assert.equal(good.referrerPolicy,'no-referrer');assert.deepEqual(good.removed,['target']);assert.equal(evil.href,'https://evil.test/contact.html');assert.equal(userinfo.href,'https://evil@leanovaopexsolutions.com/contact.html');assert.equal(other.href,base+'founder.html');const late=link(base+'contact.html#asf');m.events.click({target:{closest:()=>late}});assert.equal(late.href,'https://sales.leanovaopexsolutions.com/contact.html?utm_source=linkedin#asf');assert.deepEqual(m.replaced,[])});
test('contact head routing precedes form controls without asynchronous redirect after typing',()=>{const html=fs.readFileSync(new URL('../contact.html',import.meta.url),'utf8');assert.ok(html.indexOf('enquiry-route.js?v=3')<html.indexOf('<form'));assert.doesNotMatch(html.match(/<script src="enquiry-route[^>]+>/)[0],/defer|async/);const m=mount(base);m.events.DOMContentLoaded();assert.deepEqual(m.replaced,[]);assert.equal(m.events.input,undefined);assert.equal(m.events.pageshow,undefined)});

const tuple='utm_source=instagram&utm_medium=organic_social&utm_campaign=leanova_enquiries&utm_content=ig-20261211-01';
test('apex forwards a full source-bound tuple on direct visits with no arbitrary values',()=>{
 const m=mount(base+'contact.html?solution=inventory&'+tuple+'&email=private%40example.test&next=https://unrelated.test#project');
 assert.deepEqual(m.replaced,['https://sales.leanovaopexsolutions.com/contact.html?solution=inventory&'+tuple+'#project']);
});
test('late same-tab CTAs use one tuple and never complete malformed explicit attribution from the page',()=>{
 const m=mount(base+'?'+tuple+'&email=private%40example.test');
 function click(query){const link={href:base+'contact.html'+query+'#project',removeAttribute(k){assert.equal(k,'target')}};m.events.click({target:{closest:()=>link}});assert.equal(link.referrerPolicy,'no-referrer');return link.href;}
 assert.equal(click('?solution=inventory'),'https://sales.leanovaopexsolutions.com/contact.html?solution=inventory&'+tuple+'#project');
 for(const input of ['utm_source=instagram','utm_content=ig-20261211-01',tuple+'&utm_medium=paid_social',tuple.replace('ig-','fb-'),tuple.replace('organic_social','paid_social')]){
  const url=new URL(click('?'+input)); assert.deepEqual([...url.searchParams.entries()],[['utm_source','instagram']],input);
 }
 assert.equal(click('?'+tuple+'&utm_source=facebook'),'https://sales.leanovaopexsolutions.com/contact.html#project');
});

test('organic campaign survives homepage → a Sales example → same-tab Sales enquiry',()=>{
 const sales='https://sales.leanovaopexsolutions.com';
 function follow(m,url){const link={href:url,removeAttribute(){}};m.events.click({target:{closest:()=>link}});return link.href;}
 const walk=follow(mount(base+'?'+tuple+'&email=private%40example.test'),sales+'/');
 assert.equal(walk,sales+'/?'+tuple);
 const form=follow(mount(walk),sales+'/contact.html?solution=sales&email=private%40example.test#project');
 assert.equal(form,sales+'/contact.html?solution=sales&'+tuple+'#project');
 assert.deepEqual(mount(form).replaced,[]);
 assert.equal(follow(mount(walk),sales+'/sales.html?lead=LEAD-104'),sales+'/sales.html?lead=LEAD-104');
 assert.equal(follow(mount(walk),'https://elsewhere.test/contact.html'),'https://elsewhere.test/contact.html');
 for(const file of ['store.html','inventory.html','sales.html']) {
  const html=fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
  assert.match(html,/organic-post\.js\?v=1[\s\S]*enquiry-route\.js\?v=3/);
 }
});
