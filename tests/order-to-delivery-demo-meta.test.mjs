import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=n=>fs.readFileSync(new URL('../'+n,import.meta.url),'utf8');
test('order-to-delivery demo has one descriptive title and one search description that says it is a simulated demo',()=>{
 const page=read('order-to-delivery-demo.html'),head=page.slice(0,page.indexOf('</head>'));
 assert.deepEqual(head.match(/<title>[^<]*<\/title>/g),['<title>Order-to-Delivery Demo | Leanova Opex Solutions</title>']);
 const descriptions=[...head.matchAll(/<meta name="description" content="([^"]*)">/g)];assert.equal(descriptions.length,1);
 const text=descriptions[0][1];assert.ok(text.length>=70&&text.length<=160,'length '+text.length);
 assert.match(text,/simulated data/);assert.match(page,/Interactive demo · Simulated data/);
 assert.notEqual(text,/<meta name="description" content="([^"]*)">/.exec(read('order-to-delivery-diagnostic.html'))[1]);
});
