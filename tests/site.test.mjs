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
  for (const f of ['app', 'bootstrap.min', 'font-awesome.min'])
    assert.doesNotMatch(page(`public/assets/css/${f}.css`), /fonts\.googleapis/);
});
test('library versions', () => {
  assert.match(page('public/assets/js/vendor/jquery.min.js'), /jQuery v3\.7\.1/);
  assert.match(page('public/assets/js/vendor/bootstrap.min.js'), /Bootstrap v3\.4\.1/);
});

test('one page uses current A-Frame', () => {
  const html = page('public/one/index.html');
  for (const ref of localRefs(html)) assert.ok(existsSync('public' + ref), ref);
  assert.doesNotMatch(html, /<a-animation|serviceworker-cache-polyfill/);
  assert.equal((html.match(/animation="property: rotation/g) || []).length, 4);
  assert.equal((html.match(/<a-image /g) || []).length, 36);
  assert.match(html, /G-M0Q3R0M9Y4/);
  assert.match(html, /<link rel="canonical" href="https:\/\/2015\.adhiyan\.in\/one\/">/);
});

test('cube images keep the old positions', () => {
  const html = page('public/one/index.html');
  const found = [...html.matchAll(/<a-image position="([^"]+)" look-at="#player" src="#img-(\d+)"/g)].map((m) => `${m[2]}:${m[1]}`);
  assert.deepEqual(found, ['31:2.5 0 0', '32:0 2.5 0', '33:0 0 2.5', '34:-2.5 0 0', '35:0 -2.5 0', '36:0 0 -2.5']);
});
