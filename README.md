<div align="center">
  <img src="miniprogram/assets/post/hero.png" width="88" alt="抱着信封的小猫">
  <h1>偏爱来信 · Petit Love</h1>
  <p>给两个人的微信心愿小店。把「今晚一起散步吧」寄成一张小票，等一句「好呀，七点楼下见」。</p>
  <p><a href="https://zhaofanbo.com/petit-love-miniprogram/"><strong>♡ 在线体验</strong></a> · <a href="#本地运行">本地运行</a> · <a href="docs/微信扫码预览起步.md">微信预览</a> · <a href="docs/微信双人模式配置.md">双人部署</a> · <a href="#参与开发">参与开发</a></p>
  <p><sub>网页版免登录，一个人就能体验两种角色。心愿只留在当前浏览器里。</sub></p>
</div>

[![打开偏爱来信，依次体验挑选心愿、寄出小票和查看双方留言。](docs/images/preview.png)](https://zhaofanbo.com/petit-love-miniprogram/)

## 试着寄出一份抱抱

1. **挑心愿。** [打开小店](https://zhaofanbo.com/petit-love-miniprogram/)，点「抱抱充电站」，选「抱紧一点」，加入心愿篮。
2. **寄小票。** 点「打包偏爱」，选「今晚陪我」，写一句「散步回来的时候，记得抱久一点」，然后寄出。
3. **换位接单。** 点「切到店长接单」，写下回复并接单。
4. **签收留念。** 在「偏爱存档」点「切回宝贝签收」，写下感受并签收。同一张小票会收好两个人的留言。

菜单里有 5 类、28 个默认心愿。点「随便宠我一下」随机抽一个，或在「藏在心里的愿望」写自己的心愿。点右上角的角色名也能切换视角。店长可以在「小宇宙」里改昵称、公告和菜单。

> **想把心愿寄给对方？** 两台手机共享小票需要配置[微信双人模式](docs/微信双人模式配置.md)。网页演示不会发送消息。在共享设备上，可用「小宇宙 → 重置体验」清除记录。若页面显示「临时体验」，刷新后本次更改会丢失。

## 本地运行

用 Python 3 预览网页，无需微信账号或 npm 依赖。

```sh
git clone https://github.com/FanboZhao/petit-love-miniprogram.git
cd petit-love-miniprogram
python3 scripts/serve.py 4173
```

打开 [http://127.0.0.1:4173/preview/](http://127.0.0.1:4173/preview/)。本机预览和在线演示分别保存数据。

## 在微信里运行

在仓库根目录复制配置模板，已有文件会保留。

```sh
cp -n config/project.config.json project.config.json
cp -n config/miniprogram.js miniprogram/config.js
```

将 `project.config.json` 中的 `touristappid` 换成你的小程序 AppID，用微信开发者工具导入仓库根目录。

| 体验方式 | 配置 | 角色与数据 |
| --- | --- | --- |
| [本机预览](docs/微信扫码预览起步.md) | 保留默认的 `local` 模式，编译后扫码 | 可以切换角色，记录保存在当前设备 |
| [双人小店](docs/微信双人模式配置.md) | 创建四个集合并设置权限，部署 `loveApi`，在 `miniprogram/config.js` 填写环境 ID 并切换到 `cloud` | 两个微信号各自绑定角色，通过微信云开发共享小票 |

**绑定前请确认双方角色。** 店长创建小店，将 30 分钟内有效的一次性邀请码交给对方。每人只能绑定一家店，目前没有自助解绑入口。小程序在前台每 15 秒同步一次，打开弹窗时暂停同步。

AppID 和云环境配置请保留在本机，勿将 AppSecret 写入客户端。`python3 scripts/package-wechat.py` 生成的导入包包含本机配置，请勿公开上传。

### 微信双向提醒（可选）

[配置订阅消息模板](docs/微信双人模式配置.md#7-微信双向提醒可选)后，店长在「小宇宙」订阅第一单。宝贝寄出心愿时可以选择「接单后微信提醒我」，店长接单时可以选择「下一单微信提醒我」。点击微信服务通知即可打开对应小票。

一次性订阅只提醒一次，连续下单可能漏掉后续提醒。两边都能关闭订阅请求。网页演示和微信本机模式不会发送通知。

## 参与开发

网页和微信小程序共用[订单规则](miniprogram/lib/core.js)与[交互逻辑](miniprogram/lib/presenter.js)。云函数通过微信上下文识别用户，按请求编号对订单去重。

| 目录 | 用途 |
| --- | --- |
| [miniprogram/](miniprogram/) | 原生界面、插画、共享逻辑、本地和云端数据接口 |
| [preview/](preview/) | 浏览器界面、角色切换和本机存储 |
| [cloudfunctions/loveApi/](cloudfunctions/loveApi/) | 邀请码绑定、角色权限、订单事务和微信双向提醒 |
| [tests/](tests/) | 订单流程、草稿恢复、云函数和微信页面模拟测试 |

### 检查与发布

使用 Node.js 22。若改动了 `miniprogram/lib/core.js`，先运行 `python3 scripts/sync-core.py` 同步云函数副本。

```sh
npm test
npm run check
npm run build:pages
```

- **网页演示** · `npm run build:pages` 在 `artifacts/pages/` 重新生成网页、样式、共享脚本和插画。[GitHub Actions](.github/workflows/checks.yml) 在推送和拉取请求时执行上述命令，`main` 分支通过检查后自动更新 GitHub Pages。
- **微信小程序** · 体验版和云函数需要单独发布。请用微信开发者工具编译，再按[真机验收步骤](docs/微信双人模式配置.md#6-真机验收)用两部手机检查绑定、接单、签收和同步。

## 许可

代码与随附的原创插画采用 [MIT 许可](LICENSE)。欢迎为你们的小店换上自己的名字、插画和心愿。
