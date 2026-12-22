import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import vm from 'node:vm';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createPublicServer} from '../public-server.mjs';
import {createSignIn,safeNext} from '../signin.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const SECRET='x'.repeat(40);
const ENV={SIGNIN_ENABLED:'true',SESSION_SECRET:SECRET,GOOGLE_CLIENT_ID:'g-id',GOOGLE_CLIENT_SECRET:'g-secret',MICROSOFT_ISSUER:'https://login.microsoftonline.com/common/v2.0',MICROSOFT_CLIENT_ID:'m-id',MICROSOFT_CLIENT_SECRET:'m-secret',APPLE_CLIENT_ID:'a',APPLE_TEAM_ID:'t',APPLE_KEY_ID:'k',APPLE_PRIVATE_KEY:'p'};
const quiet={warn(){}};
// Fake providers: no network. begin() returns a fixed state; finish() checks it the way oidc.js does.
let identity={email:'asha@example.com',name:'Asha Rao'};
const fakeProvider=cfg=>({key:cfg.key,label:cfg.label,formPost:false,configuredRedirect:'',
 async begin(redirectUri){return{url:`https://idp.example/${cfg.key}?redirect_uri=${encodeURIComponent(redirectUri)}`,state:'st-'+cfg.key,nonce:'n',verifier:'v'};},
 async finish(params,t){if(params.error)throw Error(`${cfg.label} sign-in was cancelled.`);if(!t||params.state!==t.state||t.provider!==cfg.key)throw Error('Sign-in expired. Please try again.');return{iss:'iss',sub:'1',...identity};}});

const signIn=createSignIn({env:ENV,createProviderFn:fakeProvider,log:quiet});
const server=createPublicServer({root,signIn});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;
test.after(()=>new Promise(r=>server.close(r)));
function request(url,{host='leanovaopexsolutions.com',method='GET',headers={},body}={}){return new Promise((resolve,reject)=>{const q=http.request({hostname:'127.0.0.1',port,path:url,method,headers:{Host:host,...headers}},res=>{const c=[];res.on('data',d=>c.push(d));res.on('end',()=>{const text=Buffer.concat(c).toString();let json=null;try{json=JSON.parse(text)}catch{}resolve({status:res.statusCode,headers:res.headers,text,json})})});q.on('error',reject);q.end(body);});}
const cookies=r=>[].concat(r.headers['set-cookie']||[]);
const pair=(r,name)=>{const c=cookies(r).find(v=>v.startsWith(name+'='));return c?c.split(';')[0]:null;};
async function signInAs(provider,next='/contact.html'){
 const start=await request(`/auth/${provider}/start?next=${encodeURIComponent(next)}`);
 const flow=pair(start,'leanova_signin');
 const cb=await request(`/auth/${provider}/callback?state=st-${provider}&code=c`,{headers:{Cookie:flow}});
 return {start,cb,session:pair(cb,'leanova_session')};
}

test('off unless enabled, with a long secret and a Google or Microsoft setting',()=>{
 assert.equal(createSignIn({env:{...ENV,SIGNIN_ENABLED:''},log:quiet}),null);
 assert.equal(createSignIn({env:{...ENV,SESSION_SECRET:'short'},log:quiet}),null);
 assert.equal(createSignIn({env:{SIGNIN_ENABLED:'true',SESSION_SECRET:SECRET,APPLE_CLIENT_ID:'a',APPLE_TEAM_ID:'t',APPLE_KEY_ID:'k',APPLE_PRIVATE_KEY:'p'},log:quiet}),null);
 assert.equal(createSignIn({env:{...ENV,GOOGLE_BLOCKED_CLIENT_IDS:'g-id'},log:quiet}),null,'another product\'s client ID is refused');
});

test('signed-out visitors see only the Google and Microsoft buttons, no email or Apple',async()=>{
 const r=await request('/api/auth/me');
 assert.equal(r.status,200);assert.match(r.headers['cache-control'],/no-store/);
 assert.deepEqual(r.json.signIn,[{key:'google',label:'Google'},{key:'microsoft',label:'Microsoft'}]);
 assert.equal(r.json.emailSignIn,false);assert.equal(r.json.user,null);assert.equal(r.json.stateless,true);
});

test('other hosts (service subdomains, Azure default address) do not offer sign-in',async()=>{
 const r=await request('/api/auth/me',{host:'sales.leanovaopexsolutions.com'});
 assert.deepEqual(r.json.signIn,[]);
 assert.equal((await request('/auth/google/start',{host:'sales.leanovaopexsolutions.com'})).headers.location,'/');
 assert.equal((await request('/api/auth/me',{host:'untrusted.example'})).status,400);
});

