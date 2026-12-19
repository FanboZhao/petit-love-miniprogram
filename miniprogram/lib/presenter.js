(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core'));
  else root.LovePresenter = factory(root.LoveCore);
}(typeof globalThis !== 'undefined' ? globalThis : this, function (core) {
  const inputLimits = {
    note: 200, customWhen: 40,
    customText: 100, reply: 100, feedback: 100, code: 80,
    shopName: 80, nickname: 80, ownerName: 80, notice: 60, togetherDate: 80, recommendationId: 80,
    name: 80, description: 60, optionsText: 160, category: 80
  };
  const sheetTitles = {
    product: '挑一种偏爱', cart: '待寄出的小心愿', checkout: '把偏爱寄出去',
    success: '来信已经投递', order: '一张偏爱存根', cancel: '这次换个时间？',
    settings: '装修一下小宇宙', edit: '给偏爱上新', pair: '两个人的小宇宙'
  };

  function menuView({ catalog, settings }, category, mood) {
    const recommendations = catalog.filter(product => product.available);
    const counts = {};
    for (const product of recommendations) {
      counts[product.category] = (counts[product.category] || 0) + 1;
    }
    counts.all = recommendations.length;
    const categoryName = core.categories.find(c => c.id === category).name;
    const moodPick = mood && recommendations.find(p => p.category === mood.category && !p.custom);
    return {
      recommendations,
      recommendation: moodPick || recommendations.find(p => p.id === settings.recommendationId) || recommendations[0],
      products: category === 'all' ? recommendations : recommendations.filter(p => p.category === category),
      categories: core.categories.map(c => ({ ...c, count: counts[c.id] || 0 })),
      availableCount: recommendations.length,
      categoryName,
      categoryLabel: category === 'all' ? '今天，想要哪一种偏爱？' : categoryName
    };
  }

  function create(repository, render, notify, options) {
    options = options || {};
    let draft;
    try { draft = options.storage && options.storage.get('petit-love-demo-draft-v1'); } catch (_) {}
    const freshDraft = () => ({ items: [], when: '现在就想要', customWhen: '', note: '', requestId: core.uid('request') });
    if (!draft || !Array.isArray(draft.items)) draft = freshDraft();
    const s = { model: core.initialState(), screen: 'menu', category: 'all', mood: '', orderFilter: 'all', sheet: null, draft, busy: false, loading: true, error: '', mode: options.mode || 'local' };
    const persist = () => { if (options.storage) options.storage.set('petit-love-demo-draft-v1', core.clone(s.draft)); };
    function view() {
      const { model, sheet } = s;
      const currentProduct = sheet && sheet.productId ? model.catalog.find(p => p.id === sheet.productId) : null;
      const mood = core.moods.find(m => m.id === s.mood);
      const orders = model.orders.map(o => {
        const canAccept = model.role === 'owner' && o.status === 'pending';
        const canComplete = model.role === 'guest' && o.status === 'accepted';
        const canCancel = ['pending','accepted'].includes(o.status);
        const canSwitch = s.mode === 'local' && canCancel && !canAccept && !canComplete;
        return Object.assign({}, o, {
          items: o.items.map((p,i) => Object.assign({},p,{lineId:o.id+'-'+i})),
          statusLabel: core.statuses[o.status], dateLabel: core.formatDate(o.createdAt),
          firstName: o.items[0].name, restCount: Math.max(0, o.total - 1),
          canAccept, canComplete, canCancel,
          switchLabel: canSwitch ? (o.status === 'pending' ? '切到店长接单' : '切回宝贝签收') : ''
        });
      });
      const selectedOrder = sheet && sheet.orderId ? orders.find(o => o.id === sheet.orderId) : null;
      const surprise = sheet && sheet.type === 'product' && sheet.surprise;
      const inviteCode = model.binding && model.binding.inviteCode;
      return {
        ...s,
        ...menuView(model, s.category, mood),
        moods: core.moods,
        heroLines: (mood ? mood.title : '宇宙很大，\n先抱一下。').split('\n'),
        moodCaption: mood ? mood.caption : '情绪不限种类，偏爱随时续杯。',
        visibleOrders: orders.filter(o => s.orderFilter === 'all' || (s.orderFilter === 'active' ? ['pending','accepted'].includes(o.status) : o.status === s.orderFilter)),
        total: s.draft.items.reduce((n, p) => n + p.quantity, 0),
        pendingCount: orders.filter(o => o.status === 'pending').length,
        completedCount: orders.filter(o => o.status === 'completed').length,
        togetherDays: core.togetherDays(model.settings.togetherDate),
        selectedOrder, isOwner: model.role === 'owner',
        whenOptions: ['现在就想要','今晚陪我','明天再宠','周末安排','约个时间'],
        notePresets: ['电量只剩 1%，求贴贴。','今日脑袋离线，请代为保管。','想念超标，申请紧急会面。'],
        replyPresets: ['收到，抱抱已进入派送范围。','今晚八点，申请占用你的快乐时间。','已接单，正在偷偷开心。'],
        feedbackPresets: ['已充满电，下次还点你。','快乐到账，五星偏爱。','下次还想和你一起。'],
        sheetTitle: surprise ? '宇宙递来一张小纸条' : (sheet && sheetTitles[sheet.type]) || '',
        isLocal: s.mode === 'local', isUnbound: model.role === 'unbound',
        currentProduct,
        productOptionGroups: currentProduct && currentProduct.optionGroups || [],
        invitation: inviteCode ? inviteCode.slice(0, 5) + '–' + inviteCode.slice(5) : ''
      };
    }
    const emit = () => render(view());
    async function run(fn) {
      if (s.busy) return;
      s.busy = true;
      if (!s.loading) emit();
      try { await fn(); } catch (error) { notify(error.message || '小店打了个盹，再试一次吧'); }
      finally { s.busy = false; emit(); }
    }
    async function reload() { s.model = await repository.load(); s.error = ''; }
    async function actionReminder(notice) {
      if (s.mode !== 'cloud' || !notice || !notice.templateId || notice.active || !options.requestActionNotice) return '';
      try {
        return await options.requestActionNotice(notice.templateId) ? notice.templateId : '';
      } catch (_) {
        notify('本次未能订阅微信提醒，小票照常处理');
        return '';
      }
    }
    const methods = {
      state: () => view(),
      init: () => run(async () => {
        try { await reload(); } catch (e) { s.error = e.message; }
        s.loading = false;
      }),
      refresh: () => run(reload),
      subscribeOrder: () => run(async () => {
        const notice = s.model.orderNotice;
        if (s.mode !== 'cloud' || s.model.role !== 'owner' || !notice || (notice.active && !notice.longTerm)) return;
        const accepted = await options.requestNotice(notice.templateId);
        if (!accepted) return notify('未订阅，可在微信小程序设置中允许通知');
        s.model.orderNotice = await repository.subscribeOrder(notice.templateId);
        notify(notice.longTerm ? '已开启新单提醒' : '下一份心愿会提醒你');
      }),
      openNotice: id => {
        if (s.mode !== 'cloud' || !['guest','owner'].includes(s.model.role) || !s.model.orders.some(o => o.id === id)) return;
        s.screen = 'orders';
        s.orderFilter = 'all';
        methods.openOrder(id);
      },
      navigate: screen => { if (!['menu','orders','shop'].includes(screen)) return; s.screen = screen; s.sheet = null; emit(); },
      category: id => { if (!core.categories.some(c => c.id === id)) return; s.category = id; s.mood = ''; emit(); },
      chooseMood: id => { const mood = core.moods.find(m=>m.id===id); if (!mood) return; s.mood = id; s.category = mood.category; emit(); },
      filter: id => { s.orderFilter = id; emit(); },
      close: () => { if (!s.busy) { s.sheet = null; emit(); } },
      openProduct: id => {
        const p = s.model.catalog.find(p => p.id === id && p.available);
        if (!p) return;
        if (s.model.role === 'owner') return notify('正在查看店长视角；宝贝可以在自己的微信里点单' + (s.mode === 'local' ? '，也可以到小店切换视角' : ''));
        const selections = {};
        (p.optionGroups || []).forEach(group => { selections[group.id] = group.values[0]; });
        s.sheet = { type: 'product', productId: id, option: p.options[0], selections, quantity: 1, customText: '' }; emit();
      },
      randomWish: () => {
        const last = s.sheet && s.sheet.productId;
        let choices = s.model.catalog.filter(p=>p.available&&!p.custom&&p.id!==last);
        if (!choices.length) choices=s.model.catalog.filter(p=>p.available&&!p.custom);
        if (!choices.length) return notify('今天的菜单都在休息，先给店长递个小愿望吧');
        methods.openProduct(choices[Math.floor(Math.random()*choices.length)].id);
        if (s.sheet && s.sheet.type === 'product') { s.sheet.surprise = true; emit(); }
      },
      option: option => { s.sheet.option = option; emit(); },
      selectGroup: (id, value) => {
        if (!s.sheet || s.sheet.type !== 'product') return;
        const p = s.model.catalog.find(p => p.id === s.sheet.productId);
        const group = (p.optionGroups || []).find(group => group.id === id);
        if (!group || !group.values.includes(value)) return;
        s.sheet.selections[id] = value;
        s.sheet.option = p.optionGroups.map(group => s.sheet.selections[group.id]).join(' · ');
        emit();
      },
      quantity: delta => { s.sheet.quantity = Math.min(9, Math.max(1, s.sheet.quantity + Number(delta))); emit(); },
      input: (field, value, shouldRender) => {
        const limit = inputLimits[field];
        const target = field === 'note' || field === 'customWhen' ? s.draft : s.sheet;
        if (!target || typeof limit !== 'number') return;
        target[field] = String(value).slice(0, limit);
        if (target === s.draft) persist();
        if (shouldRender !== false) emit();
        return target[field];
      },
      addProduct: () => {
        const sheet = s.sheet;
        const p = s.model.catalog.find(p => p.id === sheet.productId);
        if (p.custom && !sheet.customText.trim()) return notify('把你的小愿望写下来吧');
        const key = p.id + ':' + sheet.option + ':' + sheet.customText.trim();
        const next = core.clone(s.draft.items);
        const line = next.find(l => l.key === key);
        if (line && line.quantity + sheet.quantity > 9) return notify('这个心愿最多点 9 份哦');
        if (next.reduce((n,p) => n+p.quantity,0) + sheet.quantity > 30) return notify('一张小票最多放 30 份心愿');
        if (line) line.quantity += sheet.quantity;
        else next.push({ key, productId: p.id, name: p.name, icon: p.icon, option: sheet.option, quantity: sheet.quantity, customText: sheet.customText.trim() });
        s.draft.items = next; persist(); s.sheet = null; emit(); notify('已加入你的小心愿 ♡');
      },
      openCart: () => { if (!s.draft.items.length) return notify('先挑一个喜欢的小心愿吧'); s.sheet = { type: 'cart' }; emit(); },
      bumpLine: (key, delta) => {
        const p = s.draft.items.find(p => p.key === key);
        if (!p) return;
        if (Number(delta) > 0 && (p.quantity >= 9 || s.draft.items.reduce((n,p)=>n+p.quantity,0) >= 30)) return notify('这张小票已经装得很满啦');
        p.quantity += Number(delta);
        s.draft.items = s.draft.items.filter(p => p.quantity > 0); persist();
        if (!s.draft.items.length && s.sheet && s.sheet.type === 'cart') s.sheet = null;
        emit();
      },
      checkout: () => {
        if (!s.draft.items.length) return notify('先挑一个喜欢的小心愿吧');
        if (s.model.role === 'unbound') { s.sheet = { type: 'pair', code: '' }; return emit(); }
        if (s.model.role !== 'guest') return notify('请先切换到宝贝视角');
        s.sheet = { type: 'checkout' }; emit();
      },
      when: value => { s.draft.when = value; persist(); emit(); },
      presetNote: value => { s.draft.note = core.clean(value, inputLimits.note); persist(); emit(); },
      presetMessage: (field, value) => {
        if (!s.sheet || s.sheet.type !== 'order' || !['reply', 'feedback'].includes(field)) return;
        s.sheet[field] = core.clean(value, inputLimits[field]);
        emit();
      },
      submit: () => run(async () => {
        let when = s.draft.when;
        if (when === '约个时间') {
          const date = new Date(s.draft.customWhen.replace(' ', 'T'));
          if (!Number.isFinite(date.getTime()) || date.getTime() < Date.now()) throw new Error('选一个未来的时间，再把心愿交给我');
          when = s.draft.customWhen.replace('T', ' ');
        }
        const draft = Object.assign({}, s.draft, { when });
        const reminderId = await actionReminder(s.model.acceptNotice);
        const order = await repository.createOrder(draft, reminderId);
        // The confirmed receipt is authoritative even if the next sync fails.
        s.model.orders = [order, ...s.model.orders.filter(item => item.id !== order.id)];
        s.draft = freshDraft();
        s.sheet = { type: 'success', orderId: order.id };
        s.screen = 'orders';
        if (s.orderFilter !== 'active') s.orderFilter = 'all';
        persist();
      }),
      openOrder: id => { s.sheet = { type: 'order', orderId: id, reply: '', feedback: '' }; emit(); },
      accept: id => run(async () => {
        const reply = s.sheet.reply;
        const reminderId = await actionReminder(s.model.orderNotice);
        const updated = await repository.updateOrder(id, 'accepted', reply, reminderId);
        s.model.orders = s.model.orders.map(order => order.id === id ? updated : order);
        if (reminderId) s.model.orderNotice.active = true;
        s.sheet = null;
        notify('接单啦，记得把偏爱送达 ♡');
      }),
      complete: id => run(async () => { await repository.updateOrder(id, 'completed', s.sheet.feedback); await reload(); s.sheet = null; notify('这份开心，已经收藏好啦 ♡'); }),
      askCancel: id => { s.sheet = { type: 'cancel', orderId: id }; emit(); },
      cancel: id => run(async () => { await repository.updateOrder(id, 'cancelled'); await reload(); s.sheet = null; notify('这次先放下，下次再一起完成'); }),
      switchRole: orderId => run(async () => {
        if (s.mode !== 'local') throw new Error('双人模式按绑定身份使用小店');
        await repository.setRole(s.model.role === 'owner' ? 'guest' : 'owner'); await reload();
        if (orderId) {
          s.sheet = { type: 'order', orderId, reply: '', feedback: '' };
        } else {
          notify(s.model.role === 'owner' ? '现在是店长视角' : '现在是宝贝视角');
        }
      }),
      openSettings: () => { if (s.model.role !== 'owner') return notify('这些交给店长布置，你负责开心就好'); s.sheet = Object.assign({ type: 'settings' }, s.model.settings); emit(); },
      saveSettings: () => run(async () => { await repository.saveSettings(s.sheet); await reload(); s.sheet = null; notify('小店布置好啦'); }),
      openEdit: id => {
        if (s.model.role !== 'owner') return;
        const p = s.model.catalog.find(p => p.id === id) || { id: core.uid('menu'), name: '', description: '', category: 'secret', icon: 'letter', tag: '', options: ['专属心愿'], available: true, custom: false };
        s.sheet = Object.assign({}, p, { type: 'edit', productId: p.id, optionsText: p.options.join(' / ') }); emit();
      },
      saveProduct: () => run(async () => {
        const product = Object.assign({}, s.sheet, { id: s.sheet.productId, options: s.sheet.optionsText.split(/[\/\n、]/).map(o => o.trim()).filter(Boolean) });
        const menu = core.clone(s.model.catalog), index = menu.findIndex(p => p.id === product.id);
        if (index < 0) menu.push(product); else menu[index] = product;
        await repository.saveMenu(menu); await reload(); s.sheet = null; notify('这份心愿已经更新啦');
      }),
      toggleProduct: id => run(async () => { const menu = core.clone(s.model.catalog); const p = menu.find(p => p.id === id); p.available = !p.available; await repository.saveMenu(menu); await reload(); }),
      openPair: () => { s.sheet = { type: 'pair', code: '' }; emit(); },
      createPair: () => run(async () => { s.model = await repository.createPair(); s.sheet = { type: 'pair', code: '' }; }),
      joinPair: () => run(async () => { s.model = await repository.joinPair(s.sheet.code); s.sheet = null; notify('欢迎光临，只属于你们的小店 ♡'); })
    };
    return methods;
  }
  return { create };
}));
