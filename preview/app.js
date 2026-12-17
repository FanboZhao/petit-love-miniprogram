(function () {
  const core = window.LoveCore;
  const root = document.getElementById('app');
  const toast = document.getElementById('toast');
  const art = window.LoveArt;
  const roleButton = document.getElementById('role');
  const resetDialog = document.getElementById('reset-dialog');
  const demoKeys = new Set();
  let temporary = false;
  function useTemporaryStorage() {
    if (temporary) return;
    temporary = true;
    document.getElementById('demo-mode').textContent = '临时体验';
    document.querySelector('.preview-caption').textContent = '浏览器无法保存数据，刷新后本次更改会丢失';
  }
  // Orders and the draft already live in memory. Losing storage must not block checkout.
  const storage = {
    get(key) {
      demoKeys.add(key);
      try { return JSON.parse(localStorage.getItem(key)); }
      catch { useTemporaryStorage(); return null; }
    },
    set(key, value) {
      if (temporary) return;
      try { localStorage.setItem(key, JSON.stringify(value)); }
      catch { useTemporaryStorage(); }
    }
  };
  const repository = core.createLocalRepository(storage);
  const escape = value => String(value === undefined || value === null ? '' : value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const e = escape;
  let toastTimer;
  let currentSheet = '';
  function notify(message) { toast.textContent = message; toast.classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('visible'), 2800); }
  function image(icon, cls, alt) { return `<img class="${cls || ''}" src="../miniprogram/assets/post/${art.images[icon] || art.images.letter}" alt="${e(alt || '心愿插画')}" draggable="false">`; }
  function button(label, action, a, cls, more) { return `<button type="button" class="${cls || ''}" data-action="${action}"${a === undefined ? '' : ` data-a="${e(a)}"`}${more || ''}>${label}</button>`; }
  function field(label, name, value, options) {
    const o = options || {}, id = 'field-' + name;
    return `<label class="field-label" for="${id}">${label}</label>${o.multiline ? `<textarea id="${id}" class="field" data-field="${name}" maxlength="${o.max || 100}" placeholder="${e(o.placeholder || '')}">${e(value)}</textarea>` : `<input id="${id}" class="field" data-field="${name}" type="${o.type || 'text'}" maxlength="${o.max || 24}" value="${e(value)}" placeholder="${e(o.placeholder || '')}"${o.min ? ` min="${e(o.min)}"` : ''}>`}`;
  }
  const symbols = { all: '✧', cuddle: '♡', play: '⌘', company: '♧', date: '✿', secret: '☆' };
  function menu(v) {
    const s = v.model.settings;
    return `<div class="page-content">
      <div class="brand-row"><div><div class="brand-kicker">OUR LITTLE UNIVERSE</div><div class="brand-title">${e(s.shopName)}<span class="brand-spark">✧</span></div><div class="brand-subtitle">欢迎光临，${e(s.nickname)}的专属小店 ♡</div></div>${button(image('kiss','','打开双人小宇宙'),'navigate','shop','avatar-button',' aria-label="打开双人小宇宙"')}</div>
      <div class="hero"><div class="hero-copy"><div class="hero-eyebrow">今日情绪 · 允许不太正经</div><div class="hero-title">${v.heroLines.map(e).join('<br>')}</div>${v.recommendation ? button(`${e(v.recommendation.name)} <span aria-hidden="true">↗</span>`, 'openProduct', v.recommendation.id, 'hero-link') : ''}</div>${image('hero','hero-art','给你今天的偏爱')}</div>
      <div class="notice"><span class="notice-heart">♡</span><span class="notice-text">${e(s.notice)}</span></div>
      <div class="mood-picker"><div class="mood-heading">今天，${e(s.nickname)}是什么形态？</div><div class="mood-options" role="group" aria-label="今日状态">${v.moods.map(m=>button(e(m.label),'chooseMood',m.id,'mood-option'+(v.mood===m.id?' active':''),` aria-pressed="${v.mood===m.id}"`)).join('')}</div><div class="mood-caption" aria-live="polite">${e(v.moodCaption)}</div></div>
      <div class="menu-heading"><span class="section-title">今日偏爱</span><span class="section-subtitle">${v.availableCount} 种小心愿</span><span class="heading-line"></span>${button('随便宠我一下 ↝','randomWish',undefined,'surprise-button')}</div>
      <div class="menu-area"><nav class="categories" aria-label="心愿分类">${v.categories.map(c => button(`<span class="category-symbol" aria-hidden="true">${symbols[c.id]}</span><span>${c.name}<span class="category-count">${c.count}</span></span>`, 'category', c.id, 'category-button' + (v.category === c.id ? ' active' : ''), ` aria-pressed="${v.category === c.id}"`)).join('')}</nav>
        <div class="products"><div class="products-caption">${e(v.categoryLabel)}</div>${v.products.map(p => `<article class="product"><div class="product-image ${p.category}">${image(p.icon,'',p.name)}</div><div class="product-info"><div class="product-name">${e(p.name)}</div>${p.tag ? `<span class="product-tag">${e(p.tag)}</span>` : ''}<div class="product-description">${e(p.description)}</div><div class="product-bottom"><span class="heart-caption">♡ 专属偏爱</span>${button('+','openProduct',p.id,'add-button',` aria-label="选择${e(p.name)}"`)}</div></div></article>`).join('')}${!v.products.length ? '<div class="empty-subtitle">这一区暂时休息，看看别的小心愿吧。</div>' : ''}<div class="menu-footer">心愿不止这些，偏爱一直在线 ♡</div></div>
      </div></div>`;
  }
  function orders(v) {
    const filters = [['all','全部偏爱'],['active','正在发生'],['completed','已收好'],['cancelled','下次再约']];
    return `<div class="page-content"><div class="row-between"><div class="page-heading">偏爱存档</div>${button('刷新 ↻','refresh',undefined,'text-button',v.busy?' disabled':'')}</div><div class="page-subheading">${v.isOwner ? '来信已经到站，等你认真接住。' : '这里不存大事，存每一次「我在」。'}</div><div class="filter-row" aria-label="筛选订单">${filters.map(([id,label]) => button(label,'filter',id,'filter'+(v.orderFilter === id ? ' active':''),` aria-pressed="${v.orderFilter === id}"`)).join('')}</div>${v.visibleOrders.length ? v.visibleOrders.map(o => `<article class="order-card"><div class="order-top"><span class="order-number">LOVE NOTE · ${e(o.number)}</span><span class="status ${o.status}">${o.statusLabel}</span></div><div class="order-summary">${image(o.items[0].icon,'order-art',o.firstName)}<div><div class="order-name">${e(o.firstName)}${o.total > 1 ? ` 等 ${o.total} 份心愿` : ''}</div><div class="order-meta">${e(o.when)}<br>${o.dateLabel}</div></div></div>${o.reply ? `<div class="order-reply">店长说：${e(o.reply)}</div>` : ''}${o.feedback ? `<div class="order-reply">宝贝说：${e(o.feedback)}</div>` : ''}<div class="row-between spaced">${o.switchLabel ? button(o.switchLabel + ' →','switchRole',o.id,'role-action',v.busy?' disabled':'') : '<span class="order-meta">♡ 这份偏爱，有人认真回应</span>'}${button(o.canAccept ? '去接单 →' : o.canComplete ? '确认开心 →' : '看看小票 →','openOrder',o.id,'text-button')}</div></article>`).join('') : `<div class="empty">${image('letter','empty-art','小猫在等你的小心愿')}<div class="empty-title">${v.orderFilter === 'all' ? '第一封来信，等你乱写' : '这一格快乐还在路上'}</div><div class="empty-subtitle">${v.orderFilter === 'all' ? '抱抱可以点，废话也可以。<br>从一件很小、很想和你一起的事开始。' : '下一份开心，会在合适的时候出现。'}</div>${button('去挑一个小心愿','navigate','menu','secondary')}</div>`}</div>`;
  }
  function shop(v) {
    const s = v.model.settings;
    return `<div class="page-content"><div class="page-heading">双人小宇宙</div><div class="page-subheading">宇宙再大，也只给你留座。</div><div class="shop-card"><div class="shop-label">TWO HUMANS · ONE LITTLE UNIVERSE</div><div class="shop-names">${e(s.nickname)} <span style="color:#bd8d7e">♡</span> ${e(s.ownerName)}</div><div class="shop-detail">${v.togetherDays ? `一起走过的第 ${v.togetherDays} 天` : '你负责做你，我负责偏爱你。'}</div>${image('hero','','小猫的小店')}</div><div class="stats"><div class="stat"><div class="stat-value">${v.model.orders.length}</div><div class="stat-label">寄出的心愿</div></div><div class="stat"><div class="stat-value">${v.completedCount}</div><div class="stat-label">快乐签收</div></div><div class="stat"><div class="stat-value">${v.model.catalog.filter(p=>p.available).length}</div><div class="stat-label">在售偏爱</div></div></div>
      ${button(`<div><div class="setting-title">${v.isOwner ? '布置我们的小店' : '小店里的两个人'}</div><div class="setting-detail">${v.isOwner ? '修改店名、昵称、相恋日期和今日推荐' : '店长：'+e(s.ownerName)+' · 专属顾客：'+e(s.nickname)}</div></div><span class="chevron">›</span>`,'openSettings',undefined,'setting-row')}
      ${button(`<div><div class="setting-title">${v.isLocal ? '切换体验视角' : '两个人的专属绑定'}</div><div class="setting-detail">${v.isLocal ? '当前：'+(v.isOwner?'店长':'宝贝')+' · 点击切换，体验完整点单流程' : v.model.binding && v.model.binding.paired ? '已经绑定，只对你们开放' : '邀请对方，一起开启小店'}</div></div><span class="chevron">›</span>`,v.isLocal?'switchRole':'openPair',undefined,'setting-row')}
      <div class="mode-note">
        <span>${temporary ? '临时体验，刷新后本次更改会丢失。' : '数据仅保存在这个浏览器里，不会发送给对方。'}</span>
        ${button('重置体验','resetDemo',undefined,'text-button')}
      </div>
      ${v.isOwner ? `<div class="manage-header"><span class="section-title">给偏爱上新</span>${button('+ 写一道新心愿','openEdit','','text-button')}</div>${v.model.catalog.map(p=>`<div class="manage-item">${image(p.icon,'manage-image',p.name)}<div class="manage-name">${e(p.name)}${!p.available?'<div class="setting-detail">暂时休息中</div>':''}</div>${button('编辑','openEdit',p.id,'mini-button')}${button(p.available?'休息':'上架','toggleProduct',p.id,'mini-button'+(!p.available?' muted':''))}</div>`).join('')}` : ''}
      </div>`;
  }
  function receipt(v, order) {
    return `<div class="receipt"><div class="receipt-brand">${e(v.model.settings.nickname)}的偏爱来信</div><div class="receipt-kicker">A LITTLE LOVE NOTE · ${e(order.number)}</div><div class="receipt-divider"></div>${order.items.map(p=>`<div class="receipt-line"><span>${e(p.name)}<br><span class="receipt-muted">${e(p.option)}${p.customText?'<br>'+e(p.customText):''}</span></span><span>× ${p.quantity}</span></div>`).join('')}<div class="receipt-divider"></div><div class="receipt-line"><span class="receipt-label">时间</span><span class="receipt-value">${e(order.when)}</span></div>${order.note?`<div class="receipt-line"><span class="receipt-label">悄悄话</span><span class="receipt-value receipt-note">${e(order.note)}</span></div>`:''}<div class="receipt-line"><span class="receipt-label">状态</span><span class="receipt-value">${e(order.statusLabel || core.statuses[order.status])}</span></div><div class="receipt-divider"></div><div class="receipt-bottom">♡ 合计 ${order.total} 份专属偏爱<br>认真陪你这件事，今天也算数。</div><div class="barcode" aria-hidden="true">${Array.from({length:37},(_,i)=>`<span class="barcode-bar ${i%3===0?'wide':''}"></span>`).join('')}</div><div class="receipt-kicker">ONLY FOR YOU · ${e(order.dateLabel || core.formatDate(order.createdAt))}</div></div>`;
  }
  function sheet(v) {
    const s = v.sheet;
    if (!s) return '';
    const disabled = v.busy ? ' disabled' : '';
    let title = '', body = '', footer = '';
    if (s.type === 'product') {
      const p = v.currentProduct;
      title = v.sheetTitle;
      const grouped = p.optionGroups && p.optionGroups.length;
      const choices = grouped ? p.optionGroups.map(group => `<div class="field-label">${e(group.label)}</div><div class="option-row" role="group" aria-label="${e(group.label)}">${group.values.map(value => button(e(value),'selectGroup',group.id,'option'+(s.selections[group.id]===value?' selected':''),` data-b="${e(value)}" aria-pressed="${s.selections[group.id]===value}"`)).join('')}</div>`).join('') : `<div class="field-label">今天想怎么被偏爱？</div><div class="option-row">${p.options.map(o=>button(e(o),'option',o,'option'+(s.option===o?' selected':''),` aria-pressed="${s.option===o}"`)).join('')}</div>`;
      body = `<div class="sheet-product">${image(p.icon,'sheet-product-art',p.name)}<div><div class="product-name">${e(p.name)}</div><div class="product-description">${e(p.description)}</div><div class="heart-caption spaced">♡ 给你的一点偏爱</div></div></div>${choices}${p.custom?field('想和我一起做什么？','customText',s.customText,{multiline:true,max:100,placeholder:'比如：周末一起去看海。'}):''}${grouped ? '' : `<div class="quantity-row"><span class="field-label" style="margin:0">想要几份偏爱？</span><div class="stepper">${button('−','quantity','-1','step-button',' aria-label="减少数量"')}<span aria-live="polite">${s.quantity}</span>${button('+','quantity','1','step-button',' aria-label="增加数量"')}</div></div>`}`;
      footer = (s.surprise ? button('不急，再抽一个 ↻','randomWish',undefined,'text-button full') : '') + button('这份偏爱，我要了 ♡','addProduct',undefined,'primary full');
    } else if (s.type === 'cart') {
      title = '挑好的小心愿';
      body = v.draft.items.map(p=>`<div class="cart-line">${image(p.icon,'cart-line-art',p.name)}<div class="cart-line-info"><div class="cart-line-name">${e(p.name)}</div><div class="cart-line-option">${e(p.option)}${p.customText?'<br>'+e(p.customText):''}</div></div><div class="stepper">${button('−','bumpLine',p.key,'step-button',` data-b="-1" aria-label="减少${e(p.name)}"`)}<span>${p.quantity}</span>${button('+','bumpLine',p.key,'step-button',` data-b="1" aria-label="增加${e(p.name)}"`)}</div></div>`).join('');
      footer = button(`就要这些啦 · ${v.total} 份 ♡`,'checkout',undefined,'primary full');
    } else if (s.type === 'checkout') {
      title = '把心愿交给我';
      body = `<div class="muted-copy">${v.total} 份偏爱已装好。选个时间，让快乐来敲门。</div><div class="field-label">偏爱什么时候到？</div><div class="option-row">${v.whenOptions.map(w=>button(w,'when',w,'option'+(v.draft.when===w?' selected':''),` aria-pressed="${v.draft.when===w}"`)).join('')}</div>${v.draft.when==='约个时间'?field('选一个见面的时间','customWhen',v.draft.customWhen,{type:'datetime-local'}):''}${field('夹带一句悄悄话','note',v.draft.note,{multiline:true,max:200,placeholder:'电量只剩 1%，求抱抱支援。'})}<div class="preset-row" aria-label="悄悄话灵感">${v.notePresets.map(p=>button(e(p),'presetNote',p,'preset-button')).join('')}</div><div class="field-hint">选一句当开头，剩下的慢慢说。</div><div class="receipt-divider"></div>${v.draft.items.map(p=>`<div class="receipt-line"><span>${e(p.name)}<br><span class="receipt-muted">${e(p.option)}</span></span><span>× ${p.quantity}</span></div>`).join('')}`;
      footer = button(v.busy?'正在投递来信…':'寄出这份偏爱 ♡','submit',undefined,'primary full',disabled);
    } else if (s.type === 'success' && v.selectedOrder) {
      title = '来信已经投递';
      body = `<div class="success-icon">♡</div><div class="success-heading">宇宙收到你的信啦</div><div class="success-subheading">小小愿望已经出发，<br>下一站，是一个认真回应你的人。</div>${receipt(v,v.selectedOrder)}`;
      const order = v.selectedOrder;
      footer = order.switchLabel
        ? button(order.switchLabel + ' →','switchRole',order.id,'primary full',disabled) +
          button('收好这封偏爱来信','close',undefined,'text-button full',disabled)
        : button('收好这封偏爱来信','close',undefined,'primary full');
    } else if (s.type === 'order' && v.selectedOrder) {
      const o = v.selectedOrder; title = '专属心愿小票'; body = receipt(v,o);
      if (o.reply) body += `<div class="order-reply">店长说：${e(o.reply)}</div>`;
      if (o.feedback) body += `<div class="order-reply">宝贝说：${e(o.feedback)}</div>`;
      if (o.canAccept) { body += field('给这封来信一个回应','reply',s.reply,{multiline:true,max:100,placeholder:'收到，抱抱已进入派送范围。'})+`<div class="preset-row">${v.replyPresets.map(p=>button(e(p),'presetMessage','reply','preset-button',` data-b="${e(p)}"`)).join('')}</div>`; footer = button(v.busy?'正在回复…':'收到，偏爱开始派送 ♡','accept',o.id,'primary full',disabled); }
      if (o.canComplete) { body += field('签收时的小心情（选填）','feedback',s.feedback,{multiline:true,max:100,placeholder:'已充满电，下次还点你。'})+`<div class="preset-row">${v.feedbackPresets.map(p=>button(e(p),'presetMessage','feedback','preset-button',` data-b="${e(p)}"`)).join('')}</div>`; footer = button(v.busy?'正在收藏…':'这份快乐，签收啦 ♡','complete',o.id,'primary full',disabled); }
      if (o.canCancel) footer += button('这次先放下，改天再约','askCancel',o.id,'text-button full',disabled);
    } else if (s.type === 'cancel') {
      title = '这次先放下？'; body = '<div class="muted-copy">取消后，小票会留在记录里。<br>等合适的时候，再一起完成。</div>';
      footer = `<div class="button-row">${button('再想想','openOrder',s.orderId,'secondary',disabled)}${button(v.busy?'正在收好…':'确认取消','cancel',s.orderId,'primary',disabled)}</div>`;
    } else if (s.type === 'settings') {
      title = '布置我们的小店';
      body = field('小店的名字','shopName',s.shopName) + field('怎么称呼对方','nickname',s.nickname) + field('店长的称呼','ownerName',s.ownerName) + field('小店公告','notice',s.notice,{max:60}) + field('相恋日期（选填）','togetherDate',s.togetherDate,{type:'date'}) + `<label class="field-label" for="field-recommendationId">今日推荐</label><select class="field" id="field-recommendationId" data-field="recommendationId">${v.model.catalog.filter(p=>p.available).map(p=>`<option value="${p.id}" ${p.id===s.recommendationId?'selected':''}>${e(p.name)}</option>`).join('')}</select>`;
      footer = button(v.busy?'正在布置…':'保存小店的样子','saveSettings',undefined,'primary full',disabled);
    } else if (s.type === 'edit') {
      title = '编辑这份小心愿';
      const specs = s.optionGroups && s.optionGroups.length ? s.optionGroups.map(group=>`<div class="field-label">${e(group.label)}</div><div class="muted-copy">${group.values.map(e).join(' / ')}</div>`).join('') : field('可选规格，用 / 分开','optionsText',s.optionsText,{max:160});
      body = field('心愿名称','name',s.name) + field('一句小描述','description',s.description,{max:60}) + specs + `<label class="field-label" for="field-category">放在哪个专区？</label><select class="field" id="field-category" data-field="category">${v.categories.filter(c=>c.id!=='all').map(c=>`<option value="${c.id}" ${c.id===s.category?'selected':''}>${c.name}</option>`).join('')}</select>`;
      footer = button(v.busy?'正在保存…':'保存这份心愿 ♡','saveProduct',undefined,'primary full',disabled);
    } else if (s.type === 'pair') {
      title = '两个人的小店';
      body = `<div class="empty" style="padding:0 0 10px">${image('hero','empty-art','小猫等你来小店')}</div><div class="muted-copy">${v.isLocal?'当前是本机体验。配置微信云开发后，店长创建小店，把邀请码交给另一半，两部手机就能共享心愿。':'店长先创建小店，另一半输入邀请码加入。'}</div>`;
      footer = button('知道啦','close',undefined,'primary full');
    }
    title = v.sheetTitle || title;
    return `<div class="overlay"><button type="button" class="overlay-dismiss" data-action="close" tabindex="-1" aria-hidden="true"></button><section class="sheet" role="dialog" aria-modal="true" aria-label="${e(title)}"><div class="sheet-handle"></div><div class="sheet-header"><h2 class="sheet-title" style="margin:0;font-weight:500">${title}</h2>${button('×','close',undefined,'close-button',' aria-label="关闭弹窗"'+disabled)}</div><div class="sheet-scroll">${body}</div>${footer?`<div class="sheet-footer">${footer}</div>`:''}</section></div>`;
  }
  function render(v) {
    roleButton.textContent = (v.isOwner ? '店长' : '宝贝') + ' ⇄';
    roleButton.setAttribute('aria-label', v.isOwner ? '当前为店长，切换到宝贝视角' : '当前为宝贝，切换到店长视角');
    roleButton.disabled = v.loading || v.busy || !!v.sheet;
    const focusedButton = document.activeElement?.closest('.sheet button');
    const previousScroll = root.querySelector('.content')?.scrollTop || 0;
    const previousScreen = root.dataset.screen;
    const previousSheetScroll = root.querySelector('.sheet-scroll')?.scrollTop || 0;
    if (v.sheet && currentSheet !== v.sheet.type) toast.classList.remove('visible');
    root.dataset.screen = v.screen;
    const inert = v.sheet ? ' inert' : '';
    root.innerHTML = `<div class="content"${inert}>${v.loading?'<div class="loading">正在打开你们的小店…</div>':v.error?`<div class="error-panel">${e(v.error)}${button('再试一次','init',undefined,'text-button full')}</div>`:v.screen==='menu'?menu(v):v.screen==='orders'?orders(v):shop(v)}</div>${v.screen==='menu'&&!v.loading?`<div class="cart-dock"${inert}><span class="cart-heart">♡</span>${button(`<div class="cart-title">${v.total?`已经挑好 ${v.total} 份偏爱`:'今日偏爱尚未装袋'}</div><div class="cart-hint">${v.total?'点这里看看，再写一句悄悄话':'随便点，这里没有标准答案'}</div>`,'openCart',undefined,'cart-summary')}${button('打包偏爱 →','checkout',undefined,'primary small',v.total?'':' disabled')}</div>`:''}<nav class="tabbar" aria-label="主要导航"${inert}>${[['menu','♡','点一点'],['orders','▤','偏爱存档'],['shop','⌂','小宇宙']].map(([id,icon,label])=>button(`<span class="tab-symbol" aria-hidden="true">${icon}</span><span class="tab-label">${label}${id==='orders'&&v.pendingCount?'<span class="tab-dot"></span>':''}</span>`,'navigate',id,'tab'+(v.screen===id?' active':''),` aria-current="${v.screen===id?'page':'false'}"`)).join('')}</nav>${sheet(v)}`;
    root.querySelector('.content').scrollTop = previousScreen === v.screen ? previousScroll : 0;
    if (root.querySelector('.sheet-scroll') && currentSheet === v.sheet?.type) root.querySelector('.sheet-scroll').scrollTop = previousSheetScroll;
    if (v.sheet) {
      // Rendering replaces the controls. Keep Tab and Escape inside the current dialog.
      const sameAction = button => ['action', 'a', 'b'].every(key => button.dataset[key] === focusedButton.dataset[key]);
      const replacement = currentSheet === v.sheet.type && focusedButton &&
        [...root.querySelectorAll('.sheet button:not(:disabled)')].find(sameAction);
      (replacement || root.querySelector('.sheet .close-button'))?.focus({ preventScroll: true });
    }
    currentSheet = v.sheet?.type || '';
  }
  const controller = window.loveApp = window.LovePresenter.create(repository,render,notify,{storage,mode:'local'});
  roleButton.addEventListener('click', () => controller.switchRole());
  resetDialog.addEventListener('close', () => {
    if (resetDialog.returnValue !== 'reset') return;
    try {
      for (const key of demoKeys) localStorage.removeItem(key);
    } catch {
      if (!temporary) return notify('无法清除本机数据，请检查浏览器设置');
    }
    window.location.reload();
  });
  root.addEventListener('click', event => {
    const target = event.target.closest('[data-action]');
    if (!target || target.disabled) return;
    const action = target.dataset.action;
    if (action === 'resetDemo') {
      toast.classList.remove('visible');
      resetDialog.returnValue = '';
      resetDialog.showModal();
      return;
    }
    if (typeof controller[action] === 'function') controller[action](target.dataset.a,target.dataset.b);
  });
  root.addEventListener('input', event => { if (event.target.dataset.field) controller.input(event.target.dataset.field,event.target.value,false); });
  root.addEventListener('change', event => { if (event.target.dataset.field) controller.input(event.target.dataset.field,event.target.value,false); });
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape') controller.close();
    if (event.key === 'Tab' && root.querySelector('.sheet')) {
      const elements = [...root.querySelectorAll('.sheet button:not(:disabled), .sheet input, .sheet textarea, .sheet select')];
      const first = elements[0], last = elements[elements.length-1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
  });
  controller.init();
}());
