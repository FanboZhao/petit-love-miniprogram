const config = require('./config');
App({
  onLaunch() {
    if (config.mode === 'cloud' && config.envId && wx.cloud) wx.cloud.init({ env: config.envId, traceUser: false });
  },
  onShow(options) {
    const id = options.query && options.query.orderNotice;
    this.orderFromNotice = /^[a-f0-9]{64}$/.test(id) ? id : '';
  }
});
