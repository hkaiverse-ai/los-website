import http from 'node:http';
import {randomUUID,createHash,randomBytes} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {stat,realpath} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const DEFAULT_HOSTS=['leanovaopexsolutions.com','www.leanovaopexsolutions.com','sales.leanovaopexsolutions.com','inventory.leanovaopexsolutions.com','store.leanovaopexsolutions.com'];
const LANDINGS={'sales.leanovaopexsolutions.com':'sales.html','inventory.leanovaopexsolutions.com':'inventory.html','store.leanovaopexsolutions.com':'store.html'};
// Exact legacy GitHub Pages extensionless HTML routes; never a SPA/filesystem fallback.
const LEGACY_HTML=new Set(["about", "account", "ai-agents-microsoft-foundry", "asf-app", "asf", "capabilities", "case-studies", "contact", "founder", "index", "industries", "insights", "inventory", "lean-consultants-hyderabad", "order-to-delivery-demo", "order-to-delivery-diagnostic", "privacy", "sales", "services", "store", "terms", "training", "ventures", "work"]);
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.txt':'text/plain; charset=utf-8','.xml':'application/xml; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.avif':'image/avif','.gif':'image/gif','.svg':'image/svg+xml','.ico':'image/x-icon','.mp4':'video/mp4','.webm':'video/webm','.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf','.pdf':'application/pdf'};
const ASSET_EXT=new Set(Object.keys(MIME).filter(e=>!['.html','.js','.css','.txt','.xml'].includes(e)));
const STATIC_EXT=new Set(['.html','.js','.css']);
function normalHost(header){if(typeof header!=='string'||!header||/[\s,/@\\]/.test(header))return null;let host=header.toLowerCase().replace(/:\d+$/,'').replace(/\.$/,'');return /^[a-z0-9.-]+$/.test(host)?host:null;}
function allowedFile(relative){const parts=relative.split('/');if(parts.some(p=>!p||p==='.'||p==='..'||p.startsWith('.')))return false;const ext=path.extname(relative).toLowerCase();if(parts.length===1)return STATIC_EXT.has(ext)||['robots.txt','sitemap.xml'].includes(relative);if(!['assets','img','media','fonts'].includes(parts[0]))return false;return ASSET_EXT.has(ext)||['.css','.js'].includes(ext);}
function reply(res,status,message,head=false){const text=message+'\n';res.writeHead(status,{'Content-Type':'text/plain; charset=utf-8','Content-Length':Buffer.byteLength(text),'Cache-Control':'no-store'});res.end(head?undefined:text);}

