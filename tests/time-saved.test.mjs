import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=n=>fs.readFileSync(new URL('../'+n,import.meta.url),'utf8');
test('time-saved section shows measured engineering figures, labels client figures as estimates and explains the method',()=>{
 const home=read('index.html'),start=home.indexOf('<section class="ch-results" id="time-saved"'),section=home.slice(start,home.indexOf('</section>',start));
 assert.ok(start>home.indexOf('id="how-we-help"')&&start<home.indexOf('id="catalogue"'));
 assert.equal((section.match(/<li>/g)||[]).length,7);
 assert.match(section,/24 Nov to 24 Dec 2026/);
 assert.equal((section.match(/<small>Estimate/g)||[]).length,3);
 assert.match(section,/not measured results/);
 assert.match(section,/<details class="ch-method"><summary>How we counted<\/summary>/);
 assert.match(read('cohesive-home.css'),/\.ch-stats\{grid-template-columns:repeat\(4,minmax\(0,1fr\)\)\}/);
});
