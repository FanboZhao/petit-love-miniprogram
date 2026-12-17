const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const core = require('../miniprogram/lib/core');
function harness() {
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
  const sandbox={exports:{},console:{error:()=>{}},require:name=> name==='wx-server-sdk'?cloud:name==='./core'?core:require(name)};
  vm.runInNewContext(fs.readFileSync(require.resolve('../cloudfunctions/loveApi/index.js'),'utf8'),sandbox);
  return { call:async(user,action,data={})=>{openid=user;return sandbox.exports.main({action,...data});}, tables, hash:v=>crypto.createHash('sha256').update(v).digest('hex') };
}
const draft=()=>({requestId:core.uid('request'),items:[{productId:'hug',option:'抱紧一点',quantity:1}],when:'今晚陪我',note:'测试心愿'});
test('cloud binding isolates two people and consumes an invitation exactly once', async () => {
  const h=harness();
  assert.equal((await h.call('stranger','load')).data.role,'unbound');
  const created=await h.call('owner','createPair'); assert.equal(created.ok,true);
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
