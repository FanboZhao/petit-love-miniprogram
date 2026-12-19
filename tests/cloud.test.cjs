const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const core = require('../miniprogram/lib/core');
function harness(template, send) {
  let openid = 'owner'; const tables = new Map(); let queue = Promise.resolve();
  const copy = value => JSON.parse(JSON.stringify(value));
  function collection(name) {
    if (!tables.has(name)) tables.set(name,new Map());
    const rows = tables.get(name);
    function query(where={}) {
      let limit=100;
      const q = { orderBy:()=>q,limit:n=>{limit=n;return q;},get:async()=>({data:[...rows.entries()].filter(([id,v])=>Object.entries(where).every(([k,w])=> w && w.gt!==undefined ? id>w.gt : v[k]===w)).sort(([a],[b])=>a.localeCompare(b)).slice(0,limit).map(([id,v])=>({...copy(v),_id:id}))}) };
      return q;
    }
    return { doc:id=>({ get:async()=>{ if (!rows.has(id)) throw new Error('document does not exist');return {data:{...copy(rows.get(id)),_id:id}}; },set:async({data})=>rows.set(id,copy(data)),update:async({data})=>{if(!rows.has(id))throw new Error('document does not exist');rows.set(id,{...rows.get(id),...copy(data)});},remove:async()=>rows.delete(id) }), where:query };
  }
  const db={ collection, command:{gt:value=>({gt:value})}, runTransaction:fn=>{const current=queue.then(()=>fn(db));queue=current.catch(()=>{});return current;} };
  const cloud={ init:()=>{},DYNAMIC_CURRENT_ENV:'test',database:()=>db,getWXContext:()=>({OPENID:openid}) };
  cloud.openapi = { subscribeMessage: { send } };
  const modules = {
    'wx-server-sdk': cloud, './core': core, './notice': require('../cloudfunctions/loveApi/notice'),
    fs: { existsSync: () => !!template }, './order-notice.json': template
  };
  const sandbox={exports:{},__dirname:'.',console:{error:()=>{}},require:name=>modules[name] || require(name)};
  vm.runInNewContext(fs.readFileSync(require.resolve('../cloudfunctions/loveApi/index.js'),'utf8'),sandbox);
  return { call:async(user,action,data={})=>{openid=user;return sandbox.exports.main({action,...data});}, tables, hash:v=>crypto.createHash('sha256').update(v).digest('hex') };
}
const draft=()=>({requestId:core.uid('request'),items:[{productId:'hug',option:'抱紧一点',quantity:1}],when:'今晚陪我',note:'测试心愿'});
const reminder = { templateId: 'test-only', longTerm: false, fields: { thing1: 'title', number3: 'number', time7: 'time' } };
const owner = 'private-owner-id', guest = 'private-guest-id';

async function pairedShop(template = reminder, send = async () => ({ errCode: 0 })) {
  const sent = [];
  const h = harness(template, msg => { sent.push(msg); return send(msg); });
  const code = (await h.call(owner, 'createPair')).data.binding.inviteCode;
  const joined = await h.call(guest, 'joinPair', { code });
  return { ...h, sent, reminderId: joined.data.acceptNotice.templateId };
}

test('acceptance notifies the requesting guest once and renews the next owner reminder', async () => {
  const h = await pairedShop();
  const { sent, reminderId } = h;
  await h.call(owner, 'subscribeOrder', {templateId: reminderId});
  const input = { draft: draft(), reminderId, acceptRecipient:'someone-else' };
  const first = await h.call(guest, 'createOrder', input);
  const retry = await h.call(guest, 'createOrder', input);
  const snapshot = await h.call(owner, 'load');
  const id = first.data.id;
  const accept = { id, status:'accepted', reminderId, message:'私人回复', touser:'someone-else' };
  assert.equal((await h.call(guest, 'updateOrder', accept)).ok, false);
  assert.equal(sent.length, 1);
  const accepted = await h.call(owner, 'updateOrder', accept);
  assert.equal(accepted.data.status, 'accepted');
  assert.equal((await h.call(owner, 'updateOrder', accept)).ok, false);
  assert.equal(h.tables.get('love_orders').get(id).acceptRecipient, '');
  assert.equal((await h.call(owner, 'load')).data.orderNotice.active, true);
  assert.ok(!JSON.stringify([first,retry,snapshot,accepted]).includes(guest));
  assert.ok(!JSON.stringify(sent).includes(accept.message));
  assert.equal(sent[1].data.thing1.value, '心愿已接单，等你签收');
  assert.equal(sent[1].page, 'pages/index/index?orderNotice=' + id);
  await h.call(guest, 'createOrder', {draft:draft()});
  await h.call(guest, 'createOrder', {draft:draft()});
  assert.deepEqual(sent.map(msg=>msg.touser), [owner,guest,owner]);
});

