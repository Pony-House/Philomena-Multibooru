import assert from 'node:assert/strict';
import test from 'node:test';

test('upgrade plain preferences before reads and resume after a partial quota failure', async () => {
  const values = new Map(
    Object.entries({
      app_themeMode: 'dark',
      app_language: 'en',
      app_primary: '#012345',
      alert_info_text: '#abc',
      app_notifCustomQuery: 'true',
      app_notifSound: 'false',
      app_recTagLimit: '5',
      app_visibleBoorus: '[]',
      app_tabSession: '{"groups":[["/"]],"active":0}',
      app_booruFilters: '{"https://example.org":7}',
      'app_homeHighlights:https://example.org': '{"expires":123,"featured":null}',
      app_unrelated: 'leave alone',
    }),
  );
  let full = true;
  const area = {
    ...Object.fromEntries(values),
    getItem: (key) => values.get(key) ?? null,
    setItem(key, value) {
      if (full && key === 'app_notifCustomQuery')
        throw new DOMException('Full', 'QuotaExceededError');
      values.set(key, String(value));
    },
    removeItem: (key) => values.delete(key),
  };
  globalThis.window = { localStorage: area, addEventListener() {} };
  Object.defineProperty(globalThis, 'localStorage', { value: area, configurable: true });
  const version = 'LSDB::philomena-multibooru';
  const { storage: first } = await import('../src/storage.js?first');
  assert.equal(values.has(version), false);
  assert.equal(values.get('app_notifCustomQuery'), 'true');
  assert.equal(first.getString('app_notifCustomQuery'), 'true');
  assert.equal(first.getString('app_themeMode'), 'dark');
  assert.equal(first.getBool('app_notifSound'), false);
  assert.equal(first.getNumber('app_recTagLimit'), 5);
  assert.deepEqual(first.boards(), []);
  assert.deepEqual(first.record('app_tabSession'), { groups: [['/']], active: 0 });
  assert.equal(JSON.parse(values.get('app_tabSession')).active.__number__, true);
  assert.deepEqual(first.record('app_booruFilters'), { 'https://example.org': 7 });
  assert.deepEqual(first.record('app_homeHighlights:https://example.org'), {
    expires: 123,
    featured: null,
  });
  full = false;
  const { storage } = await import('../src/storage.js?retry');
  assert.equal(values.get(version), '1');
  assert.equal(storage.getString('app_language'), 'en');
  assert.equal(storage.getString('alert_info_text'), '#abc');
  assert.equal(storage.getString('app_themeMode'), 'dark');
  assert.equal(JSON.parse(values.get('app_notifCustomQuery')).value, 'true');
  assert.equal(values.get('app_unrelated'), 'leave alone');
  storage.setString('app_primary', 'bogus');
  assert.equal(storage.getString('app_primary'), '#012345');
  storage.setNumber('app_recTagLimit', 11);
  assert.equal(storage.getNumber('app_recTagLimit'), 5);
  values.set('app_recTagLimit', '3oops');
  values.set('app_notifSound', '1');
  values.set('app_visibleBoorus', '[42]');
  assert.equal(storage.getNumber('app_recTagLimit'), null);
  assert.equal(storage.getBool('app_notifSound'), null);
  assert.equal(storage.boards(), null);
  values.set('app_visibleBoorus', '{');
  assert.equal(storage.boards(), null);
  storage.save('app_visibleBoorus', ['https://example.org']);
  storage.setString('app_notifCustomQuery', '');
  const { storage: again } = await import('../src/storage.js?reload');
  assert.deepEqual(again.boards(), ['https://example.org']);
  assert.equal(again.getString('app_notifCustomQuery'), '');
});
