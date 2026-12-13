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
function mount({search='',hash='',referrer='',hostname='leanovaopexsolutions.com',observeAbort=true,transport}={}){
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
 const location={pathname:'/contact.html',search,hash,hostname};
 function fetchFixture(url,options={}){
  const request={url,options};requests.push(request);if(transport)return transport(url,options);
  if(url==='/api/enquiries/status')return status.promise;
  assert.equal(url,'/api/enquiries','only the same-origin enquiry transport is allowed');
  const d=deferred();Object.assign(request,d);
  if(observeAbort&&options.signal)options.signal.addEventListener('abort',()=>{const e=new Error('synthetic timeout');e.name='AbortError';d.reject(e);},{once:true});
  return d.promise;
 }
 const context=vm.createContext({document,location,window:{addEventListener:(k,fn)=>listeners[k]=fn},URLSearchParams,decodeURIComponent,crypto:{randomUUID:()=>`00000000-0000-4000-8000-${String(++uuid).padStart(12,'0')}`},AbortController,fetch:fetchFixture,setTimeout:(fn,ms)=>{const id=++timerId;timers.set(id,{fn,ms});return id;},clearTimeout:id=>timers.delete(id)});
 vm.runInContext(fs.readFileSync(new URL('../organic-post.js',import.meta.url),'utf8'),context,{filename:'organic-post.js'});
 vm.runInContext(source,context,{filename:'contact.js'});
 const get=id=>{const e=nodes.get(id);assert.ok(e,'fixture element '+id+' exists');return e;};
 return{get,more,context,requests,fields,heading,copy,status,location,get resets(){return resetCount;},get active(){return active;},posts:()=>requests.filter(r=>r.url==='/api/enquiries'),selected:()=>fields.filter(e=>e.name==='service'&&e.checked).map(e=>e.id),fill(){get('name').value=' Synthetic Contact Test ';get('email').value='synthetic@example.invalid';get('msg').value='Clearly synthetic enquiry. No message should leave this test.';get('org').value='Synthetic business';},submit(){get('enq').fire('submit');},hash(value){location.hash=value;listeners.hashchange();},click(id){get(id).fire('click');},change(id,checked){get(id).checked=checked;get('enq').fire('change',{target:get(id)});},async ready(value){if(arguments.length===0)value=true;status.resolve(response(200,{available:value}));await flush();},accept(post,options={}){const{status=202,requestId=post.options.headers['X-Request-ID'],body,...rest}=options;post.resolve(response(status,body??{status:'accepted',requestId},rest));},timeout(){for(const timer of [...timers.values()]){assert.equal(timer.ms,85000);timer.fn();}}};
}

export {mount,flush};
