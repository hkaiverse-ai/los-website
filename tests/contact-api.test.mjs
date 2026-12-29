import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {model,server,request,body} from '../test/fixture.mjs';
import {createPublicServer} from '../public-server.mjs';
test('legacy trigger configuration cannot silently activate the new direct gateway',async()=>{let calls=0;const app=createPublicServer({root:new URL('..',import.meta.url).pathname,contactEnv:{ENQUIRIES_UPSTREAM_URL:'https://synthetic.environment.api.powerplatform.com/not-used'},contactTransport:async()=>{calls++;throw Error('must not run')}});await new Promise(r=>app.listen(0,'127.0.0.1',r));const s={port:app.address().port};try{assert.equal((await request(s)).json.available,false);assert.equal((await request(s,{method:'POST',path:'/api/enquiries',value:body})).status,503);assert.equal(calls,0)}finally{app.closeAllConnections();await new Promise(r=>app.close(r))}});
test('every actual public form service value is accepted by the direct gateway schema with synthetic transport only',async()=>{const html=await readFile(new URL('../contact.html',import.meta.url),'utf8');const labels=[...html.matchAll(/<input\b[^>]*name="service"[^>]*value="([^"]+)"/g)].map(m=>m[1].replaceAll('&amp;','&'));assert.ok(labels.length>=15);for(const label of labels){const m=model(),s=await server(m);try{const r=await request(s,{method:'POST',path:'/api/enquiries',value:{...body,services:[label]}});assert.equal(r.status,202,label);assert.equal(r.json.status,'accepted');assert.equal(m.rows.size,3)}finally{await s.close()}}});
test('public browser source retains only same-origin API and matching acceptance reference, never trigger credentials or delivery claims',async()=>{const s=await readFile(new URL('../contact.js',import.meta.url),'utf8');assert.match(s,/var ENDPOINT = '\/api\/enquiries'/);assert.match(s,/res.requestId!==requestId/);for(const p of [/powerautomate\//,/environment\.api\.powerplatform\.com/,/sig=/,/WEB3FORMS_KEY/,/sendToCrm/,/message was sent/])assert.doesNotMatch(s,p)});
test('invalid enquiries do not spend the valid-enquiry rate budget; valid enquiries are still capped at 8 per window',async()=>{
 const {randomUUID}=await import('node:crypto');const m=model(),s=await server(m);
 try{
  // Junk bodies from the same peer: shape-invalid, honeypot-filled and unparsable JSON.
  const junk=[{},{...body,hp:'bot'},'not json',{...body,email:'not-an-email'},{...body,services:[]},{},{...body,hp:'x'},{unexpected:'key'}];
  for(const value of junk){const r=await request(s,{method:'POST',path:'/api/enquiries',value,id:randomUUID()});assert.equal(r.status,400,JSON.stringify(value))}
  const first=await request(s,{method:'POST',path:'/api/enquiries',value:body,id:randomUUID()});
  assert.equal(first.status,202,'a valid enquiry after junk posts must not be rate-limited');
  for(let i=2;i<=8;i++){const r=await request(s,{method:'POST',path:'/api/enquiries',value:body,id:randomUUID()});assert.equal(r.status,202,'valid enquiry '+i)}
  const ninth=await request(s,{method:'POST',path:'/api/enquiries',value:body,id:randomUUID()});
  assert.equal(ninth.status,429);assert.equal(ninth.json.error.code,'RATE_LIMITED');
  // Once the valid budget is spent, further requests are rejected before the body is read.
  assert.equal((await request(s,{method:'POST',path:'/api/enquiries',value:{},id:randomUUID()})).status,429);
 }finally{await s.close()}
});
