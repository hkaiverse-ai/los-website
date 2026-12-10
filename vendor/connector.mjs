import {STORAGE_SCHEMA,PROJECTION_POLICY,validateV2Config,verifyV2Metadata,acceptedPayload,projection} from './schema-v2.mjs';
import crypto from 'node:crypto';
import {performance} from 'node:perf_hooks';
export class ConnectorError extends Error {
 constructor(code,{retryable=false,uncertain=false}={}){super(code);this.name='ConnectorError';this.code=code;this.retryable=retryable;this.uncertain=uncertain;}
}
const fail=(code,options)=>{throw new ConnectorError(code,options);};
// One issued deadline covers readiness, admission, the sole write and read-only settlement.
export function createEnquiryOperation({signal,clock=()=>performance.now()}={}){
 const controller=new AbortController(),deadline=clock()+70000;
 const abort=()=>controller.abort();
 signal?.addEventListener('abort',abort,{once:true});if(signal?.aborted)abort();
 const timer=setTimeout(abort,70000);timer.unref?.();
 return {signal:controller.signal,remaining:()=>Math.max(0,deadline-clock()),
  close(){clearTimeout(timer);signal?.removeEventListener('abort',abort);}};
}
function requireTime(operation,minimum=0){if(operation&&(operation.signal.aborted||operation.remaining()<=minimum))fail('CONNECTION_TIMEOUT',{retryable:true});}
// A caller may stop waiting without cancelling coalesced metadata work for others.
async function awaitOperation(work,operation){
 if(!operation)return work;
 requireTime(operation);let timer,abort;
 try{
  const cancelled=new Promise((_,reject)=>{abort=()=>reject(new ConnectorError('CONNECTION_TIMEOUT',{retryable:true}));operation.signal.addEventListener('abort',abort,{once:true});timer=setTimeout(abort,operation.remaining());});
  const result=await Promise.race([work,cancelled]);requireTime(operation);return result;
 }finally{clearTimeout(timer);operation.signal.removeEventListener('abort',abort);}
}
async function pause(ms,operation){
 requireTime(operation);
 await new Promise((resolve,reject)=>{let timer;const abort=()=>{clearTimeout(timer);reject(new ConnectorError('CONNECTION_TIMEOUT',{retryable:true}));};
  const done=()=>{operation.signal.removeEventListener('abort',abort);resolve();};
  operation.signal.addEventListener('abort',abort,{once:true});timer=setTimeout(done,Math.min(ms,operation.remaining()));
 });requireTime(operation);
}
// Dataverse permits named organizations as well as generated org-prefixed names.
export const validDataverseHostname=hostname=>typeof hostname==='string'&&/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.crm\d*\.dynamics\.com$/.test(hostname);

