import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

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
  assert.match(paths, /sample quote and follow-up\. No live data/);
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
