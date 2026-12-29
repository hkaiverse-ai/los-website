import test from 'node:test';import assert from 'node:assert/strict';import http from 'node:http';import {randomUUID} from 'node:crypto';
import {model,server,request,body} from '../test/fixture.mjs';
import {createPublicServer} from '../public-server.mjs';

// Opens an enquiry POST that declares a body but never finishes sending it (a slow/incomplete reader).
function stalled(s,extra={}){const req=http.request({host:'127.0.0.1',port:s.port,path:'/api/enquiries',method:'POST',headers:{...extra,Host:'leanovaopexsolutions.com',Origin:'https://leanovaopexsolutions.com','X-Request-ID':randomUUID(),'Content-Type':'application/json','Content-Length':1000}});req.on('error',()=>{});req.write('{"name":"');return req;}
const post=(s,value=body)=>request(s,{method:'POST',path:'/api/enquiries',value,id:randomUUID()});
const settle=()=>new Promise(r=>setTimeout(r,50));

test('with the hops off, stalled bodies behind one shared proxy address do not refuse the next visitor',async()=>{
 const m=model(),s=await server(m);const open=[];
 try{for(let i=0;i<6;i++)open.push(stalled(s));await settle();assert.equal((await post(s)).status,202);}
 finally{for(const req of open)req.destroy();await s.close()}
});

test('incomplete bodies beyond the per-address in-flight cap get 429 before being read, and the slots are released',async()=>{
 const m=model(),srv=createPublicServer({contactNow:m.now,directConnection:m.connection({enabled:true}),trustProxyHops:1});await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const s={port:srv.address().port,close:()=>{srv.closeAllConnections();return new Promise(r=>srv.close(r))}};const open=[];
 try{
  for(let i=0;i<4;i++)open.push(stalled(s));await settle();
  const extra=await post(s);assert.equal(extra.status,429,'a 5th concurrent body reader from one address must be refused');assert.equal(extra.json.error.code,'RATE_LIMITED');
  assert.equal(m.calls.length,0);
  for(const req of open)req.destroy();
  let after;for(let i=0;i<40;i++){after=await post(s);if(after.status!==429)break;await settle();}
  assert.equal(after.status,202,'released reader slots and junk must not lock out a valid enquiry');
  for(let i=0;i<8;i++)assert.equal((await post(s,{})).status,400);
  assert.equal((await post(s)).status,202,'completed junk posts still do not spend the valid budget');
 }finally{for(const req of open)req.destroy();await s.close()}
});

test('overall in-flight body readers are capped across addresses',async()=>{
 // Distinct synthetic client addresses (RFC 5737 ranges) via the opt-in proxy switch.
 const m=model(),s=createPublicServer({contactNow:m.now,directConnection:m.connection({enabled:true}),trustProxyHops:1});await new Promise(r=>s.listen(0,'127.0.0.1',r));const t={port:s.address().port};const open=[];
 try{
  for(let i=0;i<64;i++)open.push(stalled(t,{'X-Forwarded-For':`198.51.100.${i+1}`}));await settle();
  const r=await request(t,{method:'POST',path:'/api/enquiries',value:body,id:randomUUID(),headers:{'X-Forwarded-For':'203.0.113.7'}});
  assert.equal(r.status,429,'a fresh address is refused while 64 bodies are being read');
 }finally{for(const req of open)req.destroy();s.closeAllConnections();await new Promise(r=>s.close(r))}
});

test('enquiries admitted together cannot overspend the valid budget once their bodies arrive',async()=>{
 const m=model(),s=await server(m);const text=JSON.stringify(body);
 // Admitted while one place is left, finished only after all three are being read.
 const open=()=>{let status;const req=http.request({host:'127.0.0.1',port:s.port,path:'/api/enquiries',method:'POST',headers:{Host:'leanovaopexsolutions.com',Origin:'https://leanovaopexsolutions.com','X-Request-ID':randomUUID(),'Content-Type':'application/json','Content-Length':Buffer.byteLength(text)}});status=new Promise((resolve,reject)=>{req.on('error',reject);req.on('response',res=>{res.resume();resolve(res.statusCode)})});req.write(text.slice(0,10));return{status,finish:()=>req.end(text.slice(10))};};
 try{
  for(let i=0;i<7;i++)assert.equal((await post(s)).status,202);
  const late=[open(),open(),open()];await settle();for(const r of late)r.finish();
  assert.deepEqual((await Promise.all(late.map(r=>r.status))).sort(),[202,429,429]);
 }finally{await s.close()}
});
