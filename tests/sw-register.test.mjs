import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Run public/assets/js/sw-register.js against a fake service worker container.
function load(controller) {
  const state = { reloads: 0, registered: [], change: () => {} };
  vm.runInNewContext(readFileSync('public/assets/js/sw-register.js', 'utf8'), {
    console,
    location: { reload: () => state.reloads++ },
    navigator: {
      serviceWorker: {
        controller,
        register: async (url) => state.registered.push(url),
        addEventListener: (type, listener) => { if (type === 'controllerchange') state.change = listener; },
      },
    },
  });
  return state;
}

test('registers the worker', () => {
  assert.deepEqual(load(null).registered, ['/sw.js']);
});
test('reloads once when a new worker replaces the old one', () => {
  const page = load({});
  page.change();
  page.change();
  assert.equal(page.reloads, 1);
});
test('does not reload on the first visit', () => {
  const page = load(null);
  page.change();
  assert.equal(page.reloads, 0);
});
