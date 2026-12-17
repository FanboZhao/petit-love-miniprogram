const config = require('./config');
App({
  onLaunch() {
    if (config.mode === 'cloud' && config.envId && wx.cloud) wx.cloud.init({ env: config.envId, traceUser: false });
  }
});
