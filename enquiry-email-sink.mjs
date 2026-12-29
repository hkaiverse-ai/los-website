// Optional email delivery for website enquiries through Azure Communication Services Email.
// Each accepted enquiry becomes one plain-text email to the fixed Leanova inbox below. The visitor
// is never emailed; their address is only the reply-to. Off unless ENQUIRY_EMAIL_ENABLED is exactly
// "true" with a connection string and a verified sender. Never used while Dynamics is on.
import {createHash,createHmac} from 'node:crypto';
import {enquiryDigest} from './lead-draft-sink.mjs';
import {ConnectorError} from './vendor/connector.mjs';

export const ENQUIRY_INBOX='info@leanovaopexsolutions.com';
const API='api-version=2023-03-31';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const ADDRESS=/^[^\s@<>,;:"()[\]\\]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const REMEMBER=60*60*1000,REMEMBER_MAX=1000,PAUSE=60*1000;
const line=value=>String(value??'').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g,' ').trim();

export function buildEnquiryEmail({requestId,enquiry,sender}){
 const rows=[['Name',enquiry.name],['Email',enquiry.email],['Phone',enquiry.phone],['Organisation',enquiry.org],['Country',enquiry.country],['Interested in',(enquiry.services||[]).join(', ')],['Type',enquiry.type==='project'?'Discuss a project':'Talk to our experts'],['Timeline',enquiry.timeline],['Organisation size',enquiry.size],['Came from',enquiry.source],['Page',enquiry.page]];
 const text=['New enquiry from the Leanova website.','',...rows.filter(([,v])=>line(v)).map(([k,v])=>k+': '+line(v)),'','Message:',String(enquiry.message??'').replace(/\r\n?/g,'\n'),'','Reference: '+requestId,'Reply to this email to answer the visitor. Their details were typed into a public form, so check links before opening them.'].join('\n');
 return{senderAddress:sender,recipients:{to:[{address:ENQUIRY_INBOX}]},content:{subject:('Website enquiry: '+line(enquiry.name)+(line(enquiry.org)?' ('+line(enquiry.org)+')':'')).slice(0,150),plainText:text},...(ADDRESS.test(enquiry.email)?{replyTo:[{address:enquiry.email}]}:{}),userEngagementTrackingDisabled:true};
}

function settings(connection,sender){
 const endpoint=/(?:^|;)endpoint=([^;]+)/i.exec(connection??'')?.[1],key=/(?:^|;)accesskey=([^;]+)/i.exec(connection??'')?.[1];
 let url;try{url=new URL(endpoint);}catch{throw new ConnectorError('EMAIL_CONNECTION_REQUIRED');}
 const local=url.protocol==='http:'&&url.hostname==='127.0.0.1';
 if(!local&&(url.protocol!=='https:'||!url.hostname.endsWith('.communication.azure.com')||url.port))throw new ConnectorError('EMAIL_CONNECTION_REQUIRED');
 if(url.username||url.password||!key||!Buffer.from(key,'base64').length)throw new ConnectorError('EMAIL_CONNECTION_REQUIRED');
 if(!ADDRESS.test(sender??''))throw new ConnectorError('EMAIL_SENDER_REQUIRED');
 return{origin:url.origin,key:Buffer.from(key,'base64'),sender};
}

export function createEnquiryEmailSink({connection,sender,now=Date.now,fetchImpl=fetch,timeoutMs=15000,confirmTries=5,confirmEveryMs=2000}={}){
 const c=settings(connection,sender),sent=new Map();let pausedUntil=0;
 async function call(method,pathAndQuery,body='',headers={},signal){
  const url=new URL(pathAndQuery,c.origin),date=new Date().toUTCString(),hash=createHash('sha256').update(body).digest('base64');
  const signature=createHmac('sha256',c.key).update(`${method}\n${url.pathname}${url.search}\n${date};${url.host};${hash}`).digest('base64');
  return fetchImpl(url,{method,redirect:'error',headers:{...headers,...(body?{'content-type':'application/json'}:{}),'x-ms-date':date,'x-ms-content-sha256':hash,authorization:`HMAC-SHA256 SignedHeaders=x-ms-date;host;x-ms-content-sha256&Signature=${signature}`},...(body?{body}:{}),signal:signal?AbortSignal.any([signal,AbortSignal.timeout(timeoutMs)]):AbortSignal.timeout(timeoutMs)});
 }
 async function available(){return now()>=pausedUntil;}
 // Azure answers 202 before it sends. A short look at the result catches an early refusal; a message
 // still on its way after that has been taken by Azure and counts as accepted.
 async function refused(id){
  for(let i=0;i<confirmTries;i++){
   await new Promise(r=>setTimeout(r,confirmEveryMs));
   try{const r=await call('GET','/emails/operations/'+id+'?'+API);if(!r.ok)continue;const s=(await r.json())?.status;if(s==='Succeeded')return false;if(s==='Failed'||s==='Canceled')return true;}catch{/* A failed look is not a failed email. */}
  }
  return false;
 }
 async function accept(envelope,{signal}={}){
  const requestId=String(envelope?.requestId||'').toLowerCase();
  if(envelope?.schema!=='leanova.enquiry.v1'||!UUID.test(requestId)||!envelope.enquiry)throw new ConnectorError('INVALID_ENVELOPE');
  for(const[k,v]of sent)if(v.until<=now()||sent.size>REMEMBER_MAX)sent.delete(k);else break;
  const digest=enquiryDigest(envelope.enquiry),prior=sent.get(requestId);
  if(prior){if(prior.digest!==digest)throw new ConnectorError('REQUEST_ID_CONFLICT');return{status:'accepted',requestId,replay:true};}
  if(signal?.aborted||!await available())throw new ConnectorError('CONTACT_UNAVAILABLE',{retryable:true});
  let r;
  // Operation-Id names this send by the visitor's own request reference.
  try{r=await call('POST','/emails:send?'+API,JSON.stringify(buildEnquiryEmail({requestId,enquiry:envelope.enquiry,sender:c.sender})),{'operation-id':requestId},signal);}
  catch{throw new ConnectorError('ACCEPTANCE_UNCONFIRMED',{uncertain:true});}
  if(r.status!==202){
   console.warn('Enquiry email was not accepted: HTTP '+r.status);
   if(r.status>=500)throw new ConnectorError('ACCEPTANCE_UNCONFIRMED',{uncertain:true});
   pausedUntil=now()+PAUSE;throw new ConnectorError('CONTACT_UNAVAILABLE',{retryable:true});
  }
  let id=requestId;try{const reported=String((await r.json())?.id||'').toLowerCase();if(/^[0-9a-f-]{36}$/.test(reported))id=reported;}catch{/* The request reference is used instead. */}
  if(await refused(id)){console.warn('Enquiry email was refused after acceptance.');pausedUntil=now()+PAUSE;throw new ConnectorError('CONTACT_UNAVAILABLE',{retryable:true});}
  sent.set(requestId,{digest,until:now()+REMEMBER});
  return{status:'accepted',requestId};
 }
 return{available,accept};
}

// Returns null (off) unless explicitly switched on; throws when switched on without usable settings.
export function enquiryEmailSinkFromEnv(env=process.env){
 if(env.ENQUIRY_EMAIL_ENABLED!=='true')return null;
 return createEnquiryEmailSink({connection:env.ENQUIRY_EMAIL_CONNECTION,sender:env.ENQUIRY_EMAIL_SENDER});
}
