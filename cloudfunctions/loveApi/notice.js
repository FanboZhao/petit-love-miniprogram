function settings(template, shop) {
  if (!template || !template.templateId) return null;
  const { templateId, longTerm } = template;
  return { templateId, longTerm: !!longTerm, active: shop.noticeTemplate === templateId && !!shop.noticeOwner };
}

function fields(order, mapping) {
  // WeChat time fields use Beijing time. Keep private messages off the lock screen.
  const accepted = order.status === 'accepted';
  const timestamp = accepted ? order.updatedAt : order.createdAt;
  const time = new Date(timestamp + 8 * 3600000).toISOString().slice(0, 16).replace('T', ' ');
  const values = { number: order.number, time, status: accepted ? '待签收' : '待接单',
    title: accepted ? '心愿已接单，等你签收' : '你有一份新心愿' };
  const data = {};
  for (const [key, name] of Object.entries(mapping)) {
    if (!values[name]) throw new Error('Unknown notification field');
    data[key] = { value: values[name] };
  }
  return data;
}

async function send(cloud, template, recipient, order, deadline) {
  let timer;
  try {
    const timeout = Math.min(1400, deadline - Date.now());
    if (timeout <= 0) throw new Error('No time left');
    const result = await Promise.race([
      cloud.openapi.subscribeMessage.send({
        touser: recipient, templateId: template.templateId,
        miniprogramState: 'trial', page: 'pages/index/index?orderNotice=' + order.id,
        data: fields(order, template.fields)
      }),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Timeout')), timeout); })
    ]);
    if (result.errCode) throw result;
  } catch (error) {
    console.error('Order reminder failed', error.errCode || 'unavailable');
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { settings, send };
