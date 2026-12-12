import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {mount} from './contact-fixture.mjs';

const root='https://leanovaopexsolutions.com/';
const sales='https://sales.leanovaopexsolutions.com/';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const args=(source,code)=>new URLSearchParams({
 utm_source:source,utm_medium:'organic_social',utm_campaign:'leanova_enquiries',utm_content:code,
}).toString();

function page(name,url) {
 const source=read(name), links={}, events={};
 for(const match of source.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*\s(data-home-walkthrough|data-distributor-offer|data-inventory-enquiry)>/g)){
  (links[match[2]]??=[]).push({href:match[1],setAttribute(key,value){if(key==='href')this.href=value;},removeAttribute(key){if(key==='target')this.targetRemoved=true;}});
 }
 const raw=Object.fromEntries(Object.entries(links).map(([key,items])=>[key,items.map(item=>item.href)]));
 const scriptTags=[...source.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m=>m[1]);
 const context=vm.createContext({
  document:{querySelector:()=>null,querySelectorAll:selector=>selector==='a[href]'?Object.values(links).flat():links[selector.slice(1,-1)]??[],addEventListener:(name,callback)=>events[name]=callback},
  URL, URLSearchParams, location:new URL(url,root),
  fetch(){throw new Error('Landing page attribution must not transmit data');},
 });
 // Use actual document order, including real deferred fallback if the helper cannot load.
 for(const script of scriptTags.map(src=>src.split('?')[0]).filter(file=>['organic-post.js','cohesive-home.js','enquiry-route.js'].includes(file)))
  vm.runInContext(read(script),context,{filename:script});
 events.DOMContentLoaded?.();
 return {raw,links,scriptTags};
}

for (const [source,code] of [['instagram','ig-20261211-01'],['facebook','fb-20261211-02']]) {
 test('home and distributor CTAs carry only the organic tuple into the hosted enquiry: '+source,async()=>{
  const query=args(source,code);
  const input='?'+query+'&email=private%40example.invalid&fbclid=skip&next=https://foreign.invalid';
  const home=page('index.html','/'+input);
  for(const link of home.links['data-home-walkthrough'])
   assert.equal(link.href,sales+'contact.html?'+query+'#experts');
  const viaHome=home.links['data-distributor-offer'][0].href;
  assert.equal(viaHome,'inventory-for-distributors.html?'+query);
  for(const landingUrl of [viaHome,'inventory-for-distributors.html'+input]){
   const landing=page('inventory-for-distributors.html',landingUrl);
   assert.equal(landing.links['data-inventory-enquiry'].length,2);
   for(const cta of landing.links['data-inventory-enquiry']){
    assert.equal(cta.href,sales+'contact.html?solution=inventory&'+query+'#project');
    assert.equal(cta.targetRemoved,true);
    assert.equal(cta.referrerPolicy,'no-referrer');
    const hydrated=new URL(cta.href);
    const hosted=mount({search:hydrated.search,hash:hydrated.hash,hostname:hydrated.hostname});
    await hosted.ready(true);hosted.fill();hosted.submit();
    const body=JSON.parse(hosted.posts()[0].options.body);
    assert.equal(body.source,source);
    assert.equal(body.page,'/contact.html?solution=inventory&social_ref='+code);
   }
  }
 });
}

test('invalid, duplicate, paid, wrong-source and unset tags keep safe ordinary destinations',()=>{
 const base=args('instagram','ig-20261211-01');
 for(const [query,expected] of [
  ['', ''],
  ['email=private%40example.invalid&fbclid=skip', ''],
  [base+'&utm_source=instagram',''],
  [base+'&utm_content=ig-20261211-02','&utm_source=instagram'],
  [base.replace('leanova_enquiries','private%40example.invalid'),'&utm_source=instagram'],
  [base.replace('organic_social','paid_social'),'&utm_source=instagram'],
  [base.replace('ig-','fb-'),'&utm_source=instagram'],
  [base.replace('ig-20261211-01','private%40example.invalid'),'&utm_source=instagram'],
  [base.replace('utm_source=instagram','utm_source=Instagram'),'&utm_source=instagram'],
  ['utm_source=LinkedIn&next=https://foreign.invalid','&utm_source=linkedin'],
 ]){
  const {links}=page('inventory-for-distributors.html','?'+query);
  assert.ok(links['data-inventory-enquiry'].every(cta=>cta.href===sales+'contact.html?solution=inventory'+expected+'#project'),query);
 }
});

test('unhydrated desktop and mobile anchor markup remains an ordinary, contextual path',()=>{
 const landing=page('inventory-for-distributors.html','?'+args('instagram','ig-20261211-01'));
 assert.deepEqual(landing.raw['data-inventory-enquiry'],[
  'contact.html?solution=inventory#project','contact.html?solution=inventory#project',
 ]);
 assert.match(read('inventory-for-distributors.html'),/<meta name="viewport" content="width=device-width,\s*initial-scale=1(?:,|")/);
 for(const [file,target] of [['index.html','enquiry-route.js?v=2'],['inventory-for-distributors.html','enquiry-route.js?v=2'],['contact.html','enquiry-route.js?v=2']]){
  const scriptTags=[...read(file).matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m=>m[1]);
  assert.ok(scriptTags.indexOf('organic-post.js?v=1')>=0 && scriptTags.indexOf('organic-post.js?v=1')<scriptTags.indexOf(target),file);
 }
 assert.match(read('contact.html'),/id="hosted-enquiry-link"/);
});
