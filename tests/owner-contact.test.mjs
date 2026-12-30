import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Focused DOM and deferred-fetch fixture. It reads the actual page defaults and
// executes the actual browser source; no network request or lead is ever sent.
const source=fs.readFileSync(new URL('../contact.js',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../contact.html',import.meta.url),'utf8');
const decode=s=>String(s).replaceAll('&amp;','&').replaceAll('&quot;','"').replaceAll('&#39;',"'");
function attrs(tag){const out={};for(const m of tag.matchAll(/([\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))out[m[1]]=decode(m[2]??m[3]??m[4]??'');return out;}
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return{promise,resolve,reject};}
const response=(status,body,{invalidJson=false}={})=>({status,ok:status>=200&&status<300,json:()=>invalidJson?Promise.reject(new Error('synthetic invalid JSON')):Promise.resolve(body)});
const flush=async()=>{await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));};
function mount({search='',hash='',referrer='',observeAbort=true}={}){
 const nodes=new Map(),fields=[],listeners={},requests=[],timers=new Map(),status=deferred();let active=null,uuid=0,timerId=0,resetCount=0;
 class Element{
  constructor(tag='div',properties={}){this.tagName=tag.toUpperCase();Object.assign(this,{id:'',name:'',type:'',value:'',defaultValue:'',checked:false,defaultChecked:false,hidden:false,disabled:false,textContent:'',placeholder:'',attributes:{},events:{},children:[]},properties);}
  closest(selector){return this.id==='svc-asf'&&selector==='details'?more:null;}
  setAttribute(k,v){this.attributes[k]=String(v);}getAttribute(k){return this.attributes[k]??null;}
  addEventListener(k,fn){(this.events[k]??=[]).push(fn);}focus(){active=this;}
  fire(k,extra={}){const event={target:this,preventDefault(){this.defaultPrevented=true;},...extra};for(const fn of this.events[k]||[])fn(event);return event;}
  insertBefore(child){this.children.push(child);if(child.id)nodes.set(child.id,child);}
  querySelector(selector){if(this.id==='result')return selector==='h3'?heading:selector==='p'?copy:null;return this.querySelectorAll(selector)[0]||null;}
  querySelectorAll(selector){
   if(this.id!=='enq')return[];
   if(selector==='input[name=service]:checked')return fields.filter(e=>e.tagName==='INPUT'&&e.name==='service'&&e.checked);
   if(selector==='input[name=service]')return fields.filter(e=>e.tagName==='INPUT'&&e.name==='service');
   if(selector==='input:not([type=checkbox]):not([type=radio]), textarea, select')return fields.filter(e=>!['checkbox','radio'].includes(e.type));
   if(selector==='input[type=checkbox], input[type=radio]')return fields.filter(e=>['checkbox','radio'].includes(e.type));
   throw new Error('Unimplemented fixture selector: '+selector);
  }
  reset(){resetCount++;for(const e of fields){e.value=e.defaultValue;e.checked=e.defaultChecked;}}
 }
 for(const match of html.matchAll(/<([a-z][\w-]*)\b([^>]*\bid="[^"]+"[^>]*)>/gi)){const a=attrs(match[2]);nodes.set(a.id,new Element(match[1],{id:a.id,hidden:Object.hasOwn(a,'hidden'),disabled:Object.hasOwn(a,'disabled')}));}
 const formMarkup=/<form\b[^>]*id="enq"[^>]*>([\s\S]*?)<\/form>/i.exec(html)?.[1];assert.ok(formMarkup,'actual contact form exists');
 for(const match of formMarkup.matchAll(/<(input|textarea|select)\b([^>]*)>/gi)){
  const a=attrs(match[2]),id=a.id||'fixture-field-'+fields.length;const e=nodes.get(id)||new Element(match[1],{id});Object.assign(e,{tagName:match[1].toUpperCase(),name:a.name||'',type:a.type||'',value:a.value||'',defaultValue:a.value||'',checked:Object.hasOwn(a,'checked'),defaultChecked:Object.hasOwn(a,'checked')});nodes.set(id,e);fields.push(e);
 }
 const heading=new Element('h3'),copy=new Element('p'),more=new Element('details');const document={referrer,getElementById:id=>nodes.get(id)||null,createElement:tag=>new Element(tag)};
 const location={pathname:'/contact.html',search,hash};
 function fetchFixture(url,options={}){
  const request={url,options};requests.push(request);
  if(url==='/api/enquiries/status')return status.promise;
  assert.equal(url,'/api/enquiries','only the same-origin enquiry transport is allowed');
  const d=deferred();Object.assign(request,d);
  if(observeAbort&&options.signal)options.signal.addEventListener('abort',()=>{const e=new Error('synthetic timeout');e.name='AbortError';d.reject(e);},{once:true});
  return d.promise;
 }
 const context=vm.createContext({document,location,window:{addEventListener:(k,fn)=>listeners[k]=fn},URLSearchParams,decodeURIComponent,crypto:{randomUUID:()=>`00000000-0000-4000-8000-${String(++uuid).padStart(12,'0')}`},AbortController,fetch:fetchFixture,setTimeout:(fn,ms)=>{const id=++timerId;timers.set(id,{fn,ms});return id;},clearTimeout:id=>timers.delete(id)});
 vm.runInContext(source,context,{filename:'contact.js'});
 const get=id=>{const e=nodes.get(id);assert.ok(e,'fixture element '+id+' exists');return e;};
 return{get,more,context,requests,fields,heading,copy,status,location,get resets(){return resetCount;},get active(){return active;},posts:()=>requests.filter(r=>r.url==='/api/enquiries'),selected:()=>fields.filter(e=>e.name==='service'&&e.checked).map(e=>e.id),fill(){get('name').value=' Synthetic Contact Test ';get('email').value='synthetic@example.invalid';get('msg').value='Clearly synthetic enquiry. No message should leave this test.';get('org').value='Synthetic business';},submit(){get('enq').fire('submit');},hash(value){location.hash=value;listeners.hashchange();},click(id){get(id).fire('click');},change(id,checked){get(id).checked=checked;get('enq').fire('change',{target:get(id)});},async ready(value){if(arguments.length===0)value=true;status.resolve(response(200,{available:value}));await flush();},accept(post,options={}){const{status=202,requestId=post.options.headers['X-Request-ID'],body,...rest}=options;post.resolve(response(status,body??{status:'accepted',requestId},rest));},timeout(){for(const timer of [...timers.values()]){assert.equal(timer.ms,85000);timer.fn();}}};
}
const contexts={hospital:['AI receptionist for hospitals','svc-agents'],inventory:['Inventory and godowns','svc-inventory'],sales:['Sales enquiries and follow-ups','svc-sales'],store:['Website and online catalogue','svc-store'],procurement:['Supplier quotations and procurement','svc-procurement'],voice:['AI voice assistance','svc-agents'],lean:['Lean consulting','svc-lean'],automation:['Business workflow automation','svc-procurement'],foundry:['AI integration','svc-agents'],diagnostic:['Process review','svc-lean'],service:['Service coordination','svc-procurement']};
for(const[key,[label,service]]of Object.entries(contexts))test('allowlisted query context '+key+' selects exactly its actual service and normalized payload',async()=>{const m=mount({search:'?solution='+key});assert.deepEqual(m.selected(),[service]);assert.equal(m.get('enquiry-topic').hidden,false);assert.equal(m.get('enquiry-topic').textContent,'Your starting point: '+label);assert.match(m.get('msg').placeholder,/^Example:/);await m.ready();m.fill();m.submit();const post=m.posts()[0],body=JSON.parse(post.options.body);assert.equal(body.page,'/contact.html?solution='+key);assert.deepEqual(body.services,[m.get(service).value]);assert.equal(body.name,'Synthetic Contact Test');assert.equal(post.options.credentials,'same-origin');m.accept(post);await flush();});
for(const solution of ['unknown','__proto__','constructor','<img src=x onerror=globalThis.injected=true>','inventory\u0000'])test('unknown or malicious context stays a plain fallback: '+JSON.stringify(solution),async()=>{const m=mount({search:'?solution='+encodeURIComponent(solution)});assert.deepEqual(m.selected(),['svc-choose']);assert.equal(m.get('enquiry-topic').hidden,true);assert.equal(m.context.injected,undefined);await m.ready();m.fill();m.submit();const post=m.posts()[0];assert.equal(JSON.parse(post.options.body).page,'/contact.html');m.accept(post);await flush();});
test('readiness remains disabled while pending and rejects manual submit before acknowledgement',async()=>{const m=mount();assert.equal(m.get('submit-btn').disabled,true);m.fill();m.submit();assert.equal(m.posts().length,0);assert.equal(m.get('submit-btn').disabled,true);await m.ready(true);assert.equal(m.get('submit-btn').disabled,false);assert.match(m.get('contact-availability').textContent,/Online enquiries are available/);});
for(const available of [false,null,'true',1,{},undefined])test('only literal available true enables submission: '+JSON.stringify(available),async()=>{const m=mount();await m.ready(available);assert.equal(m.get('submit-btn').disabled,true);m.fill();m.submit();assert.equal(m.posts().length,0);assert.match(m.get('contact-availability').textContent,/currently unavailable/);});
for(const kind of ['network','HTTP','JSON'])test('readiness '+kind+' error disables the form honestly',async()=>{const m=mount();if(kind==='network')m.status.reject(new Error('synthetic unreachable'));else m.status.resolve(response(kind==='HTTP'?503:200,{}, {invalidJson:kind==='JSON'}));await flush();assert.equal(m.get('submit-btn').disabled,true);assert.match(m.get('contact-availability').textContent,/email, phone or WhatsApp/);m.fill();m.submit();assert.equal(m.posts().length,0);});
for(const hash of ['#experts','#project','#review','#asf'])test('legacy hash '+hash+' restores its mode and bounded preset',()=>{const m=mount({hash});const project=hash!=='#experts';assert.equal(m.get('tab-project').getAttribute('aria-selected'),project?'true':'false');assert.equal(m.get('f-project').hidden,!project);assert.equal(m.get('enq').hidden,false);assert.equal(m.get('result').hidden,true);if(hash==='#review'){assert.equal(m.get('svc-agents').checked,true);assert.match(m.get('msg').value,/one-week agent readiness review/);}if(hash==='#asf'){assert.equal(m.get('svc-asf').checked,true);assert.match(m.get('msg').value,/business analysis workspace/);assert.equal(m.more.open,true);}});
// A 202 means the enquiry is stored (a synced draft file, or a Dynamics receipt read back). It proves nothing about email or a person having read it.
const THANK_YOU='Your enquiry has been received. Keep the reference below in case you need to ask about it. For anything urgent, WhatsApp or call +91 93466 95118.';
const OVERCLAIM=/e-?mail|delivered|our team|has been read|will (?:reply|call)|within/i;
test('the thank-you text in the page itself matches the script, before and after contact.js runs',()=>{const html=fs.readFileSync(new URL('../contact.html',import.meta.url),'utf8');const panel=html.slice(html.indexOf('id="result"'),html.indexOf('id="again"'));assert.ok(panel.includes('<h3>Thank you. We have your enquiry.</h3>'));assert.ok(panel.includes('<p>'+THANK_YOU+'</p>'));assert.match(html,/contact\.js\?v=enquiry-copy-7"/);assert.ok(html.includes('Call +91 93466 95118'));});
test('no success wording appears while sending or after an unconfirmed reply',async()=>{const m=mount();await m.ready();m.fill();m.submit();assert.equal(m.get('submit-btn').textContent,'Sending…');assert.equal(m.get('result').hidden,true);m.accept(m.posts()[0],{status:502,body:{}});await flush();assert.equal(m.get('result').hidden,true);assert.doesNotMatch(m.get('send-err').textContent,/thank you|we have your enquiry|received|recorded/i);});
test('matching202 acceptance shows a reference without claiming email delivery',async()=>{const m=mount();await m.ready();m.fill();m.submit();const p=m.posts()[0];assert.equal(m.get('submit-btn').disabled,true);m.submit();assert.equal(m.posts().length,1);m.accept(p);await flush();assert.equal(m.resets,1);assert.equal(m.get('enq').hidden,true);assert.equal(m.get('result').hidden,false);assert.equal(m.active,m.get('result'));assert.equal(m.get('enquiry-reference').textContent,'Request reference: '+p.options.headers['X-Request-ID']);assert.equal(m.heading.textContent,'Thank you. We have your enquiry.');assert.equal(m.copy.textContent,THANK_YOU);assert.doesNotMatch(m.heading.textContent+m.copy.textContent,OVERCLAIM);assert.equal(m.get('submit-btn').disabled,false);});
for(const ack of [{status:200},{status:500},{requestId:'wrong-id'},{body:{}},{invalidJson:true}])test('uncertain acknowledgement preserves all fields and same request ID on retry: '+JSON.stringify(ack),async()=>{const m=mount();await m.ready();m.fill();m.submit();const first=m.posts()[0];m.accept(first,ack);await flush();assert.equal(m.get('msg').value,'Clearly synthetic enquiry. No message should leave this test.');assert.equal(m.get('enq').hidden,false);assert.equal(m.get('result').hidden,true);assert.equal(m.resets,0);assert.equal(m.get('send-err').hidden,false);assert.match(m.get('send-err').textContent,/could not confirm acceptance/);m.submit();const second=m.posts()[1];assert.equal(second.options.headers['X-Request-ID'],first.options.headers['X-Request-ID']);m.accept(second);await flush();});
test('network uncertainty and timeout keep editable details rather than fabricating success',async()=>{for(const kind of ['network','timeout']){const m=mount();await m.ready();m.fill();m.submit();if(kind==='timeout')m.timeout();else m.posts()[0].reject(new Error('synthetic network uncertainty'));await flush();assert.equal(m.resets,0);assert.equal(m.get('enq').hidden,false);assert.equal(m.get('email').value,'synthetic@example.invalid');assert.match(m.get('send-err').textContent,/details are still here/);assert.equal(m.get('submit-btn').disabled,false);}});
test('a late accepted reply preserves changed text and service selection',async()=>{const m=mount({search:'?solution=inventory'});await m.ready();m.fill();m.submit();const sent=m.posts()[0];m.get('msg').value='Unsaved changes made while request was in flight.';m.change('svc-sales',true);m.accept(sent);await flush();assert.equal(m.resets,0);assert.equal(m.get('msg').value,'Unsaved changes made while request was in flight.');assert.equal(m.get('svc-sales').checked,true);assert.equal(m.get('enq').hidden,false);assert.equal(m.get('result').hidden,true);assert.equal(m.get('send-ok').hidden,false);assert.match(m.get('send-ok').textContent,/You have since edited the form/);assert.match(m.get('send-ok').textContent,/^Thank you, we have your enquiry as you sent it\./);assert.doesNotMatch(m.get('send-ok').textContent,OVERCLAIM);assert.ok(m.get('send-ok').textContent.endsWith('Reference: '+sent.options.headers['X-Request-ID']));});
test('a late reply cannot reset a changed enquiry mode or project details',async()=>{const m=mount();await m.ready();m.fill();m.submit();const sent=m.posts()[0];m.click('tab-project');m.get('timeline').value='Within3months';m.accept(sent);await flush();assert.equal(m.resets,0);assert.equal(m.get('tab-project').getAttribute('aria-selected'),'true');assert.equal(m.get('timeline').value,'Within3months');assert.equal(m.get('submit-btn').textContent,'Send project enquiry');assert.equal(m.get('send-ok').hidden,false);});
test('edited retry gets a new ID; Again starts a distinct request even for identical content',async()=>{const m=mount();await m.ready();m.fill();m.submit();const first=m.posts()[0];first.reject(new Error('synthetic uncertainty'));await flush();m.get('msg').value+=' Changed request.';m.submit();const second=m.posts()[1];assert.notEqual(second.options.headers['X-Request-ID'],first.options.headers['X-Request-ID']);m.accept(second);await flush();m.click('again');m.fill();m.submit();const third=m.posts()[2];assert.notEqual(third.options.headers['X-Request-ID'],second.options.headers['X-Request-ID']);m.accept(third);await flush();});
// Explicit regressions: these assert intended behaviour and may expose source defects.
test('malformed campaign encoding safely falls back without losing enquiry context',async()=>{let m;assert.doesNotThrow(()=>{m=mount({search:'?solution=inventory&utm_source=%E0%A4%A'});});await m.ready();m.fill();m.submit();const post=m.posts()[0],data=JSON.parse(post.options.body);assert.equal(data.source,'website');assert.equal(data.page,'/contact.html?solution=inventory');assert.deepEqual(m.selected(),['svc-inventory']);m.accept(post);await flush();});
test('Again preserves the displayed context and its matching selected service',async()=>{const m=mount({search:'?solution=inventory'});await m.ready();m.fill();m.submit();m.accept(m.posts()[0]);await flush();m.click('again');assert.equal(m.get('enquiry-topic').textContent,'Your starting point: Inventory and godowns');assert.deepEqual(m.selected(),['svc-inventory']);});
for(const[hash,service]of [['#review','svc-agents'],['#asf','svc-asf']])test('legacy preset '+hash+' replaces the fallback Help me choose selection',()=>{const m=mount({hash});assert.deepEqual(m.selected(),[service]);});

test('overlong email stays visible with specific validation and no submission',async()=>{const m=mount();await m.ready();m.fill();m.get('email').value='a'.repeat(91)+'@test.test';m.submit();await flush();assert.equal(m.posts().length,0);assert.equal(m.get('email-err').hidden,false);assert.match(m.get('email-err').textContent,/100 characters/);assert.equal(m.get('email').value.length,101);assert.equal(m.resets,0);});
test('server email field rejection preserves every field and request reference without false acknowledgement',async()=>{const m=mount();await m.ready();m.fill();m.submit();const first=m.posts()[0];m.accept(first,{status:400,body:{error:{code:'EMAIL_TOO_LONG'}}});await flush();assert.equal(m.resets,0);assert.equal(m.get('email-err').hidden,false);assert.match(m.get('email-err').textContent,/100 characters/);assert.match(m.get('send-err').textContent,/still here/);assert.equal(m.get('msg').value,'Clearly synthetic enquiry. No message should leave this test.');m.submit();assert.equal(m.posts()[1].options.headers['X-Request-ID'],first.options.headers['X-Request-ID']);});

test('email paste validation keeps the original address intact instead of HTML maxlength truncation',async()=>{const html=fs.readFileSync(new URL('../contact.html',import.meta.url),'utf8');const field=/<input\b[^>]*id="email"[^>]*>/.exec(html)[0];assert.doesNotMatch(field,/\bmaxlength=/i);const m=mount();await m.ready();m.fill();const pasted='contact.'+'long'.repeat(25)+'@company.test';m.get('email').value=pasted;m.submit();await flush();assert.equal(m.get('email').value,pasted);assert.equal(m.posts().length,0);assert.equal(m.get('email-err').hidden,false);assert.match(m.get('email-err').textContent,/100 characters/);});

test('offline form lets visitors open a draft to the published inbox without POST or a success claim',async()=>{
 const m=mount({search:'?solution=sales',hash:'#project'});
 assert.equal(m.get('email-enquiry').hidden,true);
 await m.ready(false);
 assert.equal(m.get('submit-btn').hidden,true);
 assert.equal(m.get('email-enquiry').hidden,false);
 m.fill();m.get('msg').value='Need a callback & test of #2?\nUnicode: హైదరాబాద్';
 m.get('timeline').value='Within a month';
 m.click('email-enquiry');
 const u=new URL(m.location.href);
 assert.equal(u.protocol,'mailto:');
 assert.equal(u.pathname,'info@leanovaopexsolutions.com');
 assert.equal(u.searchParams.get('subject'),'Leanova project enquiry');
 assert.match(u.searchParams.get('body'),/Need a callback & test of #2\?[\s\S]*హైదరాబాద్/);
 assert.match(u.searchParams.get('body'),/Timeline: Within a month/);
 assert.match(m.get('email-draft-note').textContent,/Review and send/);
 assert.equal(m.get('email-draft-text').value,u.searchParams.get('body'));
 assert.equal(m.get('result').hidden,true);
 assert.equal(m.posts().length,0);
 assert.equal(m.resets,0);
});
test('offline long message stays intact and copyable with no mail launch',async()=>{
 const m=mount();await m.ready(false);m.fill();
 const message='తెలుగు & scope\n'.repeat(200);m.get('msg').value=message;
 m.click('email-enquiry');
 assert.equal(m.location.href,undefined);
 assert.equal(m.get('email-draft-copy').hidden,false);
 assert.match(m.get('email-draft-note').textContent,/Nothing has been sent/);
 assert.ok(m.get('email-draft-text').value.endsWith(message.trim()));
 assert.equal(m.get('msg').value,message);
 assert.equal(m.posts().length,0);
});
test('email draft cannot start while intake is ready or while no message is entered',async()=>{
 const m=mount();await m.ready(false);m.click('email-enquiry');
 assert.equal(m.get('msg-err').hidden,false);
 assert.equal(m.location.href,undefined);
 const n=mount();await n.ready(true);n.fill();n.click('email-enquiry');
 assert.equal(n.get('email-enquiry').hidden,true);
 assert.equal(n.location.href,undefined);
 assert.equal(n.posts().length,0);
});

test('qualification and allowed attribution reach both delivery paths without silent truncation', async () => {
 const query='?solution=inventory&utm_source=LinkedIn&email=do-not-copy%40example.invalid';
 const online=mount({search:query,hash:'#experts'});
 await online.ready(true);
 online.fill();
 online.get('locations').value='2–5 locations';
 online.get('timeline').value='Within a month';
 online.submit();
 const body=JSON.parse(online.posts()[0].options.body);
 assert.equal(body.source,'linkedin');
 assert.equal(body.page,'/contact.html?solution=inventory');
 assert.equal(body.timeline,'Within a month');
 assert.match(body.message,/^Locations affected: 2–5 locations\n\nClearly synthetic/);
 assert.doesNotMatch(JSON.stringify(body),/do-not-copy/);
 const offline=mount({search:query,hash:'#experts'});
 await offline.ready(false);
 offline.fill();
 offline.get('locations').value='2–5 locations';
 offline.get('timeline').value='Within a month';
 offline.click('email-enquiry');
 const draft=new URL(offline.location.href).searchParams.get('body');
 for(const line of ['Locations affected: 2–5 locations','Starting point: Inventory and godowns','Source (channel hint): linkedin','Timeline: Within a month']) assert.ok(draft.includes(line),line);
 assert.equal(offline.posts().length,0);
 assert.doesNotMatch(draft,/do-not-copy/);
});

test('unrecognised campaign values and deceptive referrer suffixes do not enter the lead record', async () => {
 const m=mount({search:'?utm_source=private%40example.invalid',referrer:'https://linkedin.com.example.invalid/'});
 await m.ready();
 m.fill();
 m.submit();
 assert.equal(JSON.parse(m.posts()[0].options.body).source,'website');
});

test('uncertain reply displays stable own reference visibly and keeps pending copy and draft truthful',async()=>{const m=mount();await m.ready();m.fill();m.submit();const p=m.posts()[0];assert.equal(m.get('submit-btn').textContent,'Sending…');m.accept(p,{status:502,body:{error:{code:'ACCEPTANCE_UNCONFIRMED'},requestId:'untrusted-other-reference'}});await flush();assert.equal(m.get('send-err').hidden,false);assert.ok(m.get('send-err').textContent.includes(p.options.headers['X-Request-ID']));assert.ok(!m.get('send-err').textContent.includes('untrusted-other-reference'));assert.doesNotMatch(m.get('send-err').textContent,/was accepted/);assert.equal(m.get('result').hidden,true);assert.equal(m.resets,0);m.submit();assert.equal(m.posts()[1].options.headers['X-Request-ID'],p.options.headers['X-Request-ID']);m.accept(m.posts()[1]);await flush();});
test('while the status check is pending the button says to wait, and neither send nor draft is offered',async()=>{
 assert.match(html,/id="submit-btn" aria-describedby="submit-wait" disabled>Please wait…</);
 for(const available of [true,false]){
  const m=mount();
  assert.equal(m.get('submit-btn').textContent,'Please wait…');assert.equal(m.get('submit-wait').hidden,false);assert.equal(m.get('email-enquiry').hidden,true);
  m.click('tab-project');assert.equal(m.get('submit-btn').textContent,'Please wait…');
  m.fill();m.submit();m.click('email-enquiry');
  assert.equal(m.posts().length,0);assert.equal(m.get('submit-wait').hidden,false);assert.equal(m.get('email-enquiry').hidden,true);assert.equal(m.get('submit-btn').disabled,true);
  await m.ready(available);
  assert.equal(m.get('submit-wait').hidden,true);assert.equal(m.get('submit-btn').textContent,'Send project enquiry');
  assert.equal(m.get('submit-btn').hidden,!available);assert.equal(m.get('submit-btn').disabled,!available);assert.equal(m.get('email-enquiry').hidden,available);
 }
});