test('concurrent pending orders do not share consent and cancel clears the recipient', async () => {
  const h = await pairedShop();
  const create = async reminderId => (await h.call(guest, 'createOrder', { draft: draft(), reminderId })).data.id;
  const cancelled = await create(h.reminderId);
  const silent = await create('');
  const subscribed = await create(h.reminderId);
  await h.call(owner, 'updateOrder', { id: silent, status: 'accepted' });
  await h.call(guest, 'updateOrder', { id: cancelled, status: 'cancelled' });
  assert.equal(h.tables.get('love_orders').get(cancelled).acceptRecipient, '');
  assert.equal(h.sent.length, 0);
  await h.call(owner, 'updateOrder', { id: subscribed, status: 'accepted' });
  assert.equal(h.sent.length, 1);
  assert.equal(h.sent[0].page, 'pages/index/index?orderNotice=' + subscribed);
  assert.equal((await h.call(owner, 'load')).data.orderNotice.active, false);
});

test('a one-time reminder only goes to the bound owner after the first committed order', async () => {
  const h = await pairedShop();
  const { sent } = h;
  const input = { templateId: reminder.templateId, touser: 'attacker' };
  assert.equal((await h.call(guest, 'subscribeOrder', input)).ok, false);
  assert.equal((await h.call(owner, 'subscribeOrder', { templateId: 'wrong' })).ok, false);
  assert.equal((await h.call(owner, 'subscribeOrder', input)).data.active, true);
  assert.equal((await h.call(guest, 'load')).data.orderNotice, null);
  assert.equal((await h.call(guest, 'createOrder', {draft: {}})).ok, false);
  assert.equal(sent.length, 0);
  const order = { draft: draft() };
  const first = await h.call(guest, 'createOrder', order);
  const retry = await h.call(guest, 'createOrder', order);
  assert.equal(first.data.id, retry.data.id);
  const second = await h.call(guest, 'createOrder', { draft: draft() });
  assert.equal(second.data.number, '002');
  assert.equal(sent.length, 1);
  assert.equal(sent[0].touser, owner);
  assert.equal(sent[0].templateId, reminder.templateId);
  assert.equal(sent[0].miniprogramState, 'trial');
  assert.equal(sent[0].page, 'pages/index/index?orderNotice=' + first.data.id);
  assert.equal(sent[0].data.thing1.value, '你有一份新心愿');
  assert.equal(sent[0].data.number3.value, first.data.number);
  assert.match(sent[0].data.time7.value, /^\d{4}-\d\d-\d\d \d\d:\d\d$/);
  assert.ok(!JSON.stringify(sent).includes(order.draft.note));
  assert.ok(!JSON.stringify([first,retry,await h.call(guest,'load')]).includes(owner));
  assert.equal((await h.call(owner, 'load')).data.orderNotice.active, false);
});

test('a rejected WeChat send cannot fail checkout or send twice on retry', async () => {
  const h = await pairedShop({ ...reminder, longTerm: true }, async () => { throw { errCode: 43101 }; });
  await h.call(owner, 'subscribeOrder', reminder);
  const input = {draft: draft()};
  assert.equal((await h.call(guest, 'createOrder', input)).ok, true);
  assert.equal((await h.call(guest, 'createOrder', input)).ok, true);
  assert.equal(h.sent.length, 1);
  assert.equal((await h.call(guest, 'load')).data.orders.length, 1);
  assert.equal((await h.call(owner, 'load')).data.orderNotice.active, true);
});

