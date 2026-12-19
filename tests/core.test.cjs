const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../miniprogram/lib/core');
const Presenter = require('../miniprogram/lib/presenter');
function setup() {
  const memory = new Map();
  const storage = { get: key => core.clone(memory.get(key) || null), set: (key,value) => memory.set(key,core.clone(value)) };
  return { storage, repo: core.createLocalRepository(storage) };
}
const draft = (overrides={}) => Object.assign({ requestId: core.uid('request'), items: [{productId:'hug',option:'抱紧一点',quantity:1}], when:'今晚陪我', note:'抱紧一点。' },overrides);

test('order creation uses trusted menu snapshots and is idempotent', async () => {
  const { repo } = setup(), input = draft();
  input.items[0].name = '伪造的名字';
  const one = await repo.createOrder(input), two = await repo.createOrder(input);
  assert.equal(one.name,undefined);
  assert.equal(one.items[0].name,'抱抱充电站');
  assert.equal(one.id,two.id);
  assert.equal((await repo.load()).orders.length,1);
});
test('rejects empty orders, invalid quantities, stale options and excessive totals', async () => {
  const { repo } = setup();
  for (const input of [draft({items:[]}),draft({items:[{productId:'hug',option:'抱紧一点',quantity:0}]}),draft({items:[{productId:'hug',option:'不存在',quantity:1}]}),draft({items:Array.from({length:4},()=>({productId:'hug',option:'抱紧一点',quantity:9}))})]) await assert.rejects(repo.createOrder(input));
  assert.equal((await repo.load()).orders.length,0);
});
test('custom wishes require text and unavailable menu items cannot be ordered', async () => {
  const { repo } = setup();
  await assert.rejects(repo.createOrder(draft({items:[{productId:'wish',option:'我有一个小愿望',quantity:1}]})),/写下来/);
  await repo.setRole('owner');
  const state = await repo.load(); state.catalog[0].available = false; await repo.saveMenu(state.catalog);
  await repo.setRole('guest'); await assert.rejects(repo.createOrder(draft()),/暂时休息/);
});
test('full guest-owner-guest lifecycle preserves reply, feedback and snapshots', async () => {
  const { repo, storage } = setup(), order = await repo.createOrder(draft());
  await assert.rejects(repo.updateOrder(order.id,'accepted','非法接单'));
  await repo.setRole('owner');
  await assert.rejects(repo.createOrder(draft()));
  await repo.updateOrder(order.id,'accepted','今晚八点抱抱。');
  await assert.rejects(repo.updateOrder(order.id,'completed','')); // guest confirms receipt
  const state = await repo.load(); state.catalog[0].name = '新的抱抱名字'; await repo.saveMenu(state.catalog);
  await repo.setRole('guest');
  await repo.updateOrder(order.id,'completed','开心已收到。');
  const reopened = await core.createLocalRepository(storage).load();
  assert.equal(reopened.orders[0].reply,'今晚八点抱抱。');
  assert.equal(reopened.orders[0].feedback,'开心已收到。');
  assert.equal(reopened.orders[0].items[0].name,'抱抱充电站');
  await assert.rejects(repo.updateOrder(order.id,'cancelled'));
});
test('guests cannot edit shop or menu; either member can cancel an active order', async () => {
  const { repo } = setup();
  await assert.rejects(repo.saveSettings({shopName:'改名'}));
  await assert.rejects(repo.saveMenu(core.catalog));
  const one = await repo.createOrder(draft()); await repo.updateOrder(one.id,'cancelled');
  await assert.rejects(repo.updateOrder(one.id,'accepted'));
  assert.equal((await repo.load()).orders[0].status,'cancelled');
});
test('menu validation protects required names, options and unique IDs', () => {
  assert.throws(()=>core.validateMenu([{...core.catalog[0],name:''}]));
  assert.throws(()=>core.validateMenu([{...core.catalog[0],options:[]}]));
  assert.throws(()=>core.validateMenu([core.catalog[0],core.catalog[0]]));
  assert.throws(()=>core.normalizeSettings({togetherDate:'2099-01-01'},core.settings));
});
test('presenter persists drafts, merges equal choices and clears after confirmed submission', async () => {
  const { repo, storage } = setup(); let last; const notices=[];
  const app = Presenter.create(repo,v=>{last=v;},m=>notices.push(m),{storage});
  await app.init();
  app.openProduct('hug'); app.option('抱紧一点'); app.addProduct();
  app.openProduct('hug'); app.option('抱紧一点'); app.quantity(1); app.addProduct();
  assert.equal(last.total,3); assert.equal(last.draft.items.length,1);
  const resumed = Presenter.create(repo,v=>{last=v;},m=>notices.push(m),{storage});
  await resumed.init(); assert.equal(last.total,3);
  resumed.checkout(); resumed.when('今晚陪我'); resumed.input('note','测试心愿。'); await resumed.submit();
  assert.equal(last.sheet.type,'success'); assert.equal(last.total,0);
  assert.equal(last.selectedOrder.note,'测试心愿。');
  assert.equal((await repo.load()).orders.length,1);
});
test('presenter rejects past appointments without losing cart', async () => {
  const { repo, storage } = setup(); let last; const notices=[];
  const app = Presenter.create(repo,v=>{last=v;},m=>notices.push(m),{storage});
  await app.init(); app.openProduct('hug'); app.addProduct(); app.checkout(); app.when('约个时间'); app.input('customWhen','2020-01-01T20:00'); await app.submit();
  assert.equal(last.total,1); assert.equal((await repo.load()).orders.length,0); assert.match(notices.at(-1),/未来/);
});

