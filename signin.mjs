// "Sign in with Google / Microsoft" for the public Leanova website on Azure Container Apps.
//
// Off unless SIGNIN_ENABLED=true, SESSION_SECRET (32+ characters) and at least one provider's settings
// exist. The site scales to zero and keeps no disk, so nothing is stored: the signed-in visitor's name,
// email and provider live in an HMAC-signed, HttpOnly cookie for 30 days. Signing out clears it.
// No accounts database, no passwords, no linking of providers by email.
//
// Sign-in is offered only on SIGNIN_HOSTS (default: leanovaopexsolutions.com), because the provider apps
// accept only return addresses registered for those hosts. Other hosts answer as if sign-in were off.
import crypto from 'node:crypto';
import {providerConfigs,createProvider,signer} from './server/oidc.js';

const DAY=864e5,SESSION_DAYS=30,RENEW_BELOW_DAYS=15;
const SESSION='leanova_session',SIGNIN='leanova_signin';
const KEYS=new Set(['google','microsoft']);

function cookie(req,name){
 const m=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='));
 if(!m)return null;try{return decodeURIComponent(m.slice(name.length+1));}catch{return null;}
}
function addCookie(res,name,value,maxAge){
 const prev=res.getHeader('Set-Cookie');const list=prev?[].concat(prev):[];
 list.push(`${name}=${encodeURIComponent(value)}; HttpOnly; Secure; Path=/; SameSite=Lax; Max-Age=${maxAge}`);
 res.setHeader('Set-Cookie',list);
}
function json(res,status,body){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(body));}
function redirect(res,to){res.writeHead(302,{Location:to,'Cache-Control':'no-store'});res.end();}
// Where to go after signing in: a page of this site only.
export function safeNext(v){
 const s=String(v||'');
 if(!/^\/([^/\\]|$)/.test(s)||/[\r\n\\]/.test(s)||s.startsWith('/auth/')||s.startsWith('/api/'))return '/';
 return s.slice(0,300);
}
function withError(to,msg){const [page,hash]=String(to).split('#');return page+(page.includes('?')?'&':'?')+'signin_error='+encodeURIComponent(msg)+(hash?'#'+hash:'');}

/** Returns null when sign-in is off; otherwise a handler(req,res,host,path) that returns true if it answered. */
export function createSignIn({env=process.env,now=Date.now,createProviderFn=createProvider,log=console}={}){
 if(env.SIGNIN_ENABLED!=='true')return null;
 const secret=env.SESSION_SECRET||'';
 if(secret.length<32){log.warn('Sign-in is off: SESSION_SECRET must be at least 32 characters.');return null;}
 let providers;
 try{providers=new Map(providerConfigs(env).filter(c=>KEYS.has(c.key)).map(c=>[c.key,createProviderFn(c)]));}
 catch(e){log.warn('Sign-in is off: '+e.message);return null;}
 if(!providers.size){log.warn('Sign-in is off: no Google or Microsoft settings.');return null;}
 const hosts=new Set(String(env.SIGNIN_HOSTS||'leanovaopexsolutions.com').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean));
 const signed=signer(secret);
 const list=()=>[...providers.values()].map(p=>({key:p.key,label:p.label}));
 const hits=new Map();
 function limited(key,max,windowMs){
  const t=now(),h=(hits.get(key)||[]).filter(x=>x>t-windowMs);h.push(t);hits.set(key,h);
  if(hits.size>4096)for(const [k,v]of hits)if(!v.some(x=>x>t-windowMs))hits.delete(k);
  return h.length>max;
 }
 function session(req){const s=signed.unsign(cookie(req,SESSION));return s&&typeof s.e==='string'&&KEYS.has(s.p)?s:null;}
 function startSession(res,who){const exp=now()+SESSION_DAYS*DAY;addCookie(res,SESSION,signed.sign({n:who.n,e:who.e,p:who.p,exp}),SESSION_DAYS*86400);}

 return async function handle(req,res,host,path){
  if(!path.startsWith('/api/auth/')&&!path.startsWith('/auth/'))return false;
  const on=hosts.has(host);
  if(path==='/api/auth/me'&&req.method==='GET'){
   const s=on?session(req):null;
   if(s&&s.exp-now()<RENEW_BELOW_DAYS*DAY)startSession(res,s);
   json(res,200,{signIn:on?list():[],emailSignIn:false,stateless:true,user:s?{name:s.n,email:s.e}:null,connected:s?[s.p]:[],hasPassword:false});
   return true;
  }
  if(path==='/api/auth/signout'&&req.method==='POST'){
   // JSON only: another site's page cannot send it without a CORS preflight.
   if(!/^application\/json(?:\s*;.*)?$/i.test(req.headers['content-type']||'')){json(res,415,{error:'Unsupported request.'});return true;}
   req.resume();addCookie(res,SESSION,'',0);json(res,200,{ok:true});return true;
  }
  const m=/^\/auth\/([a-z]+)\/(start|callback)$/.exec(path);
  if(!m||!on||req.method!=='GET'){if(path.startsWith('/api/'))json(res,404,{error:'This option is not available.'});else redirect(res,'/');return true;}
  const p=providers.get(m[1]);if(!p){redirect(res,'/');return true;}
  const url=new URL(req.url,'https://'+host);
  const redirectUri=p.configuredRedirect||`https://${host}/auth/${p.key}/callback`;
  if(m[2]==='start'){
   const next=safeNext(url.searchParams.get('next'));
   const ip=crypto.createHash('sha256').update(String(req.socket.remoteAddress||'')).digest('hex');
   if(limited('signin:'+ip,20,15*60e3)){redirect(res,withError(next,'Too many attempts. Please wait a few minutes and try again.'));return true;}
   let b;try{b=await p.begin(redirectUri);}catch(e){redirect(res,withError(next,e.message));return true;}
   addCookie(res,SIGNIN,signed.sign({provider:p.key,state:b.state,nonce:b.nonce,verifier:b.verifier,redirectUri,next,exp:now()+10*60e3}),600);
   redirect(res,b.url);return true;
  }
  const t=signed.unsign(cookie(req,SIGNIN));addCookie(res,SIGNIN,'',0);
  const back=safeNext(t?.next);
  let who;
  try{who=await p.finish(Object.fromEntries(url.searchParams),t);}
  catch(e){log.warn(`${p.label} sign-in failed: ${e.message}`);redirect(res,withError(back,e.message));return true;}
  if(!who.email){redirect(res,withError(back,`${p.label} did not share a verified email address. Please allow email access and try again.`));return true;}
  startSession(res,{n:String(who.name||'').slice(0,100),e:String(who.email).slice(0,254),p:p.key});
  redirect(res,back);return true;
 };
}
