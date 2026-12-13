import test from 'node:test';
import assert from 'node:assert/strict';
import {mount} from './contact-fixture.mjs';
import {model,server,request,body} from '../test/fixture.mjs';

const host='sales.leanovaopexsolutions.com';
const source='?utm_source=instagram&utm_medium=organic_social&utm_campaign=leanova_enquiries&utm_content=ig-20261211-01';
const page='/contact.html?solution=sales&social_ref=ig-20261211-01';
const hosted='https://'+host+'/contact.html?solution=sales&'+source.slice(1)+'#project';
const extra='&email=private%40example.invalid&fbclid=do-not-copy&next=https://foreign.invalid/';

test('actual contact page keeps the bounded organic tuple across a non-ready main site and its branded destination',async()=>{
 const main=mount({search:source+'&solution=sales'+extra,hash:'#project'});await main.ready(false);
 assert.equal(main.get('hosted-enquiry-link').href,hosted);
 const dest=new URL(main.get('hosted-enquiry-link').href);
 const form=mount({search:dest.search,hash:dest.hash,hostname:dest.hostname});await form.ready(true);form.fill();form.submit();
 const req=JSON.parse(form.posts()[0].options.body);
 assert.equal(req.source,'instagram');assert.equal(req.page,page);
 assert.doesNotMatch(req.page,/private|utm_|foreign|fbclid/);
});

test('Facebook uses its own source and cannot claim an Instagram post ID',async()=>{
 const f=mount({search:source.replace('instagram','facebook').replace('ig-','fb-')+'&solution=sales',hostname:host,hash:'#project'});await f.ready(true);f.fill();f.submit();
 const data=JSON.parse(f.posts()[0].options.body);assert.equal(data.source,'facebook');assert.equal(data.page,page.replace('ig-','fb-'));
 const wrong=mount({search:source.replace('instagram','facebook'),hostname:host,hash:'#project'});await wrong.ready(true);wrong.fill();wrong.submit();assert.equal(JSON.parse(wrong.posts()[0].options.body).page,'/contact.html');
});

test('browser drops unknown, duplicate, paid and invalid-content hints without losing the normal channel',async()=>{
 for(const search of [
  source.replace('leanova_enquiries','foreign'),
  source+'&utm_content=ig-20261211-02',
  source.replace('organic_social','paid_social'),
  source.replace('ig-20261211-01','private%40example.invalid'),
  source.replace('ig-20261211-01','ig-20261311-99'),
  source+'&utm_source=instagram',
 ]){const m=mount({search:search+'&solution=sales'+extra,hostname:host,hash:'#project'});await m.ready(true);m.fill();m.submit();const req=JSON.parse(m.posts()[0].options.body);assert.equal(req.source,'instagram');assert.equal(req.page,'/contact.html?solution=sales');}
});

for(const [platform,prefix] of [['instagram','ig-'],['facebook','fb-']])test('public POST stores a single receipt, lead and follow-up with canonical post: '+platform,async()=>{
 const expected=page.replace('ig-',prefix);
 const m=model(),s=await server(m,{root:'/tmp'});
 try{
  const opts={method:'POST',path:'/api/enquiries',host,originHeader:'https://'+host,value:{...body,source:platform,page:expected+'&email=private%40example.invalid&fbclid=do-not-copy',message:'Long synthetic lead. '.repeat(180)}};
  for(let i=0;i<2;i++){const r=await request(s,opts);assert.equal(r.status,202);assert.equal(r.json.status,'accepted');}
  assert.equal(m.rows.size,3);
  const receipt=[...m.rows.values()].find(x=>x.r_full_payload);
  const lead=[...m.rows.values()].find(x=>x.l_description);
  const task=[...m.rows.values()].find(x=>x.t_subject);
  assert.ok(task);assert.equal(JSON.parse(receipt.r_full_payload).page??JSON.parse(receipt.r_full_payload).enquiry?.page,expected);
  assert.ok(lead.l_description.startsWith('Source: '+platform+'\nPage: '+expected+'\n'));
  assert.doesNotMatch(receipt.r_full_payload,/private|fbclid/);
 }finally{await s.close();}
});

test('public POST independently drops the ref when channel or suffix is not allowed',async()=>{
 for(const [source,ref] of [['facebook','ig-20261211-01'],['linkedin','ig-20261211-01'],['instagram','private%40example.invalid'],['instagram','ig-20261211-01&social_ref=ig-20261211-02']]){
  const m=model(),s=await server(m,{root:'/tmp'});try{
   const r=await request(s,{method:'POST',path:'/api/enquiries',host,originHeader:'https://'+host,value:{...body,source,page:'/contact.html?solution=sales&social_ref='+ref}});
   assert.equal(r.status,202);
   const hit=JSON.parse([...m.rows.values()].find(x=>x.r_full_payload).r_full_payload);
   assert.equal(hit.page??hit.enquiry?.page,'/contact.html?solution=sales');
  }finally{await s.close();}
 }
});