test('stale templates or mismatched recipients skip reminders without blocking orders', async () => {
  const h = await pairedShop();
  await h.call(owner, 'subscribeOrder', reminder);
  const shop = () => h.tables.get('love_shops').values().next().value;
  shop().noticeOwner = 'different-user';
  const first = await h.call(guest, 'createOrder', { draft: draft(), reminderId: h.reminderId });
  const record = h.tables.get('love_orders').get(first.data.id);
  record.acceptRecipient = 'different-user';
  const accepted = await h.call(owner, 'updateOrder', { id: first.data.id, status: 'accepted' });
  assert.equal(accepted.data.status, 'accepted');
  assert.equal(h.tables.get('love_orders').get(first.data.id).acceptRecipient, '');

  shop().noticeOwner = owner;
  shop().noticeTemplate = 'old-template';
  const next = await h.call(guest, 'createOrder', { draft: draft(), reminderId: 'old-template' });
  assert.equal(h.tables.get('love_orders').get(next.data.id).acceptRecipient, undefined);
  assert.equal((await h.call(owner, 'updateOrder', { id: next.data.id, status: 'accepted' })).ok, true);
  assert.equal(h.sent.length, 0);
});
test('cloud binding isolates two people and consumes an invitation exactly once', async () => {
  const h=harness();
  assert.equal((await h.call('stranger','load')).data.role,'unbound');
  const created=await h.call('owner','createPair'); assert.equal(created.ok,true);
  assert.equal(created.data.orderNotice, null);
  assert.equal((await h.call('owner','subscribeOrder',reminder)).ok, false);
  const code=created.data.binding.inviteCode;
  assert.equal((await h.call('guest','joinPair',{code})).data.role,'guest');
  assert.equal((await h.call('intruder','joinPair',{code})).ok,false);
  assert.equal((await h.call('owner','load')).data.binding.paired,true);
  assert.equal((await h.call('guest','saveSettings',{settings:{nickname:'越权'}})).ok,false);
});
test('cloud validates actor and order ownership, protects transitions, retries idempotently', async () => {
  const h=harness(); const code=(await h.call('owner','createPair')).data.binding.inviteCode;
  await h.call('guest','joinPair',{code});
  const input=draft();
  assert.equal((await h.call('owner','createOrder',{draft:input})).ok,false);
  const one=await h.call('guest','createOrder',{draft:input}); assert.equal(one.ok,true);
  const two=await h.call('guest','createOrder',{draft:input}); assert.equal(two.data.id,one.data.id);
  assert.equal((await h.call('guest','load')).data.orders.length,1);
  assert.equal((await h.call('guest','updateOrder',{id:one.data.id,status:'accepted',message:'越权'})).ok,false);
  await h.call('intruder','createPair');
  assert.equal((await h.call('intruder','updateOrder',{id:one.data.id,status:'cancelled'})).ok,false);
  assert.equal((await h.call('owner','updateOrder',{id:one.data.id,status:'accepted',message:'今晚八点'})).ok,true);
  assert.equal((await h.call('guest','updateOrder',{id:one.data.id,status:'completed',message:'开心'})).ok,true);
  assert.equal((await h.call('guest','load')).data.orders[0].feedback,'开心');
});
test('regenerated and expired invitations cannot bind a second device', async () => {
  const h=harness(), first=(await h.call('owner','createPair')).data.binding.inviteCode;
  const second=(await h.call('owner','createPair')).data.binding.inviteCode;
  assert.equal((await h.call('guest','joinPair',{code:first})).ok,false);
  h.tables.get('love_invites').get(h.hash(second)).expiresAt=Date.now()-1;
  assert.equal((await h.call('guest','joinPair',{code:second})).ok,false);
});