test('game choices stay independent and all four combinations survive checkout and menu edits', async () => {
  const { repo, storage } = setup(); let last;
  const app = Presenter.create(repo,v=>{last=v;},()=>{},{storage});
  await app.init();
  for (const team of ['两个人玩','五排']) {
    for (const rounds of ['玩几局','玩到上分为止']) {
      app.openProduct('game'); app.selectGroup('team',team); app.selectGroup('rounds',rounds);
      assert.equal(last.sheet.selections.team,team);
      assert.equal(last.sheet.selections.rounds,rounds);
      app.addProduct();
    }
  }
  assert.equal(last.draft.items.length,4);
  assert.equal(new Set(last.draft.items.map(p=>p.key)).size,4);
  app.checkout(); await app.submit();
  assert.deepEqual(last.selectedOrder.items.map(p=>p.option),[
    '两个人玩 · 玩几局','两个人玩 · 玩到上分为止','五排 · 玩几局','五排 · 玩到上分为止'
  ]);
  await repo.setRole('owner');
  const menu=(await repo.load()).catalog;
  menu.find(p=>p.id==='game').description='一起认真上分。';
  await repo.saveMenu(menu);
  const saved=(await repo.load()).catalog.find(p=>p.id==='game');
  assert.equal(saved.optionGroups.length,2);
  assert.equal(saved.options.length,4);
});

test('existing game menus migrate without rewriting completed orders or personalized settings', async () => {
  const { storage } = setup(), legacy=core.initialState();
  delete legacy.menuRevision;
  const game=legacy.catalog.find(p=>p.id==='game');
  delete game.optionGroups;
  game.options=['陪我玩 1 局','陪我玩 3 局','今晚一起玩'];
  game.name='陪你上分'; game.available=false;
  legacy.settings.ownerName='专属店长';
  legacy.orders=[{id:'old-order',status:'completed',items:[{productId:'game',name:'今晚一起上分',option:'陪我玩 3 局',quantity:1}]}];
  storage.set('petit-love-demo-v1',legacy);
  const migrated=await core.createLocalRepository(storage).load();
  const next=migrated.catalog.find(p=>p.id==='game');
  assert.equal(next.optionGroups.length,2);
  assert.equal(next.name,'陪你上分'); assert.equal(next.available,false);
  assert.equal(migrated.settings.ownerName,'专属店长');
  assert.deepEqual(migrated.orders,legacy.orders);
});

