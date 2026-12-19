const Presenter = require('../../lib/presenter');
const { getRepository } = require('../../lib/repository');
const config = require('../../config');
const art = require('../../lib/art');

const reminderKey = 'petit-love-action-reminder-v1';
const symbols = { all: '✧', cuddle: '♡', play: '⌘', company: '♧', date: '✿', secret: '☆' };
const imagePaths = {};
for (const key of Object.keys(art.images)) {
  imagePaths[key] = '/assets/post/' + art.images[key];
}

function preferredSheetHeight({ sheet, currentProduct, draft }) {
  if (!sheet) return 0;
  switch (sheet.type) {
    case 'product': return currentProduct && currentProduct.custom ? 660 : 550;
    case 'cart': return 175 + draft.items.length * 88;
    case 'cancel': return 270;
    case 'pair': return 590;
    default: return 700;
  }
}

function pickerIndex(items, id) {
  return id ? Math.max(0, items.findIndex(item => item.id === id)) : 0;
}

function localDate() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return [now.getFullYear(), month, day].join('-');
}

function requestNotice(templateId) {
  return new Promise((resolve, reject) => {
    if (!wx.requestSubscribeMessage) return reject(new Error('请更新微信后再订阅'));
    wx.requestSubscribeMessage({
      tmplIds: [templateId],
      success: result => resolve(result[templateId] === 'accept'),
      fail: error => reject(new Error(error.errCode === 20004
        ? '请在小程序设置里打开订阅消息'
        : '微信订阅失败，请稍后再试'))
    });
  });
}

Page({
  data: {
    loading: true,
    pullRefreshing: false,
    screen: 'menu',
    sheet: null,
    model: { settings: {}, catalog: [], orders: [] },
    art: imagePaths,
    barcode: Array.from({ length: 37 }, (_, i) => i)
  },
  onLoad() {
    const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
    this.maxSheetHeight = Math.floor(info.windowHeight * 0.89);
    let actionReminder = true;
    try { actionReminder = wx.getStorageSync(reminderKey) !== false; } catch (_) {}
    this.setData({ actionReminder });
    const notify = message => wx.showToast({ title: message, icon: 'none', duration: 2600 });
    this.controller = Presenter.create(getRepository(), value => this.renderPage(value), notify, {
      mode: config.mode,
      requestNotice,
      requestActionNotice: async templateId => {
        if (!this.data.actionReminder) return false;
        const accepted = await requestNotice(templateId);
        if (!accepted) this.saveReminder(false);
        return accepted;
      },
      storage: { get: key => wx.getStorageSync(key), set: (key,value) => wx.setStorageSync(key,value) }
    });
  },
  renderPage(value) {
    const { sheet, draft, model, recommendations } = value;
    const categories = value.categories.map(c => ({ ...c, symbol: symbols[c.id] }));
    const editCategories = categories.filter(c => c.id !== 'all');
    const [date, time] = (draft.customWhen || '').replace('T', ' ').split(' ');
    this.setData({
      ...value,
      categories,
      editCategories,
      sheetHeight: Math.min(this.maxSheetHeight, preferredSheetHeight(value)),
      today: localDate(),
      customDate: date || '',
      customTime: time || '20:00',
      recommendationIndex: pickerIndex(recommendations, sheet && sheet.recommendationId),
      editCategoryIndex: pickerIndex(editCategories, sheet && sheet.category)
    });
    const title = model.settings.shopName;
    if (title && title !== this.lastTitle) {
      this.lastTitle = title;
      wx.setNavigationBarTitle({ title });
    }
  },
  async onShow() {
    const app = getApp();
    const orderId = app.orderFromNotice;
    app.orderFromNotice = '';
    const ready = this.data.loading ? this.controller.init() : this.controller.refresh();
    clearInterval(this.refreshTimer);
    if (config.mode === 'cloud') this.refreshTimer = setInterval(() => {
      if (!this.data.loading && !this.data.sheet && !this.data.busy) this.controller.refresh();
    },15000);
    await ready;
    if (orderId) this.controller.openNotice(orderId);
  },
  onHide() { clearInterval(this.refreshTimer); },
  onUnload() { clearInterval(this.refreshTimer); },
  changeReminder(event) { this.saveReminder(event.detail.value); },
  saveReminder(actionReminder) {
    this.setData({ actionReminder });
    try { wx.setStorageSync(reminderKey, actionReminder); } catch (_) {}
  },
  async onPullDownRefresh() { try { await this.controller.refresh(); } finally { wx.stopPullDownRefresh(); } },
  async pullRefresh() { this.setData({ pullRefreshing: true }); try { await this.controller.refresh(); } finally { this.setData({ pullRefreshing: false }); } },
  act(event) {
    const { action, a, b } = event.currentTarget.dataset;
    if (this.controller && typeof this.controller[action] === 'function') this.controller[action](a,b);
  },
  input(event) {
    const field = event.currentTarget.dataset.field;
    const value = this.controller.input(field, event.detail.value, false);
    if (value !== undefined) this.setData({ [field === 'note' ? 'draft.note' : 'sheet.' + field]: value });
  },
  chooseRecommendation(event) { this.controller.input('recommendationId',this.data.recommendations[Number(event.detail.value)].id); },
  chooseCategory(event) { this.controller.input('category',this.data.editCategories[Number(event.detail.value)].id); },
  chooseDate(event) { this.controller.input('customWhen',event.detail.value + ' ' + (this.data.customTime || '20:00')); },
  chooseTime(event) { this.controller.input('customWhen',(this.data.customDate || this.data.today) + ' ' + event.detail.value); },
  copyInvite() { if (this.data.model.binding && this.data.model.binding.inviteCode) wx.setClipboardData({ data: this.data.model.binding.inviteCode }); },
  noop() {}
});
