// Optional local intake for website enquiries: one leanova.lead_draft.v1 JSON file per accepted
// request, for the Leanova lead engine to pick up. It sends nothing: no CRM, email, message or call.
// Off unless LEAD_DRAFT_SINK_ENABLED is exactly "true" AND LEAD_DRAFT_DIR names an existing,
// writable directory outside the public root. Never used while the direct Dynamics connector is on,
// so an enquiry always has exactly one destination.
import {createHash,randomBytes} from 'node:crypto';
import {open,link,unlink,readFile,stat,access,constants} from 'node:fs/promises';
import path from 'node:path';
import {ConnectorError} from './vendor/connector.mjs';

export const LEAD_DRAFT_SCHEMA='leanova.lead_draft.v1';
// The exact privacy notice shown above the submit button in contact.html. A submission is made
// after this notice; it is recorded as the basis for replying, not as marketing consent.
export const WEBSITE_NOTICE_TEXT='We use your details only to reply to this enquiry. See our Privacy Policy.';
export const WEBSITE_NOTICE_VERSION='website-contact-notice-v1';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

// Stable digest of the accepted enquiry, so a retry of the same request is recognised.
function canonical(value){if(Array.isArray(value))return value.map(canonical);if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));return value;}
export const enquiryDigest=enquiry=>createHash('sha256').update(JSON.stringify(canonical(enquiry))).digest('hex');

export function buildWebsiteLeadDraft({requestId,enquiry,now}){
 const at=new Date(now).toISOString();
 return{
  schema:LEAD_DRAFT_SCHEMA,id:requestId,source:'website',channel:'web_form',status:'draft',
  name:enquiry.name,contact:{type:'email',value:enquiry.email},need:enquiry.message,industry:'other',
  consent:{given:true,text:WEBSITE_NOTICE_TEXT,version:WEBSITE_NOTICE_VERSION,at},
  conversationId:null,createdAt:at,updatedAt:at,reviewedAt:null,discardedAt:null,
  delivery:{sentToAnyone:false,note:'Draft only. Nothing was sent to a CRM, email, phone or calendar.'},
  // The complete normalised enquiry, so nothing the visitor typed is lost (phone, services, page, channel hint).
  website:{requestId,payloadSha256:enquiryDigest(enquiry),enquiry}
 };
}

export function createLeadDraftSink({dir,publicRoot,now=Date.now}={}){
 if(typeof dir!=='string'||!path.isAbsolute(dir))throw new ConnectorError('LEAD_DRAFT_DIR_REQUIRED');
 const base=path.resolve(dir);
 if(publicRoot){const pub=path.resolve(publicRoot);if(base===pub||base.startsWith(pub+path.sep)||pub.startsWith(base+path.sep))throw new ConnectorError('PRIVATE_DIRECTORY_REQUIRED');}
 async function available(){try{if(!(await stat(base)).isDirectory())return false;await access(base,constants.W_OK);return true;}catch{return false;}}
 async function syncDirectory(){const dirHandle=await open(base,'r');try{await dirHandle.sync();}finally{await dirHandle.close();}}
 async function accept(envelope,{signal}={}){
  const requestId=String(envelope?.requestId||'').toLowerCase();
  if(envelope?.schema!=='leanova.enquiry.v1'||!UUID.test(requestId)||!envelope.enquiry)throw new ConnectorError('INVALID_ENVELOPE');
  if(signal?.aborted||!await available())throw new ConnectorError('CONTACT_UNAVAILABLE',{retryable:true});
  const draft=buildWebsiteLeadDraft({requestId,enquiry:envelope.enquiry,now:now()});
  const final=path.join(base,requestId+'.json'),temp=path.join(base,'.'+requestId+'.'+randomBytes(6).toString('hex')+'.tmp');
  let handle;
  try{
   handle=await open(temp,'wx',0o600);await handle.writeFile(JSON.stringify(draft,null,2)+'\n');await handle.sync();await handle.close();handle=null;
   // link() is atomic and refuses an existing name: a reader never sees a partial file, and one
   // request ID can never overwrite another enquiry.
   await link(temp,final);
   // The new name lives in the directory: sync it too, so a crash after the 202 cannot lose the file.
   await syncDirectory();
  }catch(error){
   if(error?.code==='EEXIST'){
    let prior;try{prior=JSON.parse(await readFile(final,'utf8'));}catch{throw new ConnectorError('ACCEPTANCE_UNCONFIRMED',{uncertain:true});}
    if(prior?.website?.payloadSha256!==draft.website.payloadSha256)throw new ConnectorError('REQUEST_ID_CONFLICT');
    // The first request may not have synced yet; confirm the name is durable before acknowledging.
    try{await syncDirectory();}catch{throw new ConnectorError('ACCEPTANCE_UNCONFIRMED',{uncertain:true});}
    return{status:'accepted',requestId,replay:true};
   }
   throw new ConnectorError('CONTACT_UNAVAILABLE',{retryable:true});
  }finally{await handle?.close().catch(()=>{});await unlink(temp).catch(()=>{});}
  return{status:'accepted',requestId};
 }
 return{available,accept};
}

// Reads the two settings. Returns null (sink off) unless explicitly switched on.
export function leadDraftSinkFromEnv(env=process.env,{publicRoot}={}){
 if(env.LEAD_DRAFT_SINK_ENABLED!=='true')return null;
 return createLeadDraftSink({dir:env.LEAD_DRAFT_DIR,publicRoot});
}
