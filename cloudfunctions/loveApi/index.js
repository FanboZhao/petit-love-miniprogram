const cloud = require('wx-server-sdk');
const crypto = require('crypto');
const core = require('./core');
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
  return { member, shop, role: shop.ownerId === uid ? 'owner' : 'guest' };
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
  return { version: 1, catalog: shop.catalog, settings: shop.settings, orders: orders.sort((a,b) => b.createdAt - a.createdAt).map(order => { const { shopId, requesterId, _id, ...safe } = order; return Object.assign(safe, { id: _id }); }), role,
    binding: { paired: !!shop.guestId, inviteCode: role === 'owner' && !shop.guestId && shop.inviteExpiresAt > Date.now() ? shop.inviteCode : '', inviteExpiresAt: shop.inviteExpiresAt || 0 } };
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
async function dispatch(event, uid) {
  if (event.action === 'load') return load(uid);
  if (event.action === 'createPair') return createPair(uid);
  if (event.action === 'joinPair') return joinPair(uid, event.code);
  return db.runTransaction(async tx => {
    const { shop, role } = await membership(tx, uid);
    if (event.action === 'saveSettings' || event.action === 'saveMenu') {
      if (role !== 'owner') throw new Error('只有店长可以布置小店');
      const data = event.action === 'saveSettings' ? { settings: core.normalizeSettings(event.settings || {}, shop.settings) } : { catalog: core.validateMenu(event.items), menuRevision: core.catalogRevision };
      await tx.collection('love_shops').doc(shop._id).update({ data });
      return true;
    }
    if (event.action === 'createOrder') {
      if (role !== 'guest') throw new Error('这份心愿单留给宝贝来点');
      const draft = event.draft || {};
      if (!/^[a-zA-Z0-9_-]{8,100}$/.test(draft.requestId || '')) throw new Error('小票编号有误，请重新提交');
      const id = hash(uid + ':' + draft.requestId);
      const previous = await doc(tx, 'love_orders', id);
      if (previous) return Object.assign(previous, { id });
      const order = core.buildOrder(shop.catalog, draft, []);
      order.number = String((shop.counter || 0) + 1).padStart(3, '0');
      order.id = id;
      await tx.collection('love_orders').doc(id).set({ data: Object.assign({}, order, { shopId: shop._id, requesterId: uid }) });
      await tx.collection('love_shops').doc(shop._id).update({ data: { counter: (shop.counter || 0) + 1 } });
      return order;
    }
    if (event.action === 'updateOrder') {
      if (!/^[a-f0-9]{64}$/.test(event.id || '')) throw new Error('小票编号有误');
      const order = await doc(tx, 'love_orders', event.id);
      if (!order || order.shopId !== shop._id) throw new Error('找不到这张小票');
      const updated = core.transition(order, event.status, role, event.message);
      await tx.collection('love_orders').doc(event.id).update({ data: { status: updated.status, reply: updated.reply, feedback: updated.feedback, updatedAt: updated.updatedAt } });
      return Object.assign(updated, { id: event.id });
    }
    throw new Error('暂时不支持这个操作');
  });
}
exports.main = async event => {
  try {
    const openid = cloud.getWXContext().OPENID;
    if (!openid) throw new Error('请从微信小程序访问小店');
    return { ok: true, data: await dispatch(event || {}, userId(openid)) };
  } catch (error) {
    console.error('loveApi:', error.message);
    return { ok: false, error: error.message || '小店打了个盹，请稍后再试' };
  }
};
