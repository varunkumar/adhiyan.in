import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';

const ORIGIN = 'https://2015.adhiyan.in';
const CACHE = 'adhiyan-2015-v1';
const abs = (u) => new URL(typeof u === 'string' ? u : u.url, ORIGIN);

// Run public/sw.js with an in-memory Cache Storage and a replaceable network.
function load(network = async () => new Response('new')) {
  const stores = new Map();
  const on = {};
  const state = { network, skipped: false, claimed: false };
  const open = async (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const map = stores.get(name);
    return {
      async match(req, { ignoreSearch } = {}) {
        const want = abs(req);
        for (const [key, res] of map) {
          const have = new URL(key);
          if (ignoreSearch ? have.pathname === want.pathname : have.href === want.href) return res.clone();
        }
      },
      async put(req, res) {
        if (res.status === 206) throw new TypeError('206 cannot be cached');
        map.set(abs(req).href, res);
      },
      async addAll(list) { for (const u of list) map.set(abs(u).href, await state.network(u)); },
    };
  };
  const context = vm.createContext({
    URL, Request, Response, Headers,
    fetch: (r) => state.network(r),
    caches: { open, keys: async () => [...stores.keys()], delete: async (k) => stores.delete(k) },
    self: {
      location: { origin: ORIGIN },
      addEventListener: (t, f) => (on[t] = f),
      skipWaiting: async () => (state.skipped = true),
      clients: { claim: async () => (state.claimed = true) },
    },
  });
  vm.runInContext(readFileSync('public/sw.js', 'utf8'), context);

  const background = [];
  return {
    stores, state,
    shell: () => [...vm.runInContext('SHELL', context)],
    async seed(path, body) { await (await open(CACHE)).put(path, new Response(body)); },
    async cached(path) { const r = await (await open(CACHE)).match(path); return r && r.text(); },
    async dispatch(type) { let p; on[type]({ waitUntil: (x) => (p = x) }); await p; },
    get(path, { mode = 'no-cors', headers = {}, method = 'GET' } = {}) {
      let response;
      on.fetch({
        request: { url: abs(path).href, mode, method, headers: new Headers(headers) },
        respondWith: (x) => (response = Promise.resolve(x)),
        waitUntil: (x) => background.push(x),
      });
      return response;
    },
    settle: () => Promise.all(background),
  };
}
const offline = async () => { throw new TypeError('offline'); };
const page = { mode: 'navigate' };

