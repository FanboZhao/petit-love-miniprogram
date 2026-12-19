const cloud = require('wx-server-sdk');
const crypto = require('crypto');
const core = require('./core');
const notice = require('./notice');
const template = require('fs').existsSync(__dirname + '/order-notice.json') ? require('./order-notice.json') : null;
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const userId = openid => hash(openid);
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const makeCode = () => Array.from(crypto.randomBytes(10), n => alphabet[n % alphabet.length]).join('');
const doc = async (database, collection, id) => {
  try { return (await database.collection(collection).doc(id).get()).data; }
  catch (error) { if (/not exist|not found|does not exist|不存在|DOCUMENT_NOT_FOUND/i.test(error.message || error.errMsg || '')) return null; throw error; }
};
async function membership(database, uid, allowUnbound = false) {
  const member = await doc(database, 'love_members', uid);
  if (!member && allowUnbound) return null;
  if (!member) throw new Error('先和对方绑定小店吧');
  const shop = await doc(database, 'love_shops', member.shopId);
  if (!shop || (shop.ownerId !== uid && shop.guestId !== uid)) throw new Error('你还没有这家小店的访问权限');
  if (shop.menuRevision !== core.catalogRevision) shop.catalog = core.upgradeCatalog(shop.catalog, shop.menuRevision);
  return { uid, shop, role: shop.ownerId === uid ? 'owner' : 'guest' };
}
// Keep the recipient out of every client response, including duplicate submissions.
function receipt(order) {
  const { _id, shopId, requesterId, acceptRecipient, acceptTemplate, ...safe } = order;
  return { ...safe, id: _id || safe.id };
}
async function load(uid) {
  const binding = await membership(db, uid, true);
  if (!binding) return Object.assign(core.initialState(), { role: 'unbound' });
  const { shop, role } = binding;
  const orders = [];
  let cursor = '';
  while (true) {
    const where = cursor ? { shopId: shop._id, _id: db.command.gt(cursor) } : { shopId: shop._id };
    const batch = (await db.collection('love_orders').where(where).orderBy('_id', 'asc').limit(100).get()).data;
    orders.push(...batch);
    if (batch.length < 100) break;
    cursor = batch[batch.length - 1]._id;
  }
  const canInvite = role === 'owner' && !shop.guestId && shop.inviteExpiresAt > Date.now();
  return {
    version: 1, catalog: shop.catalog, settings: shop.settings, role,
    orders: orders.sort((a,b) => b.createdAt - a.createdAt).map(receipt),
    orderNotice: role === 'owner' ? notice.settings(template, shop) : null,
    acceptNotice: role === 'guest' && template ? { templateId: template.templateId } : null,
    binding: {
      paired: !!shop.guestId,
      inviteCode: canInvite ? shop.inviteCode : '',
      inviteExpiresAt: shop.inviteExpiresAt || 0
    }
  };
}
async function createPair(uid) {
  const code = makeCode();
  await db.runTransaction(async tx => {
    const user = await doc(tx, 'love_members', uid);
    const shopId = user ? user.shopId : hash('shop:' + uid);
    const old = user ? await doc(tx, 'love_shops', shopId) : null;
    if (old && old.ownerId !== uid) throw new Error('你已经是这家小店的专属顾客啦');
    if (old && old.guestId) throw new Error('你们已经绑定好啦');
    if (old && old.inviteCode) await tx.collection('love_invites').doc(hash(old.inviteCode)).remove();
    const shop = Object.assign({}, old || { ownerId: uid, guestId: '', catalog: core.catalog, menuRevision: core.catalogRevision, settings: core.settings, counter: 0, createdAt: Date.now() }, { inviteCode: code, inviteExpiresAt: Date.now() + 30 * 60 * 1000 });
    delete shop._id;
    await tx.collection('love_shops').doc(shopId).set({ data: shop });
    await tx.collection('love_members').doc(uid).set({ data: { shopId } });
    await tx.collection('love_invites').doc(hash(code)).set({ data: { shopId, expiresAt: shop.inviteExpiresAt } });
  });
  return load(uid);
}
async function joinPair(uid, rawCode) {
  const code = core.clean(rawCode, 32).replace(/[\s-]/g, '').toUpperCase();
  if (!/^[A-Z2-9]{10}$/.test(code)) throw new Error('请填写完整的 10 位邀请码');
  await db.runTransaction(async tx => {
    const existing = await doc(tx, 'love_members', uid);
    if (existing) throw new Error('这个微信已经绑定过小店啦');
    const invite = await doc(tx, 'love_invites', hash(code));
    if (!invite || invite.expiresAt < Date.now()) throw new Error('邀请码失效了，让店长重新生成一个吧');
    const shop = await doc(tx, 'love_shops', invite.shopId);
    if (!shop || shop.guestId || shop.ownerId === uid || shop.inviteCode !== code) throw new Error('这个邀请码暂时不能使用');
    await tx.collection('love_shops').doc(invite.shopId).update({ data: { guestId: uid, inviteCode: '', inviteExpiresAt: 0 } });
    await tx.collection('love_members').doc(uid).set({ data: { shopId: invite.shopId } });
    await tx.collection('love_invites').doc(hash(code)).remove();
  });
  return load(uid);
}
function matchesTemplate(id) {
  return !!template?.templateId && id === template.templateId;
}

