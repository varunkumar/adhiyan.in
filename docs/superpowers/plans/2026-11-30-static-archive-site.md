# Static Archive Site Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Serve the first adhiyan.in site as a static PWA on Cloudflare Workers at `2015.adhiyan.in`.

**Architecture:** `public/` is an assets-only Worker with no build step. `apex/` is a small second Worker that redirects `adhiyan.in` and `www` and removes the old service worker. Tests use `node --test` with no dependencies.

**Tech Stack:** Cloudflare Workers Static Assets, Wrangler 4, jQuery 3.7.1, Bootstrap 3.4.1 (JavaScript), A-Frame 1.8.0, Node 24 test runner.

**Spec:** `docs/superpowers/specs/2026-11-30-static-archive-site-design.md`

## Global Constraints

- Keep the visual design. Do not change `bootstrap.min.css` (except a remote font `@import`), `font-awesome.min.css` or the layout rules in `app.css`.
- Worker names: `adhiyan-2015`, `adhiyan-apex`. Hosts: `2015.adhiyan.in`, `adhiyan.in`, `www.adhiyan.in`.
- Analytics: GA4 tag with ID `G-M0Q3R0M9Y4`, on both pages.
- `package.json` has one dependency: `wrangler` (devDependency, `^4`).
- No runtime request to another host, except Google Analytics and the Google Form.
- Text that you write uses Simplified Technical English and no em dashes.
- Do not push, deploy or change DNS without the owner's confirmation.
- End each commit message with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Audio `Range` requests: the music plays online and offline, also in Safari (Task 4 test).
2. A visitor with the old apex service worker: they reach `2015.adhiyan.in` and no old cache remains (Task 5 test).
3. A new deployment: an online visitor gets the new page on the first load, and old caches go (Task 4 test).
4. Offline, a URL with a query string or `/one` without a slash: the cached page appears (Task 4 test).
5. An invalid contact form: it shows messages and sends nothing to Google (Task 2 browser check).

## Files

| Path | Responsibility |
|---|---|
| `public/index.html`, `public/one/index.html` | The two pages |
| `public/assets/js/vendor/` | Third-party scripts |
| `public/assets/css/fonts.css`, `public/assets/fonts/` | Local fonts |
| `public/assets/js/sw-register.js` | Service worker registration |
| `public/sw.js`, `public/manifest.webmanifest` | PWA |
| `public/robots.txt`, `public/sitemap.xml`, `public/_headers` | Search files and headers |
| `wrangler.jsonc` | `adhiyan-2015` |
| `apex/index.js`, `apex/wrangler.jsonc` | `adhiyan-apex` |
| `tests/*.test.mjs` | Tests |

---

### Task 1: Baseline, backend removal, Worker config

**Files:**
- Create: `wrangler.jsonc`, `tests/site.test.mjs`
- Modify: `package.json`, `.gitignore`, `README.md`
- Delete: `app.js`, `router.js`, `views/`, `gruntfile.js`, `.jscsrc`, `package-lock.json` (then regenerate)

**Interfaces:**
- Produces: `npm test`, `npm run dev` (port 8787), `npm run deploy`, `npm run deploy:apex`. Baseline images in `.tmp/baseline/`.

- [ ] **Step 1: Take baseline screenshots before any change**

Run `python3 -m http.server 8700 -d public`. Capture `/` (full page) and `/one/` (after 5 s) at 1440x900 and 390x844. Save to `.tmp/baseline/{home,one}-{desktop,mobile}.png`. Record console errors in `.tmp/baseline/console.txt`.

- [ ] **Step 2: Write the failing test**

```js
// tests/site.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
const json = (p) => JSON.parse(readFileSync(p, 'utf8'));

test('backend is removed', () => {
  for (const p of ['app.js', 'router.js', 'views', 'gruntfile.js', '.jscsrc'])
    assert.equal(existsSync(p), false, p);
});
test('wrangler is the only dependency', () => {
  const pkg = json('package.json');
  assert.equal(pkg.dependencies, undefined);
  assert.deepEqual(Object.keys(pkg.devDependencies), ['wrangler']);
});
test('site worker config', () => {
  const c = json('wrangler.jsonc'); // keep the file free of comments
  assert.equal(c.name, 'adhiyan-2015');
  assert.equal(c.assets.directory, './public');
  assert.equal(c.main, undefined);
  assert.deepEqual(c.routes, [{ pattern: '2015.adhiyan.in', custom_domain: true }]);
});
```

