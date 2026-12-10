import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const home = read('index.html');

test('first-visit links work without the catalogue script or a sign-in', () => {
  const paths = home.match(/<nav class="ch-quick-paths"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
  assert.ok(paths);
  assert.ok(home.indexOf('class="ch-quick-paths"') < home.indexOf('data-solution-catalogue'));
  for (const [href, label] of [
    ['inventory-for-distributors.html', 'Track stock'],
    ['sales.html', 'Manage sales follow-ups'],
    ['#ai-receptionist', 'See the AI receptionist'],
  ]) {
    assert.ok(paths.includes('href="' + href + '"><strong>' + label), label);
    assert.ok(href.startsWith('#') ? home.includes('id="' + href.slice(1) + '"') : read(href));
  }
  assert.match(paths, /sample quote follow-up\. No live data/);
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
  const source = read('cohesive-home.js').split('/* Keep recognised campaign channels')[1].split('*/')[1];
  for(const [query, expected] of [
    ['?utm_source=LinkedIn', 'contact.html?utm_source=linkedin#experts'],
    ['?utm_source=google&email=buyer%40example.com', 'contact.html?utm_source=google#experts'],
    ['?utm_source=buyer%40example.com', 'contact.html#experts'],
  ]) {
    let href = 'contact.html#experts';
    const link = {setAttribute(name,value){if(name==='href')href=value;}};
    vm.runInNewContext(source,{document:{querySelector:()=>link},location:{search:query},URLSearchParams});
    assert.equal(href,expected);
  }
});