function recipientFor(templateId, openid, uid) {
  if (!matchesTemplate(templateId) || !openid) return '';
  return userId(openid) === uid ? openid : '';
}

function subscribeOwner(tx, shop, openid) {
  return tx.collection('love_shops').doc(shop._id).update({
    data: { noticeOwner: openid, noticeTemplate: template.templateId }
  });
}

async function createOrder(tx, { uid, shop, role }, draft, subscriber) {
  if (role !== 'guest') throw new Error('这份心愿单留给宝贝来点');
  if (!/^[a-zA-Z0-9_-]{8,100}$/.test(draft.requestId || '')) throw new Error('小票编号有误，请重新提交');
  const id = hash(uid + ':' + draft.requestId);
  const previous = await doc(tx, 'love_orders', id);
  if (previous) return { order: receipt(previous) };

  const counter = (shop.counter || 0) + 1;
  const order = core.buildOrder(shop.catalog, draft, []);
  order.number = String(counter).padStart(3, '0');
  order.id = id;
  const record = { ...order, shopId: shop._id, requesterId: uid };
  if (subscriber) {
    record.acceptRecipient = subscriber;
    record.acceptTemplate = template.templateId;
  }
  await tx.collection('love_orders').doc(id).set({ data: record });

  const recipient = recipientFor(shop.noticeTemplate, shop.noticeOwner, shop.ownerId);
  const data = { counter };
  if (recipient && !template.longTerm) data.noticeOwner = '';
  await tx.collection('love_shops').doc(shop._id).update({ data });
  return { order, recipient };
}

async function updateOrder(tx, { shop, role }, event, subscriber) {
  if (!/^[a-f0-9]{64}$/.test(event.id || '')) throw new Error('小票编号有误');
  const order = await doc(tx, 'love_orders', event.id);
  if (!order || order.shopId !== shop._id) throw new Error('找不到这张小票');
  const updated = core.transition(order, event.status, role, event.message);
  const { status, reply, feedback, updatedAt } = updated;

  // Renewing the owner's next reminder is independent of the guest's opt-in on this order.
  if (status === 'accepted' && subscriber) await subscribeOwner(tx, shop, subscriber);
  const recipient = status === 'accepted' && order.requesterId === shop.guestId
    ? recipientFor(order.acceptTemplate, order.acceptRecipient, shop.guestId)
    : '';
  const data = { status, reply, feedback, updatedAt };
  if (order.acceptRecipient) data.acceptRecipient = '';
  await tx.collection('love_orders').doc(event.id).update({ data });
  return { order: receipt(updated), recipient };
}

async function dispatch(event, openid) {
  const uid = userId(openid);
  if (event.action === 'load') return load(uid);
  if (event.action === 'createPair') return createPair(uid);
  if (event.action === 'joinPair') return joinPair(uid, event.code);
  const subscriber = matchesTemplate(event.reminderId) ? openid : '';
  const deadline = Date.now() + 2400;
  const result = await db.runTransaction(async tx => {
    const binding = await membership(tx, uid);
    if (event.action === 'createOrder') return createOrder(tx, binding, event.draft || {}, subscriber);
    if (event.action === 'updateOrder') return updateOrder(tx, binding, event, subscriber);

    const { shop, role } = binding;
    if (event.action === 'subscribeOrder') {
      if (role !== 'owner') throw new Error('只有店长可以订阅新单提醒');
      if (!matchesTemplate(event.templateId)) throw new Error('提醒模板已变更，请刷新后重试');
      await subscribeOwner(tx, shop, openid);
      return { ...notice.settings(template, shop), active: true };
    }
    if (event.action === 'saveSettings' || event.action === 'saveMenu') {
      if (role !== 'owner') throw new Error('只有店长可以布置小店');
      const data = event.action === 'saveSettings'
        ? { settings: core.normalizeSettings(event.settings || {}, shop.settings) }
        : { catalog: core.validateMenu(event.items), menuRevision: core.catalogRevision };
      await tx.collection('love_shops').doc(shop._id).update({ data });
      return true;
    }
    throw new Error('暂时不支持这个操作');
  });
  // Send only after the creation or acceptance transaction has committed.
  if (event.action !== 'createOrder' && event.action !== 'updateOrder') return result;
  if (result.recipient) await notice.send(cloud, template, result.recipient, result.order, deadline);
  return result.order;
}
exports.main = async event => {
  try {
    const openid = cloud.getWXContext().OPENID;
    if (!openid) throw new Error('请从微信小程序访问小店');
    return { ok: true, data: await dispatch(event || {}, openid) };
  } catch (error) {
    console.error('loveApi:', error.message);
    return { ok: false, error: error.message || '小店打了个盹，请稍后再试' };
  }
};