for(const provider of ['google','microsoft'])test(`${provider}: start, callback, signed-in cookie, sign out`,async()=>{
 const {start,cb,session}=await signInAs(provider);
 assert.equal(start.status,302);
 assert.equal(start.headers.location,`https://idp.example/${provider}?redirect_uri=${encodeURIComponent(`https://leanovaopexsolutions.com/auth/${provider}/callback`)}`);
 for(const c of cookies(start))assert.match(c,/HttpOnly; Secure; Path=\/; SameSite=Lax/);
 assert.equal(cb.status,302);assert.equal(cb.headers.location,'/contact.html');
 assert.ok(session);assert.match(cookies(cb).find(c=>c.startsWith('leanova_session=')),/Max-Age=2592000/);
 const me=await request('/api/auth/me',{headers:{Cookie:session}});
 assert.deepEqual(me.json.user,{name:'Asha Rao',email:'asha@example.com'});assert.deepEqual(me.json.connected,[provider]);
 const plain=await request('/api/auth/signout',{method:'POST',headers:{Cookie:session}});
 assert.equal(plain.status,415,'a plain form post from another site cannot sign anyone out');
 const out=await request('/api/auth/signout',{method:'POST',headers:{Cookie:session,'Content-Type':'application/json'},body:'{}'});
 assert.equal(out.status,200);assert.match(pair(out,'leanova_session'),/^leanova_session=$/);
});

test('a changed session cookie is not accepted',async()=>{
 const {session}=await signInAs('google');
 const [name,value]=session.split('=');const [p,s]=decodeURIComponent(value).split('.');
 const forged=Buffer.from(JSON.stringify({...JSON.parse(Buffer.from(p,'base64url')),e:'boss@example.com'})).toString('base64url')+'.'+s;
 assert.equal((await request('/api/auth/me',{headers:{Cookie:`${name}=${encodeURIComponent(forged)}`}})).json.user,null);
});

test('a callback without the matching sign-in cookie, or cancelled, goes back with a message',async()=>{
 const r=await request('/auth/google/callback?state=st-google&code=c');
 assert.equal(r.status,302);assert.match(r.headers.location,/^\/\?signin_error=Sign-in%20expired/);assert.equal(pair(r,'leanova_session'),null);
 const start=await request('/auth/microsoft/start?next=/work.html');
 const c=await request('/auth/microsoft/callback?error=access_denied&state=st-microsoft',{headers:{Cookie:pair(start,'leanova_signin')}});
 assert.match(c.headers.location,/^\/work\.html\?signin_error=Microsoft%20sign-in%20was%20cancelled/);
});

test('no verified email: no session',async()=>{
 identity={email:'',name:'No Mail'};
 try{const {cb,session}=await signInAs('google');assert.equal(session,null);assert.match(cb.headers.location,/did%20not%20share%20a%20verified%20email/);}
 finally{identity={email:'asha@example.com',name:'Asha Rao'};}
});

test('return addresses stay on this site',()=>{
 for(const bad of ['https://evil.example','//evil.example','/\\evil.example','/auth/google/start','/api/auth/me','javascript:alert(1)',''])assert.equal(safeNext(bad),'/',bad);
 assert.equal(safeNext('/contact.html#experts'),'/contact.html#experts');
});

test('Apple, email/password and account-store endpoints are not available',async()=>{
 assert.equal((await request('/auth/apple/start')).headers.location,'/');
 for(const url of ['/api/auth/login','/api/auth/signup','/api/auth/delete','/api/auth/disconnect','/api/auth/password'])
  assert.equal((await request(url,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,404,url);
});

test('static pages are unchanged while sign-in is on',async()=>{
 assert.equal((await request('/')).status,200);assert.equal((await request('/healthz',{host:'127.0.0.1'})).status,200);
});

test('account page in cookie-only mode shows who is signed in and only Sign out',async()=>{
 const ids=['acct-who','acct-body','acct-error','acct-ok','idp-section','pw-section','acct-delete','acct-end-h'];
 const el=new Map(ids.map(id=>[id,{hidden:id==='acct-body',textContent:'',innerHTML:'',addEventListener(){}}]));
 const account={stateless:true,user:{name:'Asha <b>',email:'asha@example.com'},connected:['microsoft'],signIn:[],hasPassword:false};
 vm.runInNewContext(await fs.readFile(path.join(root,'account.js'),'utf8'),{window:{leanovaAccount:Promise.resolve(account)},location:{search:'',replace(){}},confirm:()=>false,document:{querySelector:()=>({dataset:{page:'account'}}),getElementById:id=>el.get(id)||null}});
 await new Promise(r=>setImmediate(r));
 assert.equal(el.get('acct-body').hidden,false);
 for(const id of ['idp-section','pw-section','acct-delete'])assert.equal(el.get(id).hidden,true,id);
 assert.equal(el.get('acct-end-h').textContent,'Sign out');
 assert.match(el.get('acct-who').innerHTML,/Asha &#60;b&#62;/);assert.match(el.get('acct-who').innerHTML,/Signed in with Microsoft/);
});