test('input limits apply to the right fields and only draft edits persist', async () => {
  const { repo } = setup();
  const writes = [];
  const storage = { get: () => null, set: (_, value) => writes.push(value) };
  const app = Presenter.create(repo, () => {}, () => {}, { storage });
  await app.init();
  const type = field => app.input(field, '字'.repeat(201), false);
  assert.equal(type('reply'), undefined);
  assert.equal(type('note').length, 200);
  assert.equal(type('customWhen').length, 40);
  app.openProduct('wish');
  assert.equal(type('customText').length, 100);
  assert.equal(type('productId'), undefined);
  assert.equal(app.state().sheet.productId, 'wish');
  await app.switchRole();
  app.openEdit('hug');
  assert.equal(type('name').length, 80);
  assert.equal(type('description').length, 60);
  assert.equal(type('optionsText').length, 160);
  assert.equal(writes.length, 2);
  assert.deepEqual(writes.at(-1), app.state().draft);
});

test('menu counts and recommendations follow availability, mood and shop preference', async () => {
  const model = core.initialState();
  model.catalog = ['game', 'movie', 'wish', 'cat'].map(id => model.catalog.find(p => p.id === id));
  model.settings.recommendationId = 'movie';
  const app = Presenter.create({ load: async () => model }, () => {}, () => {});
  await app.init();
  app.chooseMood('silly');
  const { categories, products, recommendation } = app.state();
  assert.deepEqual(products.map(p => p.id), ['wish', 'cat']);
  assert.equal(recommendation.id, 'cat');
  assert.equal(categories.find(c => c.id === 'secret').count, 2);
  assert.equal(categories.find(c => c.id === 'all').count, 4);
  for (const [hidden, expected] of [['cat', 'movie'], ['movie', 'game'], ['game', 'wish'], ['wish', undefined]]) {
    model.catalog.find(p => p.id === hidden).available = false;
    await app.refresh();
    assert.equal(app.state().recommendation?.id, expected);
  }
  assert.equal(app.state().availableCount, 0);
});

test('mood navigation filters live items and a surprise reroll never adds to the cart', async () => {
  const { repo, storage }=setup(); let last;
  const app=Presenter.create(repo,v=>{last=v;},()=>{},{storage});
  await app.init(); app.chooseMood('silly');
  assert.equal(last.category,'secret');
  assert.ok(last.products.length>=6);
  assert.ok(last.products.every(p=>p.category==='secret'));
  app.randomWish(); const first=last.sheet.productId;
  assert.equal(last.sheet.surprise,true);
  assert.ok(!last.currentProduct.custom);
  app.randomWish(); assert.notEqual(last.sheet.productId,first);
  assert.equal(last.total,0);
  app.close(); app.category('all');
  assert.equal(last.mood,''); assert.equal(last.products.length,28);
  app.openProduct('hug'); app.addProduct(); app.checkout();
  app.presetNote('今日脑袋离线，请代为保管。');
  await app.submit();
  assert.equal(last.selectedOrder.note,'今日脑袋离线，请代为保管。');
});

test('expanded catalog upgrade preserves custom entries, availability, options and all old receipts', () => {
  const originals=['hug','kiss','game','movie','listen','praise','walk','food','wish'];
  const old=core.clone(core.catalog.filter(p=>originals.includes(p.id)));
  const hug=old.find(p=>p.id==='hug');
  hug.name='我们的专属抱抱'; hug.description='手写的小描述'; hug.available=false; hug.options=['特制抱抱'];
  old.push({id:'custom-kept',category:'secret',name:'我的私藏心愿',description:'保留它',options:['只有我们懂'],icon:'letter',available:true});
  const upgraded=core.upgradeCatalog(old,2);
  assert.equal(upgraded.length,29);
  const kept=upgraded.find(p=>p.id==='hug');
  assert.equal(kept.name,hug.name); assert.equal(kept.description,hug.description); assert.equal(kept.available,false); assert.deepEqual(kept.options,['特制抱抱']);
  assert.deepEqual(upgraded.find(p=>p.id==='custom-kept'),old.at(-1));
  assert.doesNotThrow(()=>core.validateMenu(upgraded));
});