test('shell files exist', () => {
  const shell = load().shell();
  for (const u of shell) {
    const path = u.split('?')[0];
    assert.ok(existsSync('public' + (path === '/' ? '/index.html' : path)), u);
  }
  const html = readFileSync('public/index.html', 'utf8');
  for (const [, ref] of html.matchAll(/(?:src="|rel="stylesheet" href=")(\/[^"]+)"/g))
    assert.ok(shell.includes(ref), `not in SHELL: ${ref}`);
});
test('install stores the shell', async () => {
  const sw = load();
  await sw.dispatch('install');
  assert.equal(sw.stores.get(CACHE).size, sw.shell().length);
  assert.ok(sw.state.skipped);
});
test('activate removes old caches', async () => {
  const sw = load();
  sw.stores.set('adhiyan-cache-20160711', new Map());
  sw.stores.set(CACHE, new Map());
  await sw.dispatch('activate');
  assert.deepEqual([...sw.stores.keys()], [CACHE]);
  assert.ok(sw.state.claimed);
});
test('page is network first', async () => {
  const sw = load();
  await sw.seed('/', 'old');
  assert.equal(await (await sw.get('/', page)).text(), 'new');
  await sw.settle();
  assert.equal(await sw.cached('/'), 'new');
});
test('page falls back offline', async () => {
  const sw = load(offline);
  await sw.seed('/', 'home');
  assert.equal(await (await sw.get('/?utm=1', page)).text(), 'home');
});
test('/one offline', async () => {
  const sw = load(offline);
  await sw.seed('/', 'home');
  await sw.seed('/one/', 'one');
  assert.equal(await (await sw.get('/one', page)).text(), 'one');
});
test('unknown page offline', async () => {
  const sw = load(offline);
  await sw.seed('/', 'home');
  assert.equal(await (await sw.get('/x', page)).text(), 'home');
});
test('asset is stale while revalidate', async () => {
  const sw = load();
  await sw.seed('/a.js', 'old');
  assert.equal(await (await sw.get('/a.js')).text(), 'old');
  await sw.settle();
  assert.equal(await sw.cached('/a.js'), 'new');
});
test('asset is served from the cache offline', async () => {
  const sw = load(offline);
  await sw.seed('/a.js', 'old');
  assert.equal(await (await sw.get('/a.js')).text(), 'old');
  await sw.settle();
});
for (const [name, range, body, header] of [
  ['range from cache', 'bytes=2-5', '2345', 'bytes 2-5/10'],
  ['open range', 'bytes=7-', '789', 'bytes 7-9/10'],
  ['suffix range', 'bytes=-3', '789', 'bytes 7-9/10'],
]) {
  test(name, async () => {
    const sw = load(offline);
    await sw.seed('/m.mp3', '0123456789');
    const r = await sw.get('/m.mp3', { headers: { range } });
    assert.equal(r.status, 206);
    assert.equal(r.headers.get('content-range'), header);
    assert.equal(r.headers.get('content-length'), String(body.length));
    assert.equal(await r.text(), body);
  });
}
test('range past the end', async () => {
  const sw = load(offline);
  await sw.seed('/m.mp3', '0123456789');
  assert.equal((await sw.get('/m.mp3', { headers: { range: 'bytes=20-' } })).status, 416);
});
test('range not cached', async () => {
  // A server can ignore Range and give 200. The worker must still answer 206.
  const asked = [];
  const sw = load(async (r) => { asked.push(typeof r); return new Response('0123456789'); });
  const r = await sw.get('/m.mp3', { headers: { range: 'bytes=0-1' } });
  assert.equal(r.status, 206);
  assert.equal(await r.text(), '01');
  await sw.settle();
  assert.equal(await sw.cached('/m.mp3'), '0123456789');
  assert.deepEqual(asked, ['string']);
});
test('parallel range requests share one download', async () => {
  let downloads = 0;
  const sw = load(async () => { downloads++; return new Response('0123456789'); });
  const bodies = await Promise.all(['bytes=0-1', 'bytes=2-'].map(async (range) =>
    (await sw.get('/m.mp3', { headers: { range } })).text()));
  assert.deepEqual(bodies, ['01', '23456789']);
  assert.equal(downloads, 1);
});
test('failed download is not kept', async () => {
  let online = false;
  const sw = load(async () => { if (!online) throw new TypeError('offline'); return new Response('0123'); });
  await assert.rejects(sw.get('/m.mp3', { headers: { range: 'bytes=0-1' } }));
  online = true;
  assert.equal(await (await sw.get('/m.mp3', { headers: { range: 'bytes=0-1' } })).text(), '01');
});
test('range for a missing file', async () => {
  const sw = load(async () => new Response('no', { status: 404 }));
  assert.equal((await sw.get('/m.mp3', { headers: { range: 'bytes=0-1' } })).status, 404);
  await sw.settle();
  assert.equal(await sw.cached('/m.mp3'), undefined);
});
test('ignored requests', () => {
  const sw = load();
  assert.equal(sw.get('/a', { method: 'POST' }), undefined);
  assert.equal(sw.get('https://www.googletagmanager.com/x'), undefined);
});
test('bad responses not cached', async () => {
  const redirected = () => Object.defineProperty(new Response('r'), 'redirected', { value: true });
  for (const make of [() => new Response('no', { status: 404 }), redirected]) {
    for (const options of [page, {}]) {
      const sw = load(async () => make());
      await sw.get('/x', options);
      await sw.settle();
      assert.equal(await sw.cached('/x'), undefined);
    }
  }
});
