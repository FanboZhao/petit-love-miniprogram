(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.LoveCore = api;
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const categories = [
    { id: 'all', name: '全部偏爱', icon: 'sparkles' },
    { id: 'cuddle', name: '贴贴充电', icon: 'heart' },
    { id: 'play', name: '游戏搭子', icon: 'game' },
    { id: 'company', name: '精神续杯', icon: 'cup' },
    { id: 'date', name: '出逃计划', icon: 'flower' },
    { id: 'secret', name: '脑洞特供', icon: 'star' }
  ];
  const moods = [
    { id: 'clingy', label: '想贴贴', symbol: '♡', category: 'cuddle', title: '今日电量告急，\n靠近你就开机。', caption: '贴贴申请已递交，等一个人形充电器。' },
    { id: 'gaming', label: '想开黑', symbol: '⌘', category: 'play', title: '峡谷这么大，\n还是想跟着你。', caption: '技术可以讨论，偏爱已经锁定。' },
    { id: 'tired', label: '脑袋离线', symbol: '☁', category: 'company', title: '脑袋先寄存，\n今天由你哄。', caption: '不必句句有回应，陪着就很够用。' },
    { id: 'outside', label: '想出逃', symbol: '✿', category: 'date', title: '今天的路线：\n从你到快乐。', caption: '目的地随便，同行人必须是你。' },
    { id: 'silly', label: '想整点活', symbol: '✧', category: 'secret', title: '正经暂停，\n可爱照常营业。', caption: '可以没什么用，但一定要一起开心。' }
  ];
  const catalogRevision = 3;
  const gameOptionGroups = [
    { id: 'team', label: '组队方式', values: ['两个人玩', '五排'] },
    { id: 'rounds', label: '局数', values: ['玩几局', '玩到上分为止'] }
  ];
  function groupedOptions(groups) {
    return groups.reduce(function (combinations, group) {
      return combinations.reduce(function (all, prefix) {
        return all.concat(group.values.map(function (value) { return prefix ? prefix + ' · ' + value : value; }));
      }, []);
    }, ['']);
  }
  const catalog = [
    { id: 'hug', category: 'cuddle', name: '抱抱充电站', description: '人类电量不足，申请贴贴续命。', icon: 'hug', tag: '店长推荐', options: ['轻轻抱一下', '抱紧一点', '多抱一会儿', '背后突然贴贴', '抱到烦恼掉线', '赖着不松手'] },
    { id: 'kiss', category: 'cuddle', name: '亲亲补给包', description: '今日糖分，由你负责投递。', icon: 'kiss', tag: '甜度自选', options: ['额头亲亲', '脸颊亲亲', '亲一下', '鼻尖碰个头', '出门前盖个章', '睡前补一份喜欢'] },
    { id: 'head', category: 'cuddle', name: '脑袋摸摸售后', description: '脑袋已经很努力了，奖励它。', icon: 'hug', tag: '摸摸就好', options: ['摸摸头', '揉揉小脑袋', '帮我顺顺毛', '边摸边夸', '靠在你肩上', '今日委屈清零'] },
    { id: 'hand', category: 'cuddle', name: '爪爪暂存处', description: '这只手先放你那里，晚点再取。', icon: 'kiss', tag: '', options: ['十指紧扣', '牵着散步', '冬日暖手', '勾勾小指', '坐着也要牵', '把手塞进你口袋'] },
    { id: 'lean', category: 'cuddle', name: '人形靠枕租借', description: '暂停直立行走，允许原地黏人。', icon: 'cup', tag: '柔软上线', options: ['借个肩膀', '靠着发呆', '窝着看剧', '抱着听歌', '一起晒太阳', '并排什么也不干'] },
    { id: 'nap', category: 'cuddle', name: '小猫午睡结界', description: '世界请小声，我们正在回血。', icon: 'movie', tag: '', options: ['陪我眯一会儿', '帮我盖好被子', '拍拍背就好', '醒来要看见你', '睡前说两句', '一起赖五分钟'] },
    { id: 'game', category: 'play', name: '今晚一起上分', description: '输赢随缘，陪你认真。', icon: 'game', tag: '默契组队', optionGroups: gameOptionGroups, options: groupedOptions(gameOptionGroups) },
    { id: 'arcade', category: 'play', name: '快乐乱玩研究所', description: '暂时不卷技术，先研究怎么乐。', icon: 'game', tag: '轻松局', options: ['来点休闲小游戏', '双人闯关', '你画我猜', '找个新游戏', '一起当萌新', '互相围观操作'] },
    { id: 'cheer', category: 'play', name: '专属气氛组', description: '操作尚待提升，掌声已经就位。', icon: 'star', tag: '', options: ['赢了使劲夸', '输了摸摸头', '精彩操作请录屏', '语音陪着打', '赛后一起复盘', '纯享快乐不复盘'] },
    { id: 'backseat', category: 'play', name: '电子副驾驶', description: '不一定会玩，但一定会陪。', icon: 'movie', tag: '', options: ['看你打游戏', '陪我跑地图', '一起捏个角色', '云养一只电子猫', '剧情一起选', '帮我挑个皮肤搭配'] },
    { id: 'movie', category: 'company', name: '沙发电影院', description: '银幕归电影，肩膀归你。', icon: 'movie', tag: '沙发限定', options: ['看一部电影', '追两集剧', '一起看综艺', '重看老电影', '看点搞笑视频', '一起吐槽剧情'] },
    { id: 'listen', category: 'company', name: '专属树洞', description: '废话也算正经事，我都想听。', icon: 'cup', tag: '情绪可寄存', options: ['听我碎碎念', '安静陪着我', '哄我开心', '先听我讲完', '陪我吐槽一下', '今天先不讲道理'] },
    { id: 'praise', category: 'company', name: '今日份夸夸', description: '你的可爱，值得全文背诵。', icon: 'star', tag: '偏爱直给', options: ['夸夸今天的我', '写一段小作文', '给我说晚安', '夸夸我的新造型', '认真说一个优点', '来点离谱彩虹屁'] },
    { id: 'call', category: 'company', name: '想念信号塔', description: '信号已满格，等你那声喂。', icon: 'letter', tag: '', options: ['打个小电话', '视频见一面', '睡前聊一会儿', '给我发条语音', '分享今天的小事', '陪我走回家'] },
    { id: 'sleep', category: 'company', name: '月亮哄睡处', description: '烦恼明天营业，今晚先睡好。', icon: 'movie', tag: '晚安加班中', options: ['讲个睡前故事', '给我唱两句', '说一句晚安', '轻声陪着我', '分享一首睡前歌', '帮我把烦恼存到明天'] },
    { id: 'focus', category: 'company', name: '并排发光工位', description: '你做你的事，我在旁边喜欢你。', icon: 'cup', tag: '', options: ['一起学习半小时', '各忙各的也陪着', '提醒我喝水', '陪我收拾房间', '一起完成一个小目标', '休息时一起放空'] },
    { id: 'walk', category: 'date', name: '牵手去散步', description: '导航随便开，手记得牵好。', icon: 'flower', tag: '人类放风', options: ['饭后走一走', '一起看日落', '周末慢慢逛', '河边吹吹风', '找条没走过的路', '走到想回家为止'] },
    { id: 'food', category: 'date', name: '一起吃好吃的', description: '胃有两个，一个装饭，一个装和你。', icon: 'cake', tag: '快乐有热量', options: ['奶茶约会', '吃一顿大餐', '一起做饭', '找一家没吃过的小店', '一起吃顿早餐', '甜品各尝一口'] },
    { id: 'photo', category: 'date', name: '两个人的观察日记', description: '今天也想，把你的可爱存档。', icon: 'flower', tag: '', options: ['拍一张合照', '当我的专属摄影师', '交换今日随手拍', '一起拍大头贴', '录一段无聊小视频', '翻翻以前的合照'] },
    { id: 'market', category: 'date', name: '无目的地闲逛', description: '可以买不到东西，但要逛到开心。', icon: 'cake', tag: '', options: ['逛逛超市', '书店坐一会儿', '一起看花花', '去小摊找点好吃的', '挑一件奇怪小东西', '陪我试试新穿搭'] },
    { id: 'escape', category: 'date', name: '周末出逃许可证', description: '批准暂时离开日常，带上我。', icon: 'flower', tag: '小小远行', options: ['去公园躺一会儿', '找一家咖啡店', '看一场电影', '一起看场展', '找个地方看星星', '策划一次短途出走'] },
    { id: 'late-snack', category: 'date', name: '深夜快乐补给', description: '夜还没睡，我们先去快乐一下。', icon: 'cake', tag: '', options: ['一起吃点夜宵', '去便利店寻宝', '买个冰淇淋', '路边坐着聊聊天', '分享一包零食', '只散步不加餐'] },
    { id: 'wish', category: 'secret', name: '藏在心里的愿望', description: '你负责大胆写，我负责认真看。', icon: 'letter', tag: '由你定义', options: ['我有一个小愿望', '今天想任性一下', '想试一件新鲜事', '有句悄悄话', '想补一个小遗憾', '我来临时出题'], custom: true },
    { id: 'cat', category: 'secret', name: '今日咪化申请', description: '人先不当了，批准做一会儿小猫。', icon: 'hug', tag: '可爱合法', options: ['只想被摸摸头', '陪我一起喵一下', '给我起个猫猫外号', '一起发猫猫表情', '当一会儿黏人精', '窝着拒绝营业'] },
    { id: 'brain', category: 'secret', name: '脑袋寄存处', description: '脑子有点挤，借你那里放一放。', icon: 'cup', tag: '暂离地球', options: ['帮我选今晚吃什么', '陪我发呆五分钟', '听我讲一个怪想法', '一起讨论无用问题', '别问，先抱一下', '帮我给烦恼起个外号'] },
    { id: 'silly', category: 'secret', name: '无用但快乐事务所', description: '这件事没什么用，但我们会很开心。', icon: 'star', tag: '正经暂停', options: ['交换一个烂梗', '来场表情包大战', '学一个奇怪的声音', '互相起离谱外号', '一起编个小故事', '给今天取个奇怪标题'] },
    { id: 'luck', category: 'secret', name: '好运分你一半', description: '坏情绪请绕行，偏爱正在靠站。', icon: 'star', tag: '', options: ['给我一句加油', '做一个好运仪式', '给明天写句祝福', '一起许个小愿望', '说件最近的小幸运', '把今天的坏运气吹走'] },
    { id: 'do-nothing', category: 'secret', name: '一起虚度许可证', description: '今天不必很厉害，在一起就好。', icon: 'movie', tag: '允许躺平', options: ['安静待在一起', '一起听同一首歌', '望着天花板聊天', '原地晒太阳', '躺着聊些没用的', '什么安排都不要'] }
  ].map(function (p) { return Object.assign({ available: true }, p); });
  const settings = { shopName: '偏爱来信', nickname: '宝贝', ownerName: '店长', notice: '小店不大，偏爱都给你。', togetherDate: '', recommendationId: 'hug' };
  const statuses = { pending: '等店长接住', accepted: '偏爱配送中', completed: '快乐已签收', cancelled: '改天再约' };
  const clone = function (v) { return JSON.parse(JSON.stringify(v)); };
  function uid(prefix) { return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10); }
  function clean(value, max, fallback) { return typeof value === 'string' ? value.trim().slice(0, max) : (fallback || ''); }
  function initialState() { return { version: 1, settingsRevision: 2, menuRevision: catalogRevision, catalog: clone(catalog), orders: [], settings: clone(settings), role: 'guest', binding: null }; }
  function upgradeCatalog(items, revision) {
    if (revision === catalogRevision) return clone(items);
    const legacyDescriptions = {
      hug: '把今天的小疲惫，都交给我。', kiss: '一份甜度刚刚好的喜欢。', movie: '你选电影，我准备零食。',
      listen: '慢慢说，我一直在听。', praise: '发现你可爱的第 1001 个理由。', walk: '没有目的地，也想和你一起。',
      food: '想和你分享每一口开心。', wish: '菜单之外，也想认真听你说。'
    };
    const legacyOptions = { hug: ['轻轻抱一下','抱紧一点','多抱一会儿'], kiss: ['额头亲亲','脸颊亲亲','亲一下'], movie: ['看一部电影','追两集剧','一起看综艺'], listen: ['听我碎碎念','安静陪着我','哄我开心'], praise: ['夸夸今天的我','写一段小作文','给我说晚安'], walk: ['饭后走一走','一起看日落','周末慢慢逛'], food: ['奶茶约会','吃一顿大餐','一起做饭'], wish: ['我有一个小愿望'] };
    const next = items.map(function (p) {
      const bundled = catalog.find(function (item) { return item.id === p.id; });
      if (!bundled) return clone(p);
      const updated = clone(p);
      if (p.id === 'game' && (!revision || revision < 2)) {
        updated.optionGroups = clone(gameOptionGroups); updated.options = groupedOptions(gameOptionGroups);
        if (updated.tag === '快乐双排') updated.tag = '默契组队';
      }
      if (legacyDescriptions[p.id] === p.description) updated.description = bundled.description;
      if (legacyOptions[p.id] && JSON.stringify(p.options) === JSON.stringify(legacyOptions[p.id]) && !p.optionGroups) updated.options = clone(bundled.options);
      if (!p.tag) updated.tag = bundled.tag;
      return updated;
    });
    catalog.forEach(function (p) { if (next.length < 40 && !next.some(function (item) { return item.id === p.id; })) next.push(clone(p)); });
    return next;
  }
  function validateMenu(items) {
    if (!Array.isArray(items) || !items.length || items.length > 40) throw new Error('菜单需要 1–40 个项目');
    const ids = new Set();
    return items.map(function (p) {
      if (!p || !/^[a-zA-Z0-9_-]{1,80}$/.test(p.id) || ids.has(p.id)) throw new Error('菜单项目编号有误');
      ids.add(p.id);
      const name = clean(p.name, 24);
      const optionGroups = Array.isArray(p.optionGroups) ? p.optionGroups.map(function (group) {
        if (!group || !/^[a-zA-Z0-9_-]{1,24}$/.test(group.id) || !clean(group.label, 24) || !Array.isArray(group.values)) throw new Error('请填写完整的分组规格');
        const values = Array.from(new Set(group.values.map(function (value) { return clean(value,24); }).filter(Boolean)));
        if (!values.length || values.length > 6) throw new Error('每组可以设置 1–6 个选项');
        return { id: group.id, label: clean(group.label,24), values: values };
      }) : [];
      if (optionGroups.length > 3 || new Set(optionGroups.map(function (g) { return g.id; })).size !== optionGroups.length) throw new Error('分组规格有误');
      const options = optionGroups.length ? groupedOptions(optionGroups) : Array.isArray(p.options) ? p.options.map(function (o) { return clean(o, 24); }).filter(Boolean).slice(0, 6) : [];
      if (options.length > 36) throw new Error('规格组合最多可以有 36 种');
      if (!name || !options.length) throw new Error('请填写项目名称和至少一个规格');
      const result = { id: p.id, name: name, description: clean(p.description, 60), options: Array.from(new Set(options)), category: categories.some(function (c) { return c.id === p.category && c.id !== 'all'; }) ? p.category : 'secret', icon: ['hug','kiss','game','movie','cup','star','flower','cake','letter'].indexOf(p.icon) >= 0 ? p.icon : 'letter', tag: clean(p.tag, 10), available: p.available !== false, custom: !!p.custom };
      if (optionGroups.length) result.optionGroups = optionGroups;
      return result;
    });
  }
  function normalizeSettings(input, previous) {
    const old = previous || settings;
    const next = Object.assign({}, old);
    ['shopName','nickname','ownerName','notice','togetherDate','recommendationId'].forEach(function (k) {
      if (input[k] !== undefined) next[k] = clean(input[k], k === 'notice' ? 60 : k === 'recommendationId' ? 80 : 24);
    });
    if (!next.shopName || !next.nickname || !next.ownerName) throw new Error('店名和你们的称呼都要填好哦');
    if (next.togetherDate && (!/^\d{4}-\d{2}-\d{2}$/.test(next.togetherDate) || !Number.isFinite(Date.parse(next.togetherDate)) || next.togetherDate > new Date().toISOString().slice(0, 10))) throw new Error('相恋日期需要是今天或更早的日期');
    return next;
  }
  function buildOrder(menu, draft, existing, now) {
    if (!draft || !Array.isArray(draft.items) || !draft.items.length || draft.items.length > 30) throw new Error('先选一个小心愿吧');
    let total = 0;
    const items = draft.items.map(function (line) {
      const p = menu.find(function (m) { return m.id === line.productId; });
      if (!p || !p.available) throw new Error('有项目暂时休息了，重新选一下吧');
      if (!p.options.includes(line.option)) throw new Error('项目规格有更新，请重新选择');
      const quantity = Number(line.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 9) throw new Error('每个心愿可以点 1–9 份');
      total += quantity;
      const customText = clean(line.customText, 100);
      if (p.custom && !customText) throw new Error('把你的小愿望写下来吧');
      return { productId: p.id, name: p.name, icon: p.icon, option: line.option, quantity: quantity, customText: customText };
    });
    if (total > 30) throw new Error('一张小票最多放 30 份心愿');
    const when = clean(draft.when, 40);
    if (!when) throw new Error('选一个想被宠的时间吧');
    const date = now || Date.now();
    return { id: uid('order'), requestId: clean(draft.requestId, 100) || uid('request'), number: String((existing || []).length + 1).padStart(3, '0'), items: items, total: total, when: when, note: clean(draft.note, 200), status: 'pending', reply: '', feedback: '', createdAt: date, updatedAt: date };
  }
  function transition(order, status, role, message, now) {
    if (!order) throw new Error('找不到这张小票');
    const allowed = (status === 'accepted' && role === 'owner' && order.status === 'pending') || (status === 'completed' && role === 'guest' && order.status === 'accepted') || (status === 'cancelled' && ['pending','accepted'].includes(order.status));
    if (!allowed) throw new Error('小票状态已更新，请刷新后再试');
    const result = Object.assign({}, order, { status: status, updatedAt: now || Date.now() });
    if (status === 'accepted') result.reply = clean(message, 100) || '收到，今天也会认真宠你。';
    if (status === 'completed') result.feedback = clean(message, 100);
    return result;
  }
  function formatDate(timestamp) { const d = new Date(timestamp); return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function togetherDays(date) { return date ? Math.max(1, Math.floor((Date.now() - new Date(date + 'T00:00:00+08:00').getTime()) / 86400000) + 1) : null; }
  function createLocalRepository(storage) {
    const key = 'petit-love-demo-v1';
    let state;
    try { state = storage.get(key); } catch (_) { state = null; }
    if (!state || state.version !== 1 || !Array.isArray(state.catalog) || !Array.isArray(state.orders)) state = initialState();
    if (state.settingsRevision !== 2) {
      state.settings = Object.assign({}, settings, state.settings);
      if (state.settings.shopName === '今天想被你宠') state.settings.shopName = settings.shopName;
      if (state.settings.nickname === '宝贝') state.settings.nickname = settings.nickname;
      state.settingsRevision = 2;
      storage.set(key, clone(state));
    }
    if (state.menuRevision !== catalogRevision) {
      state.catalog = upgradeCatalog(state.catalog, state.menuRevision);
      state.menuRevision = catalogRevision;
      storage.set(key, clone(state));
    }
    function save(next) { storage.set(key, clone(next)); state = next; return clone(state); }
    return {
      load: async function () { return clone(state); },
      setRole: async function (role) { if (!['owner','guest'].includes(role)) throw new Error('角色无效'); return save(Object.assign({}, state, { role: role })); },
      createOrder: async function (draft) {
        if (state.role !== 'guest') throw new Error('切换到宝贝视角后再点单吧');
        const duplicate = state.orders.find(function (o) { return o.requestId === draft.requestId; });
        if (duplicate) return clone(duplicate);
        const order = buildOrder(state.catalog, draft, state.orders);
        save(Object.assign({}, state, { orders: [order].concat(state.orders) })); return clone(order);
      },
      updateOrder: async function (id, status, message) {
        const result = transition(state.orders.find(function (o) { return o.id === id; }), status, state.role, message);
        save(Object.assign({}, state, { orders: state.orders.map(function (o) { return o.id === id ? result : o; }) })); return clone(result);
      },
      saveSettings: async function (input) { if (state.role !== 'owner') throw new Error('只有店长可以布置小店'); return save(Object.assign({}, state, { settings: normalizeSettings(input, state.settings) })); },
      saveMenu: async function (items) { if (state.role !== 'owner') throw new Error('只有店长可以修改菜单'); return save(Object.assign({}, state, { catalog: validateMenu(items) })); },
      createPair: async function () { throw new Error('双人绑定需要先配置云开发；本机体验可以切换两种视角'); },
      joinPair: async function () { throw new Error('双人绑定需要先配置云开发'); }
    };
  }
  return { categories: categories, moods: moods, catalog: catalog, catalogRevision: catalogRevision, upgradeCatalog: upgradeCatalog, settings: settings, statuses: statuses, clone: clone, uid: uid, clean: clean, initialState: initialState, validateMenu: validateMenu, normalizeSettings: normalizeSettings, buildOrder: buildOrder, transition: transition, formatDate: formatDate, togetherDays: togetherDays, createLocalRepository: createLocalRepository };
}));
