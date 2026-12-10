import test from 'node:test';
import assert from 'node:assert/strict';
import { mount, flush } from './contact-fixture.mjs';

test('apex fallback links to the first-party Sales form without transmitting typed data', async () => {
  const page=mount({hostname:'leanovaopexsolutions.com',search:'?solution=voice&utm_source=INSTAGRAM&name=Private&campaign=private',hash:'#project'});
  assert.equal(page.get('sales-enquiry-route').hidden,true);
  page.fill();
  await page.ready(false);
  assert.equal(page.get('sales-enquiry-route').hidden,false);
  assert.equal(page.get('sales-enquiry-link').getAttribute('href'),'https://sales.leanovaopexsolutions.com/contact.html?solution=voice&utm_source=instagram#project');
  assert.equal(page.get('email-enquiry').hidden,false);
  assert.equal(page.get('submit-btn').disabled,true);
  assert.equal(page.posts().length,0);
  page.click('tab-experts');
  assert.match(page.get('sales-enquiry-link').getAttribute('href'),/#experts$/);
});

test('www fallback preserves reviewed anchors and ignores unknown URL parameters', async () => {
  const page=mount({hostname:'www.leanovaopexsolutions.com',search:'?solution=__proto__&utm_source=untrusted',hash:'#review'});
  await page.ready(false);
  assert.equal(page.get('sales-enquiry-link').getAttribute('href'),'https://sales.leanovaopexsolutions.com/contact.html#review');
  page.click('tab-experts');
  assert.equal(page.get('sales-enquiry-link').getAttribute('href'),'https://sales.leanovaopexsolutions.com/contact.html#experts');
});

test('ready pages and branded Sales failures do not show a cross-host or self link', async () => {
  const primary=mount({hostname:'leanovaopexsolutions.com'}); await primary.ready(true);
  assert.equal(primary.get('sales-enquiry-route').hidden,true);
  const sales=mount({hostname:'sales.leanovaopexsolutions.com'}); await sales.ready(false);
  assert.equal(sales.get('sales-enquiry-route').hidden,true);
  assert.equal(sales.get('email-enquiry').hidden,false);
});

test('new script works with cached contact markup that lacks the new link', async () => {
  const branded=mount({hostname:'sales.leanovaopexsolutions.com',legacyMarkup:true});
  await branded.ready(true);
  assert.equal(branded.get('submit-btn').disabled,false);
  assert.equal(branded.get('email-enquiry').hidden,true);
  const apex=mount({hostname:'leanovaopexsolutions.com',legacyMarkup:true});
  await apex.ready(false);
  assert.equal(apex.get('email-enquiry').hidden,false);
  assert.equal(apex.posts().length,0);
});

test('an HTTP 404 readiness response exposes the safe apex handoff', async () => {
  const apex=mount({hostname:'leanovaopexsolutions.com'});
  apex.status.resolve({ok:false,status:404});
  await flush();
  assert.equal(apex.get('sales-enquiry-route').hidden,false);
  assert.equal(apex.get('email-enquiry').hidden,false);
  assert.equal(apex.posts().length,0);
});