- [ ] **Step 3:** Run `node --test tests/*.test.mjs`. Expected: 3 failures.
- [ ] **Step 4: Implement.** Delete the files. Set `compatibility_date` to `2026-11-30` and `workers_dev` to `false`. Scripts: `test` = `node --test tests/*.test.mjs`, `dev` = `wrangler dev`, `deploy` = `wrangler deploy`, `deploy:apex` = `wrangler deploy -c apex/wrangler.jsonc`. `.gitignore`: `log`, `node_modules`, `.tmp`, `.wrangler`. README: purpose, hosts, the four commands, and "change `CACHE` in `public/sw.js` when you change a file".
- [ ] **Step 5:** Run `npm install && npm test`. Expected: 3 passes.
- [ ] **Step 6:** Commit: `Remove the Node backend and add the Workers config`.

---

### Task 2: Home page upgrades

**Files:**
- Modify: `public/index.html`, `public/assets/css/app.css`, `public/assets/css/bootstrap.min.css`, `public/assets/js/{app,contactme}.js`
- Create: `public/assets/js/vendor/{jquery.min.js,bootstrap.min.js,jquery.easing.min.js}`, `public/assets/css/fonts.css`, font files in `public/assets/fonts/`
- Delete: `public/index-src.html`, `public/assets/css/app.min.css`, `public/assets/js/{app.min.js,app.min.map,jquery.js,bootstrap.min.js,jquery.easing.min.js,serviceworker-cache-polyfill.js}`
- Test: `tests/site.test.mjs`

**Interfaces:**
- Produces: `/assets/css/fonts.css`. `app.js` has no service worker or push code.

- [ ] **Step 1: Add the failing tests**

```js
const page = (p) => readFileSync(p, 'utf8');
const localRefs = (html) => [...html.matchAll(/(?:src|href)="(\/[^"#?]*\.[a-z0-9]+)"/g)].map((m) => m[1]);

test('home page files exist', () => {
  for (const ref of localRefs(page('public/index.html')))
    assert.ok(existsSync('public' + ref), ref);
});
test('home page has no old or remote code', () => {
  const html = page('public/index.html');
  assert.doesNotMatch(html, /app\.min|google-analytics\.com\/analytics|UA-3626417|fonts\.googleapis|http:\/\//);
  assert.match(html, /googletagmanager\.com\/gtag\/js\?id=G-M0Q3R0M9Y4/);
  assert.match(html, /<link rel="canonical" href="https:\/\/2015\.adhiyan\.in\/">/);
  assert.match(html, /href="\/one\/"/);
});
test('no push code and no remote CSS', () => {
  assert.doesNotMatch(page('public/assets/js/app.js'), /subscribe|pushManager|serviceWorker/);
  for (const f of ['app', 'bootstrap.min', 'fonts'])
    assert.doesNotMatch(page(`public/assets/css/${f}.css`), /fonts\.googleapis/);
});
test('library versions', () => {
  assert.match(page('public/assets/js/vendor/jquery.min.js'), /jQuery v3\.7\.1/);
  assert.match(page('public/assets/js/vendor/bootstrap.min.js'), /Bootstrap v3\.4\.1/);
});
```

- [ ] **Step 2:** Run `npm test`. Expected: the new tests fail.
- [ ] **Step 3: Implement.**
  - Get libraries with `npm pack` in the scratchpad: `jquery@3.7.1`, `bootstrap@3.4.1`, `jquery.easing@1.4.1`.
  - Get fonts from `@fontsource/montserrat` (400, 700) and `@fontsource/lato` (400, 700, 400 italic, 700 italic), subsets `latin` and `latin-ext`. Family names stay `Montserrat` and `Lato`.
  - Load CSS in this order: `fonts.css`, `bootstrap.min.css`, `app.css`, `font-awesome.min.css`.
  - Load scripts in the order of the old `index-src.html`.
  - Change the `/one` link to `/one/`. Change the Twitter link to `https`.
  - Use the standard GA4 `gtag.js` snippet.
