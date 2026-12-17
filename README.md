<div align="center">
  <img src="miniprogram/assets/post/hero.png" width="100" alt="抱着信封的小猫">
  <h1>偏爱来信 · Petit Love</h1>
  <p>给两个人的微信心愿小店。把「今晚一起散步吧」寄成一张小票，等对方接单。</p>
  <a href="https://github.com/FanboZhao/petit-love-miniprogram/actions/workflows/checks.yml"><img src="https://github.com/FanboZhao/petit-love-miniprogram/actions/workflows/checks.yml/badge.svg" alt="自动检查"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-a66857" alt="MIT License"></a>
  <p><a href="https://zhaofanbo.com/petit-love-miniprogram/"><strong>♡ 在线体验 ↗</strong></a> · <a href="#本地运行">本地运行</a> · <a href="docs/微信扫码预览起步.md">微信预览</a> · <a href="docs/微信双人模式配置.md">双人部署</a> · <a href="#参与开发">参与开发</a></p>
</div>

[![点击在线体验偏爱来信。图中从左到右为挑选心愿、收到小票和查看双方留言。](docs/images/preview.png)](https://zhaofanbo.com/petit-love-miniprogram/)

## 快速体验

[打开在线小店](https://zhaofanbo.com/petit-love-miniprogram/)，不用登录或安装微信。一个人就可以体验两种角色。

1. **挑选心愿**　点开「抱抱充电站」，选好规格加入心愿篮。菜单有 5 个分类、28 个默认心愿。也可以随机抽一个，或写下自己的愿望。
2. **寄出小票**　点「打包偏爱」，选好时间、写下悄悄话。寄出后点「切到店长接单」，给刚才的心愿写一条回复。
3. **签收留念**　接单后，在「偏爱存档」点「切回宝贝签收」，留下小心情。小票会保留双方的留言。

点击页面右上角的角色名也可以切换视角。在「小宇宙」里，店长可以改昵称、公告和菜单。

> 网页演示只使用当前浏览器，不会把心愿发送给别人。共享设备上可在「小宇宙 → 重置体验」清除记录。若浏览器无法保存数据，页面会标注「临时体验」，刷新后本次更改会丢失。两台手机共享订单请使用[微信双人模式](docs/微信双人模式配置.md)。

## 本地运行

用 Python 3 启动网页预览，无需安装 npm 依赖，也无需微信账号。

```sh
git clone https://github.com/FanboZhao/petit-love-miniprogram.git
cd petit-love-miniprogram
python3 scripts/serve.py 4173
```

打开 [本机预览](http://127.0.0.1:4173/preview/)。本机预览与线上演示的数据互相独立。

## 在微信里运行

先复制配置模板。已有配置会保留。

```sh
cp -n config/project.config.json project.config.json
cp -n config/miniprogram.js miniprogram/config.js
```

| 运行方式 | 操作 | 数据位置 |
| --- | --- | --- |
| [本机体验](docs/微信扫码预览起步.md) | 将 `project.config.json` 中的 `touristappid` 换成自己的 AppID，用微信开发者工具导入仓库根目录。 | 当前设备，可切换角色 |
| [双人模式](docs/微信双人模式配置.md) | 配置四个集合及权限、部署 `loveApi`，再填写环境 ID 并切换至 `cloud` 模式。 | 微信云开发，按绑定身份访问 |

双人模式下，店长创建小店，将一次性邀请码交给对方。邀请码 30 分钟内有效。每人只能绑定一家店，目前没有自助解绑入口。前台每 15 秒同步一次，打开弹窗时暂停轮询。

请把 AppID 和云环境配置留在本机，不要把 AppSecret 写入客户端。用 `python3 scripts/package-wechat.py` 生成的微信导入包包含本机配置，请勿公开上传。

## 参与开发

原生小程序和网页预览共用菜单、订单规则与交互逻辑。云函数使用来自微信上下文的身份校验权限，订单按请求编号去重。

| 目录 | 内容 |
| --- | --- |
| [miniprogram/](miniprogram/) | 原生界面、插画、共享逻辑和本地 / 云端数据适配 |
| [cloudfunctions/loveApi/](cloudfunctions/loveApi/) | 邀请码绑定、角色权限、菜单和订单事务 |
| [preview/](preview/) | 可离线体验的浏览器界面 |
| [tests/](tests/) | 订单生命周期、草稿恢复、云函数与微信页面模拟测试 |

使用 Node.js 22 运行检查。修改 [core.js](miniprogram/lib/core.js) 后，先运行 `python3 scripts/sync-core.py` 同步云函数副本。

```sh
npm test
npm run check
npm run build:pages
```

`npm run build:pages` 会重新生成 `artifacts/pages/`，其中仅包含演示使用的网页、样式、共享脚本和插画。推送或发起拉取请求时，[GitHub Actions](.github/workflows/checks.yml) 会执行上述检查和构建。本仓库的 `main` 分支通过检查后会自动更新 GitHub Pages。

微信原生编译和双设备联调请按[真机验收步骤](docs/微信双人模式配置.md#6-真机验收)单独验证。

## 许可

项目代码与随附的原创插画采用 [MIT 许可](LICENSE)。欢迎为你们的小店换上自己的名字、插画和心愿。
