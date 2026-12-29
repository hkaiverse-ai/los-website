import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {createHash,createHmac,randomUUID} from 'node:crypto';
import {createPublicServer} from '../public-server.mjs';
import {request,requestId} from './fixture.mjs';
import {buildEnquiryEmail,createEnquiryEmailSink,enquiryEmailSinkFromEnv,ENQUIRY_INBOX} from '../enquiry-email-sink.mjs';

// Synthetic visitor and a stand-in for Azure on 127.0.0.1. No email leaves this computer.
const KEY=Buffer.from('synthetic-key').toString('base64'),SENDER='donotreply@example.com';
const visitor={type:'project',name:'Test Visitor',email:'visitor@example.com',org:'Example Traders',country:'India',phone:'555-0100',services:['Custom business software'],message:'Orders go out late.\nTwo godowns.',source:'linkedin',page:'/contact.html',timeline:'',size:'',hp:''};
const root=new URL('..',import.meta.url).pathname;
async function withAzure(run,{send=202,result='Succeeded',sink={}}={}){
 const seen=[];
 const azure=http.createServer((req,res)=>{let body='';req.on('data',x=>body+=x);req.on('end',()=>{
  const hash=createHash('sha256').update(body).digest('base64');
  const signature=createHmac('sha256',Buffer.from(KEY,'base64')).update(`${req.method}\n${req.url}\n${req.headers['x-ms-date']};${req.headers.host};${hash}`).digest('base64');
  assert.equal(req.headers.authorization,'HMAC-SHA256 SignedHeaders=x-ms-date;host;x-ms-content-sha256&Signature='+signature);
  seen.push({method:req.method,url:req.url,id:req.headers['operation-id'],body:body&&JSON.parse(body)});
  const status=req.method==='POST'?send:200;res.writeHead(status,{'content-type':'application/json'});
  res.end(JSON.stringify(req.method==='POST'?{id:req.headers['operation-id'],status:'Running'}:{status:result}));
 });});
 await new Promise(r=>azure.listen(0,'127.0.0.1',r));
 const draftSink=createEnquiryEmailSink({connection:`endpoint=http://127.0.0.1:${azure.address().port}/;accesskey=${KEY}`,sender:SENDER,confirmEveryMs:1,...sink});
 const app=createPublicServer({root,directConnection:{draftSink}});await new Promise(r=>app.listen(0,'127.0.0.1',r));
 const s={port:app.address().port},post=(value=visitor,id=requestId)=>request(s,{method:'POST',path:'/api/enquiries',host:'sales.leanovaopexsolutions.com',originHeader:'https://sales.leanovaopexsolutions.com',value,id});
 try{await run({s,seen,post,posts:()=>seen.filter(x=>x.method==='POST')});}finally{for(const x of [app,azure]){x.closeAllConnections();await new Promise(r=>x.close(r));}}
}

test('email is off unless switched on, and refuses unusable or foreign settings',()=>{
 assert.equal(enquiryEmailSinkFromEnv({}),null);assert.equal(enquiryEmailSinkFromEnv({ENQUIRY_EMAIL_ENABLED:'TRUE'}),null);
 const ok='endpoint=https://x.communication.azure.com/;accesskey='+KEY;
 assert.ok(enquiryEmailSinkFromEnv({ENQUIRY_EMAIL_ENABLED:'true',ENQUIRY_EMAIL_CONNECTION:ok,ENQUIRY_EMAIL_SENDER:SENDER}));
 for(const connection of [undefined,'','endpoint=https://evil.example/;accesskey='+KEY,'endpoint=http://x.communication.azure.com/;accesskey='+KEY,'endpoint=https://x.communication.azure.com/'])assert.throws(()=>createEnquiryEmailSink({connection,sender:SENDER}),/EMAIL_CONNECTION_REQUIRED/);
 assert.throws(()=>createEnquiryEmailSink({connection:ok,sender:'nobody'}),/EMAIL_SENDER_REQUIRED/);
});
test('an accepted enquiry is one signed email to the Leanova inbox with the visitor as reply-to',()=>withAzure(async({s,post,posts})=>{
 assert.equal((await request(s)).json.available,true);
 const r=await post();assert.equal(r.status,202);assert.deepEqual(r.json,{status:'accepted',requestId});
 assert.equal(posts().length,1);const{body,id}=posts()[0];assert.equal(id,requestId);
 assert.deepEqual(body.recipients,{to:[{address:'info@leanovaopexsolutions.com'}]});assert.equal(ENQUIRY_INBOX,'info@leanovaopexsolutions.com');
 assert.deepEqual(body.replyTo,[{address:visitor.email}]);assert.equal(body.senderAddress,SENDER);assert.equal(body.content.html,undefined);
 for(const part of ['Test Visitor','555-0100','Example Traders','Custom business software','Orders go out late.\nTwo godowns.',requestId])assert.ok(body.content.plainText.includes(part),part);
}));
test('a retry sends no second email; a changed enquiry under the same reference is refused',()=>withAzure(async({post,posts})=>{
 assert.equal((await post()).status,202);assert.equal((await post()).status,202);assert.equal(posts().length,1);
 assert.equal((await post({...visitor,message:'Different'})).status,409);assert.equal(posts().length,1);
 assert.equal((await post(visitor,randomUUID())).status,202);assert.equal(posts().length,2);
}));
for(const [name,options,status] of [['Azure refuses the settings',{send:401},503],['Azure has an error',{send:500},502],['Azure drops the email after accepting it',{result:'Failed'},503]])test('when '+name+' the visitor is never told it was received',()=>withAzure(async({s,post})=>{
 const r=await post();assert.equal(r.status,status);assert.notEqual(r.json.status,'accepted');assert.equal(r.json.manualEmail,ENQUIRY_INBOX);
 assert.equal((await request(s)).json.available,status!==503);
},options));
test('a slow but accepted email still counts as received',()=>withAzure(async({post})=>assert.equal((await post()).status,202),{result:'Running'}));
test('spam traps and bad addresses never reach email',()=>withAzure(async({post,seen})=>{
 for(const bad of [{...visitor,hp:'bot'},{...visitor,email:'nope'},{...visitor,to:'victim@example.com'}])assert.equal((await post(bad)).status,400);
 assert.equal(seen.length,0);
}));
test('visitor text cannot add recipients, subject lines or reply addresses',()=>{
 const mail=buildEnquiryEmail({requestId,sender:SENDER,enquiry:{...visitor,name:'A\r\nBcc: victim@example.com',email:'a@example.com,victim@example.com'}});
 assert.doesNotMatch(mail.content.subject,/[\r\n]/);assert.equal(mail.replyTo,undefined);assert.deepEqual(Object.keys(mail.recipients),['to']);assert.equal(mail.recipients.to.length,1);
 assert.match(mail.content.plainText,/^Name: A Bcc: victim@example\.com$/m);
});