const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
// Only Dataverse identity fields use unconstrained hexadecimal GUIDs.
const guid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)&&value!=='00000000-0000-0000-0000-000000000000';
const identifier=v=>typeof v==='string'&&/^[A-Za-z_][A-Za-z0-9_]{0,100}$/.test(v);
const canonical=v=>Array.isArray(v)?v.map(canonical):object(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const fingerprint=v=>crypto.createHash('sha256').update(JSON.stringify(canonical(v))).digest('hex');
function stableId(namespace,name){const hash=crypto.createHash('sha1').update(Buffer.from(namespace.replaceAll('-',''),'hex')).update(name).digest().subarray(0,16);hash[6]=(hash[6]&15)|80;hash[8]=(hash[8]&63)|128;const hex=hash.toString('hex');return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`;}
function validateConfig(value){
 if(!object(value)||value.metadataVerified!==true||!uuid.test(value.namespaceId??''))fail('CONNECTION_NOT_VERIFIED');
 const c=structuredClone(value);let org;try{org=new URL(c.organizationOrigin);}catch{fail('INVALID_ORGANIZATION');}
 if(org.protocol!=='https:'||org.username||org.password||org.search||org.hash||org.pathname!=='/'||org.port||!validDataverseHostname(org.hostname))fail('INVALID_ORGANIZATION');
 c.organizationOrigin=org.origin;
 for(const group of ['receipt','lead','task','owner'])if(!object(c[group]))fail('INVALID_METADATA_MAPPING');
 for(const group of ['receipt','lead','task']){
  const m=c[group];if(!identifier(m.entitySet)||!identifier(m.idField)||!object(m.fields)||new Set(Object.values(m.fields)).size!==Object.values(m.fields).length||Object.values(m.fields).some(x=>!identifier(x))||Object.values(m.fields).includes(m.idField))fail('INVALID_METADATA_MAPPING');
 }
 if(new Set(['receipt','lead','task'].map(k=>c[k].entitySet)).size!==3)fail('INVALID_METADATA_MAPPING');
 // Optional operator-owned target pair; never derived from enquiry input.
 if(Object.hasOwn(c.receipt,'appId')||Object.hasOwn(c.receipt,'formId')){
  if(!guid(c.receipt.appId)||!guid(c.receipt.formId))fail('INVALID_RECEIPT_FORM_TARGET');
  c.receipt.appId=c.receipt.appId.toLowerCase();c.receipt.formId=c.receipt.formId.toLowerCase();
 }
 const required={receipt:['name','requestId','payloadSha256','leadId','taskId','ownerId','acceptedAt','dueAt','schema'],lead:['name','topic','email','company','phone','description'],task:['subject','description','dueAt']};
 for(const [group,keys]of Object.entries(required))if(keys.some(k=>!identifier(c[group].fields[k])))fail('INVALID_METADATA_MAPPING');
 if(!identifier(c.owner.entitySet)||!guid(c.owner.id)||c.owner.verifiedActive!==true||!identifier(c.lead.ownerNavigation)||!identifier(c.task.ownerNavigation)||!identifier(c.task.regardingLeadNavigation)||new Set([c.task.ownerNavigation,c.task.regardingLeadNavigation]).size!==2)fail('OWNER_OR_NAVIGATION_NOT_VERIFIED');
 if(!Number.isInteger(c.followupMinutes)||c.followupMinutes<1||c.followupMinutes>43200)fail('INVALID_FOLLOWUP_POLICY');
 if(c.storageSchema!==undefined&&c.storageSchema!==STORAGE_SCHEMA)fail('INVALID_STORAGE_SCHEMA');
 if(c.storageSchema===STORAGE_SCHEMA)validateV2Config(c);
 return c;
}
function validateRequest(input){
 if(!object(input)||Object.keys(input).some(k=>!['schema','requestId','enquiry'].includes(k))||input.schema!=='leanova.enquiry.v1'||!uuid.test(input.requestId??'')||!object(input.enquiry))fail('INVALID_ENQUIRY');
 const limits={type:20,name:100,email:254,org:160,country:100,phone:40,message:4000,source:40,page:300,timeline:100,size:100,hp:100};
 if(Object.keys(input.enquiry).some(k=>!Object.hasOwn(limits,k)&&k!=='services'))fail('INVALID_ENQUIRY');
 const enquiry={};for(const [key,limit]of Object.entries(limits)){const v=input.enquiry[key]??'';if(typeof v!=='string'||v.length>limit||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v))fail('INVALID_ENQUIRY');enquiry[key]=v.trim();}
 if(!['project','experts'].includes(enquiry.type)||!enquiry.name||!enquiry.message||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(enquiry.email)||enquiry.hp)fail('INVALID_ENQUIRY');
 const services=input.enquiry.services;if(!Array.isArray(services)||services.length<1||services.length>24||services.some(s=>typeof s!=='string'||!s.trim()||s.length>160||/[\r\n\u0000]/.test(s)))fail('INVALID_ENQUIRY');
 enquiry.services=[...new Set(services.map(s=>s.trim()))].sort();
 return{schema:input.schema,requestId:input.requestId.toLowerCase(),enquiry};
}
function headersMap(headers){if(!object(headers))fail('INVALID_RESPONSE');const out={};for(const [key,value]of Object.entries(headers)){if(typeof value!=='string'||key.toLowerCase() in out)fail('INVALID_RESPONSE');out[key.toLowerCase()]=value;}return out;}
function splitHeaders(text){const out={};for(const line of text.split('\r\n')){const m=/^([A-Za-z0-9-]+):[ \t]*(.*)$/.exec(line);if(!m||m[1].toLowerCase()in out)fail('MALFORMED_BATCH_RESPONSE');out[m[1].toLowerCase()]=m[2];}return out;}
function boundary(type){const m=/^multipart\/mixed;\s*boundary=(?:"([A-Za-z0-9_-]{1,100})"|([A-Za-z0-9_-]{1,100}))$/i.exec(type??'');if(!m)fail('MALFORMED_BATCH_RESPONSE');return m[1]??m[2];}
function parts(body,b){const mark='--'+b;if(!body.startsWith(mark+'\r\n')||!body.endsWith(mark+'--\r\n'))fail('MALFORMED_BATCH_RESPONSE');return body.slice(mark.length+2,-(mark.length+4)).split('\r\n'+mark+'\r\n').map(p=>{if(p.endsWith('\r\n'))p=p.slice(0,-2);const at=p.indexOf('\r\n\r\n');if(at<0)fail('MALFORMED_BATCH_RESPONSE');return{headers:splitHeaders(p.slice(0,at)),body:p.slice(at+4)};});}
export function parseBatchResponse(response){
 const h=headersMap(response.headers);if(response.status!==200)fail('BATCH_NOT_CONFIRMED');
 const outer=parts(response.body,boundary(h['content-type']));if(outer.length!==1)fail('MALFORMED_BATCH_RESPONSE');
 const inner=parts(outer[0].body+'\r\n',boundary(outer[0].headers['content-type']));
 if(inner.length!==3)fail('BATCH_NOT_CONFIRMED');const seen=new Set();
 for(const p of inner){const id=p.headers['content-id'];if(!['1','2','3'].includes(id)||seen.has(id)||!/^application\/http$/i.test(p.headers['content-type']??''))fail('MALFORMED_BATCH_RESPONSE');seen.add(id);const match=/^HTTP\/1\.[01] (\d{3})[^\r\n]*\r\n/.exec(p.body);if(!match||![201,204].includes(Number(match[1])))fail('BATCH_NOT_CONFIRMED');}
 return true;
}
function bodyFields(mapping,values){return Object.fromEntries(Object.entries(values).map(([key,value])=>[mapping[key],value]));}
export class DataverseEnquiryConnector {
 #schemaWork=new Set();
 constructor({config,tokenProvider,transport,now=Date.now,timeoutMs=5000,maxResponseBytes=65536}={}){
  this.config=validateConfig(config);if(typeof tokenProvider!=='function'||typeof transport!=='function')fail('SERVER_CONNECTION_REQUIRED');
  if(!Number.isInteger(timeoutMs)||timeoutMs<10||timeoutMs>15000||!Number.isInteger(maxResponseBytes)||maxResponseBytes<256||maxResponseBytes>262144)fail('INVALID_TRANSPORT_LIMITS');
  this.tokenProvider=tokenProvider;this.transport=transport;this.now=now;this.timeoutMs=timeoutMs;this.maxResponseBytes=maxResponseBytes;this.schemaProof=null;this.schemaInflight=null;
 }
 async verifyMetadata(operation){
  requireTime(operation);
  if(this.config.storageSchema!==STORAGE_SCHEMA)fail('SCHEMA_V2_NOT_VERIFIED');
  if(this.schemaInflight)return awaitOperation(this.schemaInflight,operation);
  if(this.#schemaWork.size)fail('SCHEMA_METADATA_DRAINING');
  if(this.schemaProof&&this.schemaProof.until>this.now())return true;
  const deadline=performance.now()+10000;
  this.schemaInflight=verifyV2Metadata(this.config,async(...args)=>{if(performance.now()>=deadline)fail('SCHEMA_V2_NOT_VERIFIED');const result=await this.request(args[0],args[1],args[2],args[3],Math.min(this.timeoutMs,Math.max(1,deadline-performance.now())),true);if(performance.now()>=deadline)fail('SCHEMA_V2_NOT_VERIFIED');return result;}).then(()=>{this.schemaProof={until:this.now()+60000};return true;}).finally(()=>{this.schemaInflight=null;});
  return awaitOperation(this.schemaInflight,operation);
 }
 ids(requestId){if(!uuid.test(requestId))fail('INVALID_ENQUIRY');return Object.fromEntries(['receipt','lead','task'].map(kind=>[kind,stableId(this.config.namespaceId,this.config.organizationOrigin+'|'+requestId.toLowerCase()+'|'+kind)]));}
 async request(method,path,body,extraHeaders={},timeoutMs=this.timeoutMs,trackSchemaDrain=false,operation){
  requireTime(operation);
  timeoutMs=Math.min(timeoutMs,operation?.remaining()??Infinity);
  const requestDeadline=performance.now()+timeoutMs;
  const controller=new AbortController();let timer,abort;
  const assertLive=()=>{requireTime(operation);if(controller.signal.aborted||performance.now()>=requestDeadline)fail('CONNECTION_TIMEOUT',{retryable:true,uncertain:method!=='GET'});};
  try{
   const cancellation=new Promise((_,reject)=>{abort=()=>{controller.abort();reject(new ConnectorError('CONNECTION_TIMEOUT',{retryable:true,uncertain:method!=='GET'}));};operation?.signal.addEventListener('abort',abort,{once:true});});
   const work=(async()=>{assertLive();const auth=await this.tokenProvider({scope:this.config.organizationOrigin+'/.default',signal:controller.signal});if(!object(auth)||typeof auth.token!=='string'||!auth.token||/[\r\n]/.test(auth.token)||!Number.isFinite(auth.expiresOnTimestamp)||auth.expiresOnTimestamp<=this.now()+30000)fail('SERVER_IDENTITY_UNAVAILABLE');
    assertLive(); // Check after authentication immediately before transport, even if a due timer has not run.
    const response=await this.transport({url:this.config.organizationOrigin+'/api/data/v9.2/'+path,method,headers:{Authorization:'Bearer '+auth.token,Accept:'application/json','OData-Version':'4.0','OData-MaxVersion':'4.0',...extraHeaders},body,signal:controller.signal,redirect:'error',maxResponseBytes:this.maxResponseBytes});
    assertLive();
    if(!object(response)||!Number.isInteger(response.status)||response.status<100||response.status>599||typeof response.body!=='string'||Buffer.byteLength(response.body)>this.maxResponseBytes)fail('INVALID_RESPONSE');response.headers=headersMap(response.headers);return response;})();
   if(trackSchemaDrain){this.#schemaWork.add(work);work.then(()=>this.#schemaWork.delete(work),()=>this.#schemaWork.delete(work));}
   return await Promise.race([work,cancellation,new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new ConnectorError('CONNECTION_TIMEOUT',{retryable:true,uncertain:method!=='GET'}));},timeoutMs);})]);
  }catch(e){if(e instanceof ConnectorError)throw e;throw new ConnectorError('CONNECTION_FAILED',{retryable:true,uncertain:method!=='GET'});}finally{clearTimeout(timer);operation?.signal.removeEventListener('abort',abort);controller.abort();}
 }
 async receipt(input,ids,sha,operation,timeoutMs=this.timeoutMs){
  const c=this.config,m=c.receipt.fields;const selected=[c.receipt.idField,...Object.entries(m).filter(([key])=>key!=='fullPayloadJson').map(([,value])=>value)].join(',');
  const response=await this.request('GET',`${c.receipt.entitySet}(${ids.receipt})?$select=${selected}`,undefined,{},timeoutMs,false,operation);
  if(response.status===404)return null;if(response.status!==200)fail('RECEIPT_UNAVAILABLE',{retryable:response.status===429||response.status>=500});
  if(!/^application\/json(?:;|$)/i.test(response.headers['content-type']??''))fail('INVALID_RECEIPT');
  let row;try{row=JSON.parse(response.body);}catch{fail('INVALID_RECEIPT');}
  if(!object(row)||row[c.receipt.idField]!==ids.receipt||row[m.requestId]!==input.requestId)fail('INVALID_RECEIPT');
  if(row[m.payloadSha256]!==sha)fail('REQUEST_ID_CONFLICT');
  if(row[m.leadId]!==ids.lead||row[m.taskId]!==ids.task||row[m.schema]!==input.schema||!guid(row[m.ownerId])||!Number.isFinite(Date.parse(row[m.acceptedAt]))||!Number.isFinite(Date.parse(row[m.dueAt])))fail('INVALID_RECEIPT');
  const storedVersion=row[m.storageSchema];
  if(c.storageSchema===STORAGE_SCHEMA||(storedVersion!==undefined&&storedVersion!==null)){if(storedVersion!==STORAGE_SCHEMA||row[m.projectionPolicy]!==PROJECTION_POLICY||row[m.payloadLength]!==acceptedPayload(input).length)fail('INVALID_RECEIPT');}
  // Only explicit legacy configuration can replay without v2 proof.
  // No lead/task update, even if configured owner or follow-up policy changed after original acceptance.
  requireTime(operation);
  return{status:'accepted',requestId:input.requestId,receiptId:ids.receipt,leadId:ids.lead,taskId:ids.task,ownerId:row[m.ownerId],acceptedAt:row[m.acceptedAt],followupDueAt:row[m.dueAt],acknowledgement:'not-sent-by-this-connector'};
 }
 changeset(input,ids,sha){
  const c=this.config,e=input.enquiry,at=new Date(this.now()).toISOString(),due=new Date(this.now()+c.followupMinutes*60000).toISOString();
  const owner=`/${c.owner.entitySet}(${c.owner.id})`;
  const fullPayload=acceptedPayload(input),projected=projection(input,ids,c);
  const receipt={...bodyFields(c.receipt.fields,{name:'Website '+input.requestId,requestId:input.requestId,payloadSha256:sha,leadId:ids.lead,taskId:ids.task,ownerId:c.owner.id,acceptedAt:at,dueAt:due,schema:input.schema,storageSchema:STORAGE_SCHEMA,projectionPolicy:PROJECTION_POLICY,payloadLength:fullPayload.length,fullPayloadJson:fullPayload})};
  const lead={...bodyFields(c.lead.fields,projected.lead),[c.lead.ownerNavigation+'@odata.bind']:owner};
  const task={...bodyFields(c.task.fields,{...projected.task,dueAt:due}),[c.task.ownerNavigation+'@odata.bind']:owner,[c.task.regardingLeadNavigation+'@odata.bind']:`/${c.lead.entitySet}(${ids.lead})`};
  const batch='batch_'+crypto.randomUUID().replaceAll('-',''),change='changeset_'+crypto.randomUUID().replaceAll('-','');
  const ops=[['receipt',receipt],['lead',lead],['task',task]].map(([kind,value],i)=>`--${change}\r\nContent-Type: application/http\r\nContent-Transfer-Encoding: binary\r\nContent-ID: ${i+1}\r\n\r\nPATCH /api/data/v9.2/${c[kind].entitySet}(${ids[kind]}) HTTP/1.1\r\nContent-Type: application/json\r\nIf-None-Match: *\r\n\r\n${JSON.stringify(value)}\r\n`).join('');
  return{body:`--${batch}\r\nContent-Type: multipart/mixed; boundary=${change}\r\n\r\n${ops}--${change}--\r\n--${batch}--\r\n`,contentType:`multipart/mixed; boundary=${batch}`};
 }
 async accept(request,operation){
  const owned=!operation;if(owned)operation=createEnquiryOperation();
  try{
   const input=validateRequest(request),ids=this.ids(input.requestId),sha=fingerprint(input);
   const existing=await this.receipt(input,ids,sha,operation);if(existing)return{...existing,replayed:true};
   if(input.enquiry.email.length>100)fail('EMAIL_TOO_LONG');
   await this.verifyMetadata(operation);
   // Reserve the configured write ceiling plus at least one bounded exact readback.
   requireTime(operation,this.timeoutMs+2000);
   const batch=this.changeset(input,ids,sha);let confirmed=false;
   try{const response=await this.request('POST','$batch',batch.body,{'Content-Type':batch.contentType},this.timeoutMs,false,operation);try{confirmed=parseBatchResponse(response);}catch{/* Receipt remains authoritative. */}}catch{/* Exactly one write; only exact receipt reads may follow. */}
   const settlementEnd=operation.remaining()-Math.min(20000,operation.remaining());
   for(let attempt=0;attempt<10;attempt++){
    try{
     requireTime(operation);
     const remaining=operation.remaining()-settlementEnd;if(remaining<=0)break;
     const receipt=await this.receipt(input,ids,sha,operation,Math.min(this.timeoutMs,2000,remaining));
     if(receipt)return{...receipt,replayed:false};
    }catch(error){
     if(error.code==='REQUEST_ID_CONFLICT')throw error;
     if(!['CONNECTION_TIMEOUT','CONNECTION_FAILED','RECEIPT_UNAVAILABLE'].includes(error.code)||error.code==='RECEIPT_UNAVAILABLE'&&!error.retryable)break;
    }
    if(attempt===9||operation.signal.aborted||operation.remaining()-settlementEnd<=2000)break;
    try{await pause(2000,operation);}catch{break;}
   }
   fail(confirmed?'COMMIT_RECEIPT_NOT_FOUND':'ACCEPTANCE_UNCERTAIN',{retryable:true,uncertain:true});
  }finally{if(owned)operation.close();}
 }
}
