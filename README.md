<div align="center">
  <img src="miniprogram/assets/post/hero.png" width="80" alt="抱着信封的小猫">
  <h1>偏爱来信 · Petit Love</h1>
  <p>两个人的微信心愿小店。把「今晚一起散步吧」寄成一张小票，等一句「好呀，七点楼下见」。</p>
  <p><strong><a href="https://zhaofanbo.com/petit-love-miniprogram/">打开小店</a></strong> · <a href="#本地运行">本地运行</a> · <a href="docs/微信扫码预览起步.md">微信预览</a> · <a href="docs/微信双人模式配置.md">双人部署</a></p>
  <p><sub>网页可切换角色。两人共享小票需开启微信双人模式。</sub></p>
</div>

[![从心愿菜单到寄出小票，再到两个人的留言](docs/images/preview.png)](https://zhaofanbo.com/petit-love-miniprogram/)

## 试着寄出一份抱抱

1. **挑选**　[打开小店](https://zhaofanbo.com/petit-love-miniprogram/)，点「抱抱充电站」旁的「＋」，选「抱紧一点」，点「这份偏爱，我要了」。
2. **寄出**　点「打包偏爱」，选「今晚陪我」，写下「散步回来，记得抱久一点」，点「寄出这份偏爱」。
3. **接单**　点「切到店长接单」，回一句「那就多抱一分钟」，点「收到，偏爱开始派送」。
4. **签收**　在「偏爱存档」点「切回宝贝签收」，写下感受，点「这份快乐，签收啦」。再打开小票，就能看到两个人的留言。

也可以点「随便宠我一下」随机挑一个心愿，或在「藏在心里的愿望」写下自己的想法。

网页免登录，记录只留在当前浏览器。若显示「临时体验」，刷新后会丢失本次更改。在共享设备上可以用「小宇宙 → 重置体验」清除记录。

## 本地运行

用 Python 3 预览网页版，无需微信账号或 npm 依赖。

```sh
git clone https://github.com/FanboZhao/petit-love-miniprogram.git
cd petit-love-miniprogram
python3 scripts/serve.py 4173
```

打开[本地小店](http://127.0.0.1:4173/preview/)。本地预览和在线演示分别保存数据。

## 在微信里运行

- **单机预览**　可以切换角色，记录只存当前设备。
- **双人模式**　需要微信云开发和两个微信号，可以共享小票、订阅提醒。

在仓库根目录复制配置模板。已有文件会保留。

```sh
cp -n config/project.config.json project.config.json
cp -n config/miniprogram.js miniprogram/config.js
```

将 `project.config.json` 中的 `touristappid` 换成你的小程序 AppID。保留默认的 `local` 模式，用微信开发者工具导入**仓库根目录**，编译后[扫码预览](docs/微信扫码预览起步.md)。

<details>
<summary><strong>让两部手机共享小票</strong></summary>

按[双人模式配置](docs/微信双人模式配置.md)设置集合权限和索引，同步代码并部署 [loveApi](cloudfunctions/loveApi/)，再在 `miniprogram/config.js` 填入 `envId`，将 `mode` 改为 `cloud` 并重新编译。

店长在「小宇宙」创建小店，把 30 分钟内有效的一次性邀请码交给对方。对方用自己的微信加入。

**绑定前请确认角色。** 每人只能绑定一家店，目前没有自助解绑入口。小程序在前台每 15 秒同步一次，弹窗打开时暂停。用两部手机完成[真机验收](docs/微信双人模式配置.md#6-真机验收)。

</details>

<details>
<summary><strong>开启微信双向提醒</strong></summary>

[配置订阅消息模板](docs/微信双人模式配置.md#7-微信双向提醒可选)后，店长可在「小宇宙」订阅第一单。寄出心愿时可以选「接单后微信提醒我」，接单时可以选「下一单微信提醒我」。

一次订阅只提醒一单。拒绝订阅或推送失败不影响订单。通知默认打开体验版，正式发布前请按配置文档调整目标版本并重新部署。

</details>

请把 AppID 和云环境配置留在本机，勿将 AppSecret 写入客户端。`python3 scripts/package-wechat.py` 生成的导入包包含本机配置，请勿公开上传。

## 参与开发

<details>
<summary>共享代码、测试与发布</summary>

[网页](preview/)和[小程序](miniprogram/)共用[订单规则](miniprogram/lib/core.js)和[交互逻辑](miniprogram/lib/presenter.js)。修改 `core.js` 后先运行 `python3 scripts/sync-core.py`，再用 Node.js 22 执行检查。

```sh
npm test
npm run check
npm run build:pages
```

[GitHub Actions](.github/workflows/checks.yml) 在 `main` 通过检查后发布 `artifacts/pages/`。微信小程序和云函数需单独发布。

</details>

代码和原创插画采用 [MIT 许可](LICENSE)。欢迎给你们的小店换上自己的名字、插画和心愿。
