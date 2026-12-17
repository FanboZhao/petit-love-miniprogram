<div align="center">
  <img src="miniprogram/assets/post/hero.png" width="100" alt="抱着信封的小猫">
  <h1>偏爱来信 · Petit Love</h1>
  <p>给两个人的微信心愿小店。把「今晚一起散步吧」寄成一张小票，等对方接单。</p>
  <a href="https://github.com/FanboZhao/petit-love-miniprogram/actions/workflows/checks.yml"><img src="https://github.com/FanboZhao/petit-love-miniprogram/actions/workflows/checks.yml/badge.svg" alt="自动检查"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-a66857" alt="MIT License"></a>
  <p><a href="#快速体验">快速体验</a> · <a href="docs/微信扫码预览起步.md">微信预览</a> · <a href="docs/微信双人模式配置.md">双人部署</a> · <a href="#参与开发">参与开发</a></p>
</div>

![浏览器预览，从左到右为挑选心愿、收到小票和查看双方留言](docs/images/preview.png)

## 两个人怎么玩

| 挑选心愿 | 寄出小票 | 接单与签收 |
| --- | --- | --- |
| 五类菜单有 28 个默认心愿。按心情挑、随机抽，或写一件只有你们懂的事。 | 选规格、时间和数量，再附一句悄悄话。没写完的心愿会保留在本机。 | 店长回复后，点单的人可以签收并留言。两个人都能回看当时的心愿和回复。 |

在「小宇宙」里，店长可以改店名、昵称、相恋日期和公告，也可以给菜单加上你们自己的约定。

## 快速体验

用 Python 3 启动网页预览，无需安装 npm 依赖，也无需微信账号。

```sh
git clone https://github.com/FanboZhao/petit-love-miniprogram.git
cd petit-love-miniprogram
python3 scripts/serve.py 4173
```

打开 [本机预览](http://127.0.0.1:4173/preview/)，试着点一份「抱抱充电站」。在「小宇宙 → 切换体验视角」切到店长，去「偏爱存档」接单。切回宝贝视角就能签收。

> 上图来自浏览器预览。预览数据保存在当前浏览器中，与微信端相互独立。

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
```

推送和提交拉取请求时，GitHub Actions 会运行上述检查。微信原生编译和双设备联调请按[真机验收步骤](docs/微信双人模式配置.md#6-真机验收)单独验证。

## 许可

项目代码与随附的原创插画采用 [MIT 许可](LICENSE)。欢迎为你们的小店换上自己的名字、插画和心愿。
