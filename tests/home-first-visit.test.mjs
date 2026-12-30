import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const home = read('index.html');

test('first-visit links work without the catalogue script or a sign-in', () => {
  const catalogue = home.indexOf('data-solution-catalogue');
  for (const [href, id] of [['inventory.html', 'products'], ['sales.html', 'products'], ['inventory-for-distributors.html" data-distributor-offer', 'products']]) {
    const at = home.indexOf('href="' + href);
    assert.ok(at > home.indexOf('id="' + id + '"') && at < catalogue, href);
    assert.ok(read(href.split('"')[0]));
  }
  assert.match(home, /<article class="ch-product" id="ai-receptionist">/);
});

test('homepage supplies a non-floating phone launcher and keeps the same image and app', () => {
  assert.match(home, /class="ch-home"/);
  assert.match(home, /infinity-process-hero-charcoal-v1\.webp/);
  assert.match(home, /href="https:\/\/aireceptionist\.leanovaopexsolutions\.com\/"/);
  assert.match(home, /<div data-home-assistant-dock><\/div>/);
  assert.match(read('cohesive-home.js'), /slot\.appendChild\(dock\)/);
  const css = read('cohesive-home.css');
  assert.match(css, /\.ch-home \.ch-image-frame img\{[^}]*object-fit:contain/);
  assert.match(css, /\[data-home-assistant-dock\] \.la-dock\{position:static/);
});

test('walkthrough keeps only recognised campaign source and a safe same-origin destination', () => {
  assert.match(home, /href="contact\.html#experts" data-home-walkthrough>Request a walkthrough/);
  const source = read('cohesive-home.js').split('/* Retain only recognised source labels')[1].split('*/')[1];
  for(const [query, expected] of [
    ['?utm_source=LinkedIn', 'contact.html?utm_source=linkedin#experts'],
    ['?utm_source=google&email=buyer%40example.com', 'contact.html?utm_source=google#experts'],
    ['?utm_source=buyer%40example.com', 'contact.html#experts'],
  ]) {
    let href = 'contact.html#experts';
    const link = {setAttribute(name,value){if(name==='href')href=value;}};
    vm.runInNewContext(source,{document:{querySelectorAll:selector=>selector==='[data-home-walkthrough]'?[link]:[]},location:{search:query},URLSearchParams});
    assert.equal(href,expected);
  }
});

test('distributor offer retains the known channel all the way into contextual enquiry', () => {
 const landing = read('inventory-for-distributors.html');
 assert.match(landing,/data-inventory-enquiry>Request a distributor walkthrough/);
 assert.match(landing,/Sample only: Godown A stays at 48 sheets while eight are pending/);
 const code=read('cohesive-home.js').split('/* Retain only recognised source labels')[1].split('*/')[1];
 const links={};
 vm.runInNewContext(code,{document:{querySelectorAll:selector=>[{setAttribute:(name,value)=>{links[selector]=value;}}]},location:{search:'?utm_source=LinkedIn&gclid=ignored'},URLSearchParams});
 assert.equal(links['[data-distributor-offer]'],'inventory-for-distributors.html?utm_source=linkedin');
 assert.equal(links['[data-inventory-enquiry]'],'contact.html?solution=inventory&utm_source=linkedin#project');
});

test('Leanova leads with the company offer before any product examples',()=>{
  const order=['id="ch-heading"','id="how-we-help"','id="asf-loop"','id="products"','id="time-saved"','id="catalogue"','id="solutions"','id="action"','class="cta-band"'];
  const positions=order.map(marker=>home.indexOf(marker));
  assert.ok(positions.every((n,i)=>n>=0&&(!i||n>positions[i-1])));
  assert.match(home,/<details class="ch-catalogue-detail" id="solution-catalogue"><summary>/);
  assert.match(home,/Try the stock demo/);
  assert.match(home,/They don’t send requests, create orders or change real stock/);
});

test('cloud hosting has a real scoped service path without live-partnership claims',()=>{
  const hero=home.slice(home.indexOf('<section class="ch-hero"'),home.indexOf('<section class="ch-how"'));
  assert.match(home,/href="services.html#cloud">Cloud hosting/);
  assert.match(home,/href="services.html#automation">AI &amp; business automation/);
  assert.doesNotMatch(hero,/receptionist/i);
  assert.match(home,/US-based cloud specialists collaborate with our India engineering team/);
  const cloud=read('services.html').match(/<article class="card svc" id="cloud"[\s\S]*?<\/article>/)?.[0]??'';
  assert.match(cloud,/Private networking and staff access/);
  assert.match(cloud,/Monitoring, backups and recovery checks/);
  assert.match(cloud,/agree support hours, access, recovery targets and responsibilities/);
  assert.doesNotMatch(home+cloud,/Microsoft[- ]certified partner|guaranteed uptime/i);
});