test('checkout uses the confirmed receipt without another load and survives failed sync', async () => {
  const { repo, storage } = setup();
  const app = Presenter.create(repo, () => {}, () => {}, { storage });
  await app.init();
  app.openProduct('hug');
  app.addProduct();
  app.checkout();
  const requestId = app.state().draft.requestId;
  let loads = 0;
  repo.load = async () => { loads++; throw new Error('offline'); };
  await app.submit();
  assert.equal(loads, 0);
  await app.refresh();
  const state = app.state();
  assert.equal(loads, 1);
  assert.equal(state.sheet.type, 'success');
  assert.equal(state.selectedOrder.requestId, requestId);
  assert.equal(state.total, 0);
  const reopened = Presenter.create(repo, () => {}, () => {}, { storage });
  assert.equal(reopened.state().total, 0);
  assert.notEqual(reopened.state().draft.requestId, requestId);
});

test('lost checkout response keeps the draft and retry shows only one receipt', async () => {
  const { repo, storage } = setup();
  const app = Presenter.create(repo, () => {}, () => {}, { storage });
  await app.init();
  app.openProduct('hug');
  app.addProduct();
  app.checkout();
  const createOrder = repo.createOrder;
  repo.createOrder = async data => { await createOrder(data); throw new Error('offline'); };
  await app.submit();
  assert.equal(app.state().total, 1);
  await app.refresh();
  repo.createOrder = createOrder;
  await app.submit();
  assert.equal(app.state().visibleOrders.length, 1);
  assert.equal(app.state().selectedOrder.id, (await repo.load()).orders[0].id);
});

test('a new order is visible after filtering and local role shortcuts follow the same receipt', async () => {
  const { repo, storage } = setup();
  const app = Presenter.create(repo, () => {}, () => {}, { storage });
  await app.init();
  app.filter('completed');
  app.openProduct('hug');
  app.addProduct();
  app.checkout();
  await app.submit();
  const { selectedOrder, visibleOrders } = app.state();
  assert.equal(visibleOrders[0].id, selectedOrder.id);
  assert.equal(selectedOrder.switchLabel, '切到店长接单');
  await app.switchRole(selectedOrder.id);
  assert.equal(app.state().selectedOrder.canAccept, true);
  assert.equal(app.state().selectedOrder.status, 'pending');
  app.input('reply', '马上来');
  await app.accept(selectedOrder.id);
  assert.equal(app.state().visibleOrders[0].switchLabel, '切回宝贝签收');
  await app.switchRole(selectedOrder.id);
  assert.equal(app.state().selectedOrder.canComplete, true);
  assert.equal(app.state().selectedOrder.reply, '马上来');
  await app.complete(selectedOrder.id);
  assert.equal(app.state().visibleOrders[0].switchLabel, '');
  assert.equal(app.state().completedCount, 1);
});

test('cloud mode never offers or allows a local role shortcut', async () => {
  const { repo } = setup();
  const order = await repo.createOrder(draft());
  const messages = [];
  const app = Presenter.create(repo, () => {}, message => messages.push(message), { mode: 'cloud' });
  await app.init();
  assert.equal(app.state().visibleOrders[0].switchLabel, '');
  await app.switchRole(order.id);
  assert.match(messages[0], /绑定身份/);
  assert.equal((await repo.load()).role, 'guest');
  assert.equal(app.state().sheet, null);
});
