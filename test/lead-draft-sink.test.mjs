import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readdir,readFile,rm,stat,mkdir} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createPublicServer} from '../public-server.mjs';
import {model,request,requestId} from './fixture.mjs';
import {createLeadDraftSink,leadDraftSinkFromEnv,LEAD_DRAFT_SCHEMA,WEBSITE_NOTICE_TEXT} from '../lead-draft-sink.mjs';

// Synthetic visitor only (example.com address, 555 number). Every write goes to a temporary directory.
const visitor={type:'experts',name:'Test Visitor',email:'visitor@example.com',org:'Example Traders',country:'India',phone:'555-0100',services:['Custom business software','Something else'],message:'Synthetic local test: stock approvals across two godowns.',source:'linkedin',page:'/contact.html?solution=inventory',timeline:'1–3 months',size:'',hp:''};
const root=new URL('..',import.meta.url).pathname;
async function withSink(run,{connection}={}){
 const dir=await mkdtemp(path.join(os.tmpdir(),'leanova-lead-drafts-'));
 const sink=createLeadDraftSink({dir,now:()=>Date.parse('2026-12-12T10:00:00Z')});
 const app=createPublicServer({root,directConnection:{draftSink:sink,...connection}});
 await new Promise(r=>app.listen(0,'127.0.0.1',r));
 try{await run({port:app.address().port},dir);}finally{app.closeAllConnections();await new Promise(r=>app.close(r));await rm(dir,{recursive:true,force:true});}
}
const files=async dir=>(await readdir(dir).catch(()=>[])).sort();

test('lead draft sink is off unless explicitly switched on with an absolute private directory',()=>{
 assert.equal(leadDraftSinkFromEnv({}),null);
 assert.equal(leadDraftSinkFromEnv({LEAD_DRAFT_SINK_ENABLED:'1',LEAD_DRAFT_DIR:'/tmp'}),null);
 assert.equal(leadDraftSinkFromEnv({LEAD_DRAFT_SINK_ENABLED:'TRUE',LEAD_DRAFT_DIR:'/tmp'}),null);
 assert.throws(()=>leadDraftSinkFromEnv({LEAD_DRAFT_SINK_ENABLED:'true'}),/LEAD_DRAFT_DIR_REQUIRED/);
 assert.throws(()=>leadDraftSinkFromEnv({LEAD_DRAFT_SINK_ENABLED:'true',LEAD_DRAFT_DIR:'relative/dir'}),/LEAD_DRAFT_DIR_REQUIRED/);
 assert.throws(()=>createLeadDraftSink({dir:'/srv/site/.public-runtime/drafts',publicRoot:'/srv/site/.public-runtime'}),/PRIVATE_DIRECTORY_REQUIRED/);
});

test('consent notice recorded on each draft is exactly the notice shown on the contact form',async()=>{
 const html=await readFile(new URL('../contact.html',import.meta.url),'utf8');
 const shown=/<form\b[^>]*id="enq"[\s\S]*?<p class="small muted">([\s\S]*?)<\/p>\s*<\/form>/.exec(html)?.[1].replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
 assert.equal(shown,WEBSITE_NOTICE_TEXT);
});

test('with the sink on, the gateway reports the form available and an accepted enquiry lands as one lead_draft.v1 file',()=>withSink(async(s,dir)=>{
 assert.equal((await request(s,{host:'sales.leanovaopexsolutions.com'})).json.available,true);
 const r=await request(s,{method:'POST',path:'/api/enquiries',host:'sales.leanovaopexsolutions.com',originHeader:'https://sales.leanovaopexsolutions.com',value:visitor});
 assert.equal(r.status,202);assert.deepEqual(r.json,{status:'accepted',requestId});
 assert.deepEqual(await files(dir),[requestId+'.json'],'exactly one file, no temporary leftovers');
 const file=path.join(dir,requestId+'.json');assert.equal((await stat(file)).mode&0o777,0o600);
 const draft=JSON.parse(await readFile(file,'utf8'));
 assert.equal(draft.schema,LEAD_DRAFT_SCHEMA);assert.equal(draft.id,requestId);
 assert.equal(draft.source,'website');assert.equal(draft.channel,'web_form');assert.equal(draft.status,'draft');
 assert.equal(draft.name,'Test Visitor');assert.deepEqual(draft.contact,{type:'email',value:'visitor@example.com'});
 assert.equal(draft.need,visitor.message);assert.equal(draft.industry,'other');
 assert.deepEqual(draft.consent,{given:true,text:WEBSITE_NOTICE_TEXT,version:'website-contact-notice-v1',at:'2026-12-12T10:00:00.000Z'});
 assert.equal(draft.createdAt,'2026-12-12T10:00:00.000Z');assert.equal(draft.delivery.sentToAnyone,false);
 assert.equal(draft.website.enquiry.phone,'555-0100');assert.equal(draft.website.enquiry.source,'linkedin');assert.match(draft.website.payloadSha256,/^[0-9a-f]{64}$/);
}));

test('a retry of the same request is accepted once; a changed enquiry under the same reference is refused',()=>withSink(async(s,dir)=>{
 const post=value=>request(s,{method:'POST',path:'/api/enquiries',value});
 assert.equal((await post(visitor)).status,202);
 const before=await readFile(path.join(dir,requestId+'.json'),'utf8');
 assert.equal((await post(visitor)).status,202);
 const changed=await post({...visitor,message:'A different enquiry'});
 assert.equal(changed.status,409);assert.equal(changed.json.error.code,'REQUEST_CHANGED');assert.equal(changed.json.status,undefined);
 assert.deepEqual(await files(dir),[requestId+'.json']);assert.equal(await readFile(path.join(dir,requestId+'.json'),'utf8'),before);
}));

test('when the sink cannot write, the visitor is never told the enquiry was accepted',()=>withSink(async(s,dir)=>{
 await rm(dir,{recursive:true,force:true});
 assert.equal((await request(s)).json.available,false);
 const r=await request(s,{method:'POST',path:'/api/enquiries',value:visitor});
 assert.equal(r.status,503);assert.equal(r.json.error.code,'CONTACT_UNAVAILABLE');assert.notEqual(r.json.status,'accepted');
 // A plain file where the directory should be is just as unavailable.
 await mkdir(path.dirname(dir),{recursive:true});await (await import('node:fs/promises')).writeFile(dir,'not a directory');
 assert.equal((await request(s)).json.available,false);
 assert.equal((await request(s,{method:'POST',path:'/api/enquiries',value:visitor})).status,503);
}));

test('the Dynamics connector, when enabled, stays the only destination: no draft file is written',async()=>{
 const m=model();const dir=await mkdtemp(path.join(os.tmpdir(),'leanova-lead-drafts-'));
 const app=createPublicServer({root,contactNow:m.now,directConnection:{...m.connection(),draftSink:createLeadDraftSink({dir})}});
 await new Promise(r=>app.listen(0,'127.0.0.1',r));const s={port:app.address().port};
 try{const r=await request(s,{method:'POST',path:'/api/enquiries',value:visitor});assert.equal(r.status,202);assert.equal(m.rows.size,3);assert.deepEqual(await files(dir),[]);}
 finally{app.closeAllConnections();await new Promise(r=>app.close(r));await rm(dir,{recursive:true,force:true});}
});
