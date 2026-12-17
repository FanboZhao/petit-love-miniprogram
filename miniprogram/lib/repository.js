const core = require('./core');
const config = require('../config');
let repository;
function getRepository() {
  if (repository) return repository;
  if (config.mode !== 'cloud') {
    repository = core.createLocalRepository({ get: key => wx.getStorageSync(key), set: (key, value) => wx.setStorageSync(key, value) });
    return repository;
  }
  async function call(action, data) {
    const response = await wx.cloud.callFunction({ name: config.functionName, data: Object.assign({ action }, data || {}) });
    if (!response.result || !response.result.ok) throw new Error(response.result && response.result.error || '小店连接不上，稍后再试试');
    return response.result.data;
  }
  repository = {
    load: () => call('load'), createOrder: (draft, reminderId = '') => call('createOrder', { draft, reminderId }),
    subscribeOrder: templateId => call('subscribeOrder', { templateId }),
    updateOrder: (id, status, message, reminderId = '') => call('updateOrder', { id, status, message, reminderId }),
    saveSettings: settings => call('saveSettings', { settings }), saveMenu: items => call('saveMenu', { items }),
    createPair: () => call('createPair'), joinPair: code => call('joinPair', { code }),
    setRole: async () => { throw new Error('双人模式的身份由绑定关系决定'); }
  };
  return repository;
}
module.exports = { getRepository };
