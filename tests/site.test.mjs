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
