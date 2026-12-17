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
    getApp: () => ({}),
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

async function noticePage(repo, requestSubscribeMessage, storage = new Map()) {
  const file = require.resolve('../miniprogram/pages/index/index.js');
  const localRequire = createRequire(file);
  let app, page;
  const sandbox = {
    App: value => { app = value; }, getApp: () => app, Page: value => { page = value; },
    require: name => {
      if (name.endsWith('/config')) return { mode:'cloud' };
      if (name === '../../lib/repository') return {getRepository: () => repo};
      return localRequire(name);
    },
    wx: {
      getWindowInfo: () => ({ windowHeight: 812 }),
      getStorageSync: key => storage.get(key), setStorageSync: (key,v) => storage.set(key,v),
      removeStorageSync: key => storage.delete(key),
      showToast() {}, setNavigationBarTitle() {}, requestSubscribeMessage
    },
    setInterval() {}, clearInterval() {}
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('../miniprogram/app.js'),'utf8'), {...sandbox});
  vm.runInNewContext(fs.readFileSync(file,'utf8'), sandbox);
  page.setData = patch => Object.assign(page.data, patch);
  app.onShow({query:{}});
  page.onLoad();
  await page.onShow();
  return {app, page};
}

test('guest consent follows checkout, can be disabled and cannot block the order', async () => {
  const storage = new Map(), subscribed = [], prompts = [];
  const model = { ...core.initialState(), role:'guest', acceptNotice:{templateId:'sample'} };
  const repo = {
    load: async () => core.clone(model),
    createOrder: async (draft, reminderId) => {
      subscribed.push(reminderId);
      const order = core.buildOrder(model.catalog,draft,model.orders);
      order.id = String(subscribed.length).repeat(64);
      model.orders.push(order);
      return order;
    }
  };
  let answer = 'accept';
  const wxPrompt = args => {
    prompts.push(...args.tmplIds);
    if (answer === 'error') return args.fail({errCode:20004});
    args.success({sample:answer});
  };
  const {page,app} = await noticePage(repo,wxPrompt,storage);
  const submit = async p => {
    p.controller.openProduct('hug');
    p.controller.addProduct();
    p.controller.checkout();
    await p.controller.submit();
    assert.equal(p.data.sheet.type,'success');
    p.controller.close();
  };
  await submit(page);
  model.orders[0].status = 'accepted';
  app.onShow({query:{orderNotice:model.orders[0].id}});
  await page.onShow();
  assert.equal(page.data.selectedOrder.canComplete,true);
  page.controller.close();
  answer = 'error';
  await submit(page);
  answer = 'reject';
  await submit(page);
  assert.equal(page.data.actionReminder,false);
  page.onUnload();
  const next = (await noticePage(repo,wxPrompt,storage)).page;
  answer = 'accept';
  await submit(next);
  next.changeReminder({detail:{value:true}});
  await submit(next);
  assert.deepEqual(subscribed,['sample','','','','sample']);
  assert.equal(prompts.length,4);
  next.onUnload();
});

test('owner accepts a single template from a tap and the notice opens only an existing receipt once', async () => {
  const order = core.buildOrder(core.catalog, { items: [{productId:'hug',option:'抱紧一点',quantity:1}], when:'今晚陪我' }, []);
  order.id = 'a'.repeat(64);
  const model = { ...core.initialState(), role:'owner', orders:[order], orderNotice:{ templateId:'sample', active:false } };
  const registered = [], prompts = [];
  let answer = 'reject';
  const repo = {
    load: async () => core.clone(model),
    subscribeOrder: async id => { registered.push(id); return {templateId:id, active:true}; },
    updateOrder: async (id,status,message,reminderId) => {
      registered.push(reminderId);
      return core.transition(order,status,'owner',message);
    }
  };
  const {app,page} = await noticePage(repo, args => { prompts.push(...args.tmplIds); args.success({ sample:answer }); });
  assert.deepEqual(prompts, []);
  await page.controller.subscribeOrder();
  assert.deepEqual(registered, []);
  answer = 'accept';
  await page.controller.subscribeOrder();
  await page.controller.subscribeOrder();
  assert.deepEqual(prompts, ['sample','sample']);
  assert.deepEqual(registered, ['sample']);
  page.controller.filter('cancelled');
  app.onShow({query:{orderNotice:order.id}});
  await page.onShow();
  assert.equal(page.data.screen, 'orders');
  assert.equal(page.data.orderFilter, 'all');
  assert.equal(page.data.selectedOrder.id, order.id);
  await page.controller.accept(order.id);
  assert.deepEqual(registered, ['sample','sample']);
  assert.equal(page.data.model.orderNotice.active, true);
  assert.equal(page.data.visibleOrders[0].status, 'accepted');
  await page.onShow();
  assert.equal(page.data.sheet, null);
  app.onShow({query:{orderNotice:'b'.repeat(64)}});
  await page.onShow();
  assert.equal(page.data.sheet, null);
  page.onUnload();
});