- [ ] **Step 4:** Run `npm test`. Expected: all pass.
- [ ] **Step 5: Check in the browser** with `npm run dev`. Compare with the baseline at both sizes. Check: no console errors, smooth scroll, navbar shrink, mobile scroll-to-top, floating labels. Submit the empty form: messages show and no request goes to `docs.google.com`. Do not submit a valid form (it writes to the owner's real Google Form).
- [ ] **Step 6:** Commit: `Upgrade home page scripts, fonts and analytics`.

---

### Task 3: `/one/` upgrade to A-Frame 1.8.0

**Files:**
- Modify: `public/one/index.html`, `tests/site.test.mjs`
- Create: `public/assets/js/vendor/{aframe.min.js,aframe-layout-component.min.js,aframe-look-at-component.min.js}`
- Delete: `public/assets/js/{aframe.min.js,aframe-layout-component.min.js}`

- [ ] **Step 1: Add the failing test**

```js
test('one page uses current A-Frame', () => {
  const html = page('public/one/index.html');
  for (const ref of localRefs(html)) assert.ok(existsSync('public' + ref), ref);
  assert.doesNotMatch(html, /<a-animation|serviceworker-cache-polyfill/);
  assert.equal((html.match(/animation="property: rotation/g) || []).length, 4);
  assert.equal((html.match(/<a-image /g) || []).length, 36);
  assert.match(html, /G-M0Q3R0M9Y4/);
  assert.match(html, /<link rel="canonical" href="https:\/\/2015\.adhiyan\.in\/one\/">/);
});
```

- [ ] **Step 2:** Run `npm test`. Expected: this test fails.
- [ ] **Step 3: Implement.**
  - Get with `npm pack`: `aframe@1.8.0`, `aframe-layout-component@5.3.0`, `aframe-look-at-component@1.0.0` (use the `dist` minified files).
  - Replace each `a-animation` with `animation="property: rotation; to: 0 360 0; dur: 30000; easing: linear; loop: false; startEvents: mouseenter"`.
  - Keep the audio element. On the first `pointerdown` or `keydown`, call `play()` if the audio is paused.
- [ ] **Step 4:** Run `npm test`. Expected: all pass.
- [ ] **Step 5: Check in the browser.** Compare with the baseline: camera height, circle and cube layout, images that face the camera, sky, colour. Check rotation on hover, drag to look, music after one tap, no console errors. Adjust camera or renderer attributes to match. **If you cannot match the look and behaviour, stop and ask the owner.**
- [ ] **Step 6:** Commit: `Upgrade the 3D scene to A-Frame 1.8.0`.

---

### Task 4: PWA and search files

**Files:**
- Create: `public/manifest.webmanifest`, `public/assets/js/sw-register.js`, `public/robots.txt`, `public/sitemap.xml`, `public/_headers`, `tests/sw.test.mjs`, icons and screenshots in `public/assets/favicons/` and `public/assets/screenshots/`
- Modify: `public/sw.js` (rewrite), both pages, `tests/site.test.mjs`
- Delete: `public/assets/favicons/manifest.json`

**Interfaces:**
- Produces: `sw.js` declares `const CACHE = 'adhiyan-2015-v1'` and `const SHELL = [...]` (`/`, `/manifest.webmanifest`, each local file that the home page loads, its CSS images and fonts). It registers `install`, `activate` and `fetch` listeners with `self.addEventListener`.

- [ ] **Step 1: Write the failing tests.** `tests/sw.test.mjs` runs `public/sw.js` in `node:vm` with an in-memory `caches` (`open`, `match` with `ignoreSearch`, `keys`, `delete`, `addAll`, `put`), a replaceable `fetch`, real `Request`/`Response`, `self.location.origin = 'https://2015.adhiyan.in'`, `skipWaiting` and `clients.claim`. Helpers: `dispatch(type)` awaits `waitUntil`; `get(url, { mode, headers, method })` returns the `respondWith` promise or `undefined`. Pass a plain request object, because `new Request` rejects `mode: 'navigate'`.

| Test name | Setup | Assertion |
|---|---|---|
| `shell files exist` | read `SHELL` | each path maps to a file in `public/` |
| `activate removes old caches` | caches `adhiyan-cache-20160711`, `adhiyan-2015-v1` | only `adhiyan-2015-v1` remains |
| `page is network first` | cache has `old`, network returns `new` | body `new`, cache now `new` |
| `page falls back offline` | cached `/`, fetch throws, URL `/?utm=1` | cached body |
| `/one offline` | cached `/one/`, fetch throws, URL `/one` | cached `/one/` body |
| `unknown page offline` | fetch throws, URL `/x` | cached `/` body |
| `asset is stale while revalidate` | cache `old`, network `new` | body `old`, then cache `new` |
| `range from cache` | cache `0123456789`, `Range: bytes=2-5` | status 206, body `2345`, `Content-Range: bytes 2-5/10` |
| `open range` | `Range: bytes=7-` | body `789` |
| `range not cached` | empty cache | network response returned, nothing cached from a 206 |
| `ignored requests` | POST; `https://www.googletagmanager.com/x` | `undefined` |
| `bad responses not cached` | network 404, or `redirected: true` | cache stays empty |

Add to `tests/site.test.mjs`:

```js
test('manifest', () => {
  const m = json('public/manifest.webmanifest');
  assert.deepEqual([m.id, m.start_url, m.scope, m.display, m.lang], ['/', '/', '/', 'standalone', 'en']);
  assert.ok(m.description);
  assert.equal(m.gcm_sender_id, undefined);
  for (const s of ['192x192', '512x512']) assert.ok(m.icons.some((i) => i.sizes === s), s);
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
  assert.deepEqual(new Set(m.screenshots.map((s) => s.form_factor)), new Set(['wide', 'narrow']));
  for (const i of [...m.icons, ...m.screenshots]) {
    const b = readFileSync('public' + i.src); // PNG header holds width and height
    assert.equal(`${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`, i.sizes, i.src);
    assert.ok(!('density' in i));
  }
});
test('pages use the manifest and register the worker', () => {
  for (const p of ['public/index.html', 'public/one/index.html']) {
    assert.match(page(p), /rel="manifest" href="\/manifest\.webmanifest"/);
    assert.match(page(p), /src="\/assets\/js\/sw-register\.js"/);
  }
});
test('search files and headers', () => {
  assert.equal(page('public/robots.txt'), 'User-agent: *\nAllow: /\n\nSitemap: https://2015.adhiyan.in/sitemap.xml\n');
  const locs = [...page('public/sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(locs, ['https://2015.adhiyan.in/', 'https://2015.adhiyan.in/one/']);
  assert.match(page('public/_headers'), /\/sw\.js\n\s+Cache-Control: no-cache/);
  assert.match(page('public/_headers'), /\/manifest\.webmanifest\n\s+Content-Type: application\/manifest\+json/);
});
```

- [ ] **Step 2:** Run `npm test`. Expected: the new tests fail.
- [ ] **Step 3: Implement.** In `sw.js`, call `skipWaiting` on install and `clients.claim` on activate. Handle same-origin GET only. For a `Range` request, slice the cached full response; with no cached copy, return the network response and cache the full file with a second request under `event.waitUntil`. Cache only status 200, not redirected. Keep background writes inside `event.waitUntil`. Look at the current 192 px icon, then make the 512 px icons from the best matching source with `sips`. Give the maskable icon a safe zone (content inside the central 80%) on `#2c3e50`. Take screenshots at 1280x720 (`wide`) and 390x844 (`narrow`).
- [ ] **Step 4:** Run `npm test`. Expected: all pass.
- [ ] **Step 5: Check in the browser** with `npm run dev`: the manifest has no errors, the install option appears, both pages work offline after one visit from the home page, the music plays offline. `/index.html` redirects to `/`.
- [ ] **Step 6:** Commit: `Rebuild the PWA and add search files`.

A `/one/` file that loads before the worker controls the page goes into the cache on the next visit. This is acceptable.

---

### Task 5: Apex Worker

**Files:**
- Create: `apex/index.js`, `apex/wrangler.jsonc`, `tests/apex.test.mjs`

**Interfaces:**
- Produces: `export default { fetch(request: Request): Response }`.

- [ ] **Step 1: Write the failing tests**

```js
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
```

- [ ] **Step 2:** Run `npm test`. Expected: `apex.test.mjs` fails.
- [ ] **Step 3: Implement.** Build the target by setting `hostname` on the request URL, so a path cannot change the host. Add `"type": "module"` to `package.json`. Set `workers_dev` to `false`.
- [ ] **Step 4:** Run `npm test`. Expected: all pass. Run `npx wrangler deploy --dry-run` for both configs. Expected: no errors.
- [ ] **Step 5:** Commit: `Add the apex redirect Worker`.

---

### Task 6: Deploy and verify (owner confirmation necessary)

- [ ] **Step 1:** Show the owner the branch result. Ask for confirmation to push, deploy and change DNS.
- [ ] **Step 2:** Run `npx wrangler whoami`. If there is no login, ask the owner to run `! npx wrangler login`.
- [ ] **Step 3:** Run `npm run deploy`. Verify `2015.adhiyan.in` before any apex change.
- [ ] **Step 4:** Ask the owner to record, then remove, the `A`, `AAAA` and `CNAME` records for `adhiyan.in` and `www`. Do not change `MX` or `TXT` records. Run `npm run deploy:apex`.
- [ ] **Step 5: Verify live**

| Check | Expected |
|---|---|
| `curl -sI https://2015.adhiyan.in/` and `/one/` | 200 |
| `curl -sI https://2015.adhiyan.in/robots.txt` | 200, `text/plain` |
| `curl -sI https://2015.adhiyan.in/sitemap.xml` | 200, XML |
| `curl -sI https://2015.adhiyan.in/manifest.webmanifest` | `application/manifest+json` |
| `curl -sI https://2015.adhiyan.in/nope` | 404 |
| `curl -sI 'https://adhiyan.in/one/?a=1'` and `www` | 302 to the same path on `2015` |
| `curl -sI https://adhiyan.in/sw.js` | 200, JavaScript |
| Browser on `2015.adhiyan.in` | Install and offline work. GA4 Realtime shows the visit. |
| `curl -sI -H 'Range: bytes=0-1' https://2015.adhiyan.in/assets/sound/background.mp3` | Record 206 or 200. With 200, Safari can play no music on a first visit that starts at `/one/`. |
| Safari (owner) | Music plays on `/one/`. |
| Contact form (owner) | One real test message arrives in the Google Form. |
