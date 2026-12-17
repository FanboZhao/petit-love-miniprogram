const Presenter = require('../../lib/presenter');
const { getRepository } = require('../../lib/repository');
const config = require('../../config');
const art = require('../../lib/art');
const reminderKey = 'petit-love-action-reminder-v1';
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
const symbols = { all: '✧', cuddle: '♡', play: '⌘', company: '♧', date: '✿', secret: '☆' };
Page({
  data: { loading: true, pullRefreshing: false, screen: 'menu', sheet: null, model: { settings: {}, catalog: [], orders: [] }, art: {}, barcode: Array.from({ length: 37 }, (_,i) => i) },
  onLoad() {
    const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
    this.windowHeight = info.windowHeight;
    let actionReminder = true;
    try { actionReminder = wx.getStorageSync(reminderKey) !== false; } catch (_) {}
    this.setData({ actionReminder });
    this.controller = Presenter.create(getRepository(), value => {
      const paths = {};
      Object.keys(art.images).forEach(key => { paths[key] = '/assets/post/' + art.images[key]; });
      const categories = value.categories.map(c => Object.assign({}, c, { symbol: symbols[c.id] }));
      const recommendations = value.model.catalog.filter(p => p.available);
      const editCategories = categories.filter(c => c.id !== 'all');
      const sheet = value.sheet;
      const max = Math.floor(this.windowHeight * 0.89);
      const preferred = !sheet ? 0 : sheet.type === 'product' ? (value.currentProduct && value.currentProduct.custom ? 660 : 550) : sheet.type === 'cancel' ? 270 : sheet.type === 'cart' ? 175 + value.draft.items.length * 88 : sheet.type === 'pair' ? 590 : 700;
      const customParts = (value.draft.customWhen || '').replace('T', ' ').split(' ');
      const localDate = new Date();
      const today = localDate.getFullYear() + '-' + String(localDate.getMonth()+1).padStart(2,'0') + '-' + String(localDate.getDate()).padStart(2,'0');
      this.setData(Object.assign({}, value, { art: paths, categories, recommendations, editCategories, sheetHeight: Math.min(max,preferred), today, customDate: customParts[0] || '', customTime: customParts[1] || '20:00', recommendationIndex: sheet ? Math.max(0,recommendations.findIndex(p=>p.id===sheet.recommendationId)) : 0, editCategoryIndex: sheet ? Math.max(0,editCategories.findIndex(c=>c.id===sheet.category)) : 0 }));
      if (value.model.settings.shopName && value.model.settings.shopName !== this.lastTitle) {
        this.lastTitle = value.model.settings.shopName;
        wx.setNavigationBarTitle({ title: this.lastTitle });
      }
    }, message => wx.showToast({ title: message, icon: 'none', duration: 2600 }), {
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
