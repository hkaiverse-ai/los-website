import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const read=n=>fs.readFileSync(new URL('../'+n,import.meta.url),'utf8');
// Runs the assistant's own knowledge and offline-answer code; stops before it builds any page element.
function assistant(){
 const source=read('assistant.js'),end=source.indexOf('  /* Two separate launchers');assert.ok(end>0);
 const window={},context=vm.createContext({window,document:{getElementById:()=>null,currentScript:null}});
 vm.runInContext(source.slice(0,end)+'window.answer=faqAnswer;window.knowledge=KB;})();',context);return window;
}
const plain=reply=>JSON.parse(JSON.stringify(reply));
const page=read('ai-agents-microsoft-foundry.html');
test('readiness review questions get the review itself, with working links',()=>{
 const a=assistant();
 for(const question of ['What is the Microsoft Foundry readiness review?','Tell me about the AI agent readiness assessment','How long does the agent readiness review take?','How much is the readiness review?','What happens in the one-week review?','Can I book a call about the readiness review?']){
  const reply=plain(a.answer(question));assert.match(reply.text,/^Our agent readiness review takes one week, at a fixed price agreed in writing\./,question);
  assert.deepEqual(reply.links.map(link=>link[0]),['ai-agents-microsoft-foundry.html#review','contact.html#review'],question);
 }
 assert.match(page,/ id="review"/);assert.match(read('contact.js'),/h === 'review'/);
});
test('a readiness check that is not about an AI agent does not get the agent review',()=>{
 const a=assistant();
 for(const question of ['Can you do a lean readiness assessment for our factory?','Do you offer an inventory readiness check?'])assert.doesNotMatch(plain(a.answer(question))?.text??'',/agent readiness review/,question);
});
test('the answer and the knowledge line say only what the Foundry page says',()=>{
 const a=assistant(),line=a.knowledge.split('\n').filter(x=>x.startsWith('Agent readiness review'));assert.equal(line.length,1);
 for(const claim of ['<h3>Agent readiness review</h3>','<span class="tag">1 week</span><span class="tag">Fixed price</span><span class="tag">Read-only</span>','Fixed price, agreed in writing.','One agent reviewed against six checks','A written report in plain language','A fix plan with effort estimates','We change nothing.','Identity, tool access, audit, spend limits, evaluation and network.','<b>Walkthrough</b><p>We go through the findings with your team'])assert.ok(page.includes(claim),claim);
 for(const text of [line[0],plain(a.answer('readiness review')).text]){
  for(const point of [/one week/i,/fixed price agreed in writing/,/six checks: identity, tool access, audit trail, spend limits, evaluation and network/,/read-only/,/change nothing/,/written report in plain language/,/fix plan with effort estimates/,/walkthrough with (?:their|your) team/])assert.match(text,point);
  assert.doesNotMatch(text,/guarantee|certif|partner|[₹$€£]|\b\d+\s*(?:hours?|days?)\b/i);
 }
});
test('neighbouring questions keep their existing answers',()=>{
 const a=assistant(),text=q=>plain(a.answer(q)).text;
 assert.match(text('Do you work with Microsoft Foundry?'),/^Leanova can design and build AI agents/);
 assert.match(text('How much does a website cost?'),/^Pricing is private/);
 assert.match(text('What is in the order-to-delivery diagnostic?'),/^Our paid Order-to-Delivery Diagnostic/);
 assert.match(text('I need medical advice before my readiness review'),/does not accept patient details/);
});
test('returning visitors get the new assistant: both cached scripts carry new versions',()=>{
 assert.match(read('site.js'),/assistant\.src = 'assistant\.js\?v=15'/);
 for(const name of Object.keys(JSON.parse(read('public-manifest.json'))).filter(n=>n.endsWith('.html')))for(const [,version] of read(name).matchAll(/site\.js\?v=(\d+)/g))assert.equal(version,'53',name);
});