const CONTACT_LIMIT=16*1024,WINDOW=15*60*1000;
const SERVICES=new Set(["Workflow & business process automation", "CRM systems & integrations", "Document processing", "Dashboards & reporting", "AI agents & assistants", "AI-enabled operations", "Website development", "Website maintenance & support", "Custom business software", "Online payments & bookings", "Cloud setup & hosting", "AI-generated video", "Digital transformation", "Lean transformation", "Operational excellence", "Productivity improvement", "Quality excellence", "Training & capability development", "ASF™ framework review", "ASF™ Analysis Workspace pilot", "Something else"]);
function contactReply(res,status,body){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(body));}
function contactConfig(env){
 try{const u=new URL(env.ENQUIRIES_UPSTREAM_URL||'');
  // Fixed provider family/path only. The URL is administrator configuration,
  // never a destination accepted from browser input. Signed query stays server-side.
  if(u.protocol!=='https:'||u.username||u.password||u.hash||(u.port&&u.port!=='443')||!/^\w[\w.-]*\.environment\.api\.powerplatform\.com$/.test(u.hostname)||!/^\/powerautomate\/automations\/direct\/[^/]+\/workflows\/[^/]+\/triggers\/manual\/paths\/invoke$/.test(u.pathname))return null;
  return u;
 }catch{return null}
}
function contactPayload(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const limits={type:20,name:100,email:254,org:160,country:100,phone:40,message:4000,source:40,page:300,timeline:100,size:100,hp:100};
 const allowed=new Set([...Object.keys(limits),'services']);
 if(Object.keys(value).some(k=>!allowed.has(k)))return null;
 const out={};for(const [key,max]of Object.entries(limits)){const item=value[key]??'';if(typeof item!=='string'||item.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(item))return null;out[key]=item.trim()}
 if(!['experts','project'].includes(out.type)||!out.name||!out.message||!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(out.email)||out.hp)return null;
 if(!Array.isArray(value.services)||value.services.length<1||value.services.length>SERVICES.size||value.services.some(v=>typeof v!=='string'||!SERVICES.has(v)))return null;
 // Service labels originate in the public form; not executable or routing input.
 out.services=[...new Set(value.services.map(v=>v.trim()))];if(out.services.some(v=>!v))return null;
 if(out.page&&!/^\/[A-Za-z0-9_./?=&%#-]*$/.test(out.page))return null;
 return out;
}
function readContact(req){return new Promise((resolve,reject)=>{let size=0,parts=[];const timer=setTimeout(()=>fail('TIMEOUT'),8000);timer.unref?.();function clear(){clearTimeout(timer);req.off('data',data);req.off('end',end);req.off('error',fail);req.off('aborted',aborted)}function fail(code){clear();req.resume();reject(Error(typeof code==='string'?code:'INVALID_BODY'))}function aborted(){fail('INVALID_BODY')}function data(chunk){size+=chunk.length;if(size>CONTACT_LIMIT){fail('TOO_LARGE');return}parts.push(chunk)}function end(){clear();try{resolve(JSON.parse(Buffer.concat(parts).toString('utf8')))}catch{reject(Error('INVALID_BODY'))}}req.on('data',data);req.on('end',end);req.on('error',fail);req.on('aborted',aborted)});}
function contactReceiver({env,transport,now}){
 const rates=new Map(),inflight=new Set(),receipts=new Map(),salt=randomBytes(32);let globalWindow=now(),globalCount=0;
 return async(req,res,host,path)=>{
  const upstream=contactConfig(env);
  if(path==='/api/enquiries/status'&&req.method==='GET'){contactReply(res,200,{available:!!upstream,manualEmail:'info@leanovaopexsolutions.com'});return}
  if(path!=='/api/enquiries'||req.method!=='POST'){contactReply(res,405,{error:{code:'METHOD_NOT_ALLOWED',message:'This action is not available.'}});return}
  const requestId=typeof req.headers['x-request-id']==='string'?req.headers['x-request-id']:randomUUID();
  const fail=(status,code,message)=>contactReply(res,status,{error:{code,message},requestId,manualEmail:'info@leanovaopexsolutions.com'});
  if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(requestId))return fail(400,'INVALID_REQUEST','Reload the form and try again.');
  let origin;try{origin=new URL(req.headers.origin)}catch{return fail(403,'ORIGIN_REQUIRED','Submit this form from the Leanova website.')}
  if(origin.protocol!=='https:'||origin.host!==(req.headers.host||'').toLowerCase()||normalHost(origin.host)!==host||origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash)return fail(403,'ORIGIN_REQUIRED','Submit this form from the Leanova website.');
  if(!upstream)return fail(503,'CONTACT_UNAVAILABLE','Online enquiries are not connected. Please email info@leanovaopexsolutions.com or call +91 94918 87419.');
  if(!/^application\/json(?:\s*;.*)?$/i.test(req.headers['content-type']||''))return fail(415,'JSON_REQUIRED','Reload the form and try again.');
  const length=req.headers['content-length'];if(length&&(!/^\d+$/.test(length)||Number(length)>CONTACT_LIMIT))return fail(413,'TOO_LARGE','Your message is too long. Shorten it and try again.');
  const time=now();if(time-globalWindow>=WINDOW){globalWindow=time;globalCount=0}
  for(const [key,value]of rates)if(value.until<=time)rates.delete(key);for(const [key,value]of receipts)if(value.until<=time)receipts.delete(key);
  const ip=createHash('sha256').update(salt).update(req.socket.remoteAddress||'unknown').digest('hex');const rate=rates.get(ip)??{count:0,until:time+WINDOW};
  if(rate.count>=8||globalCount>=60||rates.size>=4096)return fail(429,'RATE_LIMITED','Too many requests. Please wait or contact us by email.');
  rate.count++;rates.set(ip,rate);globalCount++;
  let payload;try{payload=contactPayload(await readContact(req))}catch(e){return fail(e.message==='TOO_LARGE'?413:e.message==='TIMEOUT'?408:400,e.message==='TOO_LARGE'?'TOO_LARGE':e.message==='TIMEOUT'?'REQUEST_TIMEOUT':'INVALID_BODY','Check your entry and try again.');}
  if(!payload)return fail(400,'INVALID_ENQUIRY','Check your name, email, service and message.');
  const digest=createHash('sha256').update(JSON.stringify(payload)).digest('hex');const saved=receipts.get(requestId);
  if(saved){if(saved.digest!==digest)return fail(409,'REQUEST_CHANGED','This request changed. Start a new submission.');return contactReply(res,202,{status:'accepted',requestId,message:'Your enquiry was accepted for processing. Delivery is not yet confirmed.'})}
  if(inflight.has(requestId))return fail(409,'REQUEST_PENDING','This request is still being checked. Please wait before retrying.');
  inflight.add(requestId);
  try{
   const response=await transport(upstream,{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json','Idempotency-Key':requestId,'X-Request-ID':requestId},body:JSON.stringify({schema:'leanova.enquiry.v1',requestId,enquiry:payload}),redirect:'error',signal:AbortSignal.timeout(8000)});
   if(!response.ok)return fail(502,'UPSTREAM_UNAVAILABLE','We could not confirm acceptance. Your details are still in the form. Email us if you prefer.');
   const reader=response.body?.getReader();let text='',bytes=0;if(reader){while(true){const next=await reader.read();if(next.done)break;bytes+=next.value.byteLength;if(bytes>4096){await reader.cancel();throw Error('INVALID_ACK')}text+=new TextDecoder().decode(next.value)}}
   const ack=JSON.parse(text);if(ack.status!=='accepted'||ack.requestId!==requestId)throw Error('INVALID_ACK');
   receipts.set(requestId,{digest,until:time+60*60*1000});
   return contactReply(res,202,{status:'accepted',requestId,message:'Your enquiry was accepted for processing. Delivery is not yet confirmed.'});
  }catch{return fail(502,'ACCEPTANCE_UNCONFIRMED','We could not confirm acceptance. Your details are still in the form. Please email us or retry the same request.');}
  finally{inflight.delete(requestId)}
 };
}

/** Public static site plus a bounded server-side enquiry receiver. No application sign-in sessions. */
export function createPublicServer({root=path.dirname(fileURLToPath(import.meta.url)),hosts=[],contactEnv=process.env,contactTransport=fetch,contactNow=Date.now}={}){
 const allowed=new Set([...DEFAULT_HOSTS,...hosts].map(normalHost).filter(Boolean));const base=path.resolve(root);const receiveContact=contactReceiver({env:contactEnv,transport:contactTransport,now:contactNow});
 const server=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');res.setHeader('X-Frame-Options','SAMEORIGIN');
  const head=req.method==='HEAD';const apiPath=(req.url||'/').split('?')[0];if(apiPath==='/api/enquiries'||apiPath==='/api/enquiries/status'){const host=normalHost(req.headers.host);if(!host||!allowed.has(host)){reply(res,400,'Unknown host');return}try{await receiveContact(req,res,host,apiPath)}catch{contactReply(res,503,{error:{code:'CONTACT_UNAVAILABLE',message:'Online enquiries are unavailable. Please email info@leanovaopexsolutions.com.'}})}return;}if(!['GET','HEAD'].includes(req.method)){res.setHeader('Allow','GET, HEAD');reply(res,405,'Method not allowed');return;}
  const raw=(req.url||'/').split('?')[0];
  // Health probes carry platform-specific Host values; this endpoint exposes no site or state.
  if(raw==='/healthz'){reply(res,200,'ok',head);return;}
  const host=normalHost(req.headers.host);if(!host||!allowed.has(host)){reply(res,400,'Unknown host',head);return;}
  let decoded;try{decoded=decodeURIComponent(raw);}catch{reply(res,400,'Invalid path',head);return;}
  if(!decoded.startsWith('/')||/[\\\0]/.test(decoded)||decoded.includes('%')||decoded.split('/').some(s=>s==='.'||s==='..'||s.startsWith('.'))){reply(res,400,'Invalid path',head);return;}
  let relative=decoded==='/'?(LANDINGS[host]||'index.html'):decoded.slice(1);
  if(LEGACY_HTML.has(relative))relative+='.html';
  if(!allowedFile(relative)){reply(res,404,'Not found',head);return;}
  const full=path.resolve(base,relative);if(!full.startsWith(base+path.sep)){reply(res,404,'Not found',head);return;}
  let info;try{const real=await realpath(full);if(!real.startsWith(base+path.sep)){reply(res,404,'Not found',head);return;}info=await stat(real);if(!info.isFile()){reply(res,404,'Not found',head);return;}}catch{reply(res,404,'Not found',head);return;}
  const ext=path.extname(relative).toLowerCase();const etag=`W/"${info.size.toString(16)}-${Math.trunc(info.mtimeMs).toString(16)}"`;
  res.setHeader('Content-Type',MIME[ext]||'application/octet-stream');res.setHeader('ETag',etag);res.setHeader('Cache-Control',ext==='.html'?'no-cache, max-age=0, must-revalidate':'public, max-age=300');res.setHeader('Accept-Ranges','bytes');
  if(req.headers['if-none-match']===etag){res.writeHead(304);res.end();return;}
  let start=0,end=info.size-1,status=200;const range=req.headers.range;
  if(range){const match=/^bytes=(\d*)-(\d*)$/.exec(range);if(!match||(!match[1]&&!match[2])){res.setHeader('Content-Range',`bytes */${info.size}`);reply(res,416,'Invalid range',head);return;}if(match[1]){start=Number(match[1]);end=match[2]?Number(match[2]):end;}else{start=Math.max(0,info.size-Number(match[2]));}if(start>=info.size||start>end||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)){res.setHeader('Content-Range',`bytes */${info.size}`);reply(res,416,'Invalid range',head);return;}end=Math.min(end,info.size-1);status=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${info.size}`);}
  res.setHeader('Content-Length',end-start+1);res.writeHead(status);if(head){res.end();return;}const stream=createReadStream(full,{start,end});stream.on('error',()=>res.destroy());stream.pipe(res);
 });
 server.requestTimeout=10000;server.headersTimeout=10000;server.keepAliveTimeout=5000;return server;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const port=Number(process.env.PORT||8080);const hosts=(process.env.PUBLIC_HOSTS||'').split(',').map(v=>v.trim()).filter(Boolean);const server=createPublicServer({hosts});server.listen(port,'0.0.0.0',()=>console.log(`Leanova public website listening on ${port}`));
 for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(()=>process.exit(0)));
}
