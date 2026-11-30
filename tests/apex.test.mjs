import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import apex from '../apex/index.js';
const get = (u) => apex.fetch(new Request(u));

test('redirects with path and query', () => {
  for (const host of ['adhiyan.in', 'www.adhiyan.in']) {
    const r = get(`https://${host}/one/?a=1`);
    assert.equal(r.status, 302);
    assert.equal(r.headers.get('location'), 'https://2015.adhiyan.in/one/?a=1');
  }
  assert.equal(get('https://adhiyan.in//evil.com').headers.get('location'), 'https://2015.adhiyan.in//evil.com');
  assert.equal(get('http://adhiyan.in:8080/x').headers.get('location'), 'https://2015.adhiyan.in/x');
});
test('robots', async () => {
  const r = get('https://adhiyan.in/robots.txt');
  assert.match(r.headers.get('content-type'), /^text\/plain/);
  assert.equal(await r.text(), 'User-agent: *\nAllow: /\n');
});
test('cleanup worker removes caches, itself, and reloads pages', async () => {
  const r = get('https://adhiyan.in/sw.js');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /javascript/);
  assert.equal(r.headers.get('cache-control'), 'no-cache');
  const on = {}, deleted = [], went = [];
  let unregistered = false, skipped = false;
  vm.runInNewContext(await r.text(), {
    self: {
      addEventListener: (t, f) => (on[t] = f),
      skipWaiting: () => (skipped = true),
      registration: { unregister: async () => (unregistered = true) },
      clients: { matchAll: async () => [{ url: 'https://adhiyan.in/', navigate: async (u) => went.push(u) }] },
    },
    caches: { keys: async () => ['adhiyan-cache-20160711'], delete: async (k) => deleted.push(k) },
  });
  assert.equal(on.fetch, undefined);
  on.install({ waitUntil() {} });
  let done; on.activate({ waitUntil: (p) => (done = p) }); await done;
  assert.ok(skipped && unregistered);
  assert.deepEqual(deleted, ['adhiyan-cache-20160711']);
  assert.deepEqual(went, ['https://adhiyan.in/']);
});
test('apex config', () => {
  const c = JSON.parse(readFileSync('apex/wrangler.jsonc', 'utf8'));
  assert.equal(c.name, 'adhiyan-apex');
  assert.deepEqual(c.routes.map((x) => x.pattern), ['adhiyan.in', 'www.adhiyan.in']);
  assert.ok(c.routes.every((x) => x.custom_domain));
});
