const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const core = require('../miniprogram/lib/core');

test('WeChat loads once on launch, refreshes on return and patches only the input field', async () => {
  const file = require.resolve('../miniprogram/pages/index/index.js');
  const localRequire = createRequire(file);
  let page, loads = 0;
  const repo = { load: async () => { loads++; return core.initialState(); } };
  const storage = new Map();
  const changes = [];
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), {
    Page: definition => { page = definition; },
    require: name => {
      if (name === '../../config') return { mode: 'cloud' };
      if (name === '../../lib/repository') return { getRepository: () => repo };
      return localRequire(name);
    },
    wx: {
      getWindowInfo: () => ({ windowHeight: 812 }),
      setNavigationBarTitle() {}, showToast() {},
      getStorageSync: key => storage.get(key),
      setStorageSync: (key, value) => storage.set(key, value)
    },
    setInterval() {}, clearInterval() {}
  });
  page.setData = patch => { changes.push(Object.keys(patch)); Object.assign(page.data, patch); };
  page.onLoad();
  await page.onShow();
  assert.equal(loads, 1);
  page.onHide();
  await page.onShow();
  assert.equal(loads, 2);
  page.controller.openProduct('wish');
  const input = (field, value) => page.input({ currentTarget: { dataset: { field } }, detail: { value } });
  input('customText', '一起看海');
  assert.deepEqual(changes.at(-1), ['sheet.customText']);
  page.controller.addProduct();
  page.controller.checkout();
  const before = changes.length;
  input('note', '周末见');
  assert.deepEqual(changes.slice(before), [['draft.note']]);
  const draft = storage.get('petit-love-demo-draft-v1');
  assert.equal(draft.items[0].customText, '一起看海');
  assert.equal(draft.note, '周末见');
  page.onUnload();
});
