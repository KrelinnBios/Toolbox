# Toolbox

<p align="center">
  <img src="public/favicon.svg" width="128" alt="Toolbox 图标">
</p>

<p align="center">
  <strong>导航 · 资源 · 工具</strong><br>
  按用途整理的资源导航与在线工具
</p>

<p align="center">
  <a href="https://usetoolbox.link"><img src="https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF%E8%AE%BF%E9%97%AE-usetoolbox.link-2f6f73?style=flat-square" alt="在线访问"></a>
  <img src="https://img.shields.io/badge/%E5%B9%B3%E5%8F%B0-%E6%B5%8F%E8%A7%88%E5%99%A8-247344?style=flat-square" alt="浏览器">
  <img src="https://img.shields.io/badge/%E8%AE%B8%E5%8F%AF-MIT%20License-1f5f9c?style=flat-square" alt="MIT License">
</p>

## 项目简介

Toolbox 是按用途整理的资源导航与在线计算工具集。浏览资源和使用计算器无需登录；站长可提交网站，申请免费收录或首页推广。

## 功能概览

- 资源导航：浏览与搜索图像素材、文件处理和内容创作等资源。
- 在线工具：提供 35 个计算器，涵盖定价、增长、成本与日常规划等场景。
- 站点提交：登录后可申请免费收录或首页推广，并查看审核进度。
- 推广记录：查看订单、收据和展示数据；推广到期后自动下架。

## 界面预览

<p align="center">
  <img src="screenshots/PixPin_2026-09-26_01-13-30.png" width="85%" alt="Toolbox 界面预览">
</p>

## 使用方式

- [资源导航](https://usetoolbox.link/)：按分类浏览或搜索站点。
- [在线工具](https://usetoolbox.link/tools)：按用途选用计算器。切换货币只改变金额标识，不进行汇率换算。
- [提交网站](https://usetoolbox.link/advertise#apply)：申请免费收录或首页推广，进度见[申请记录](https://usetoolbox.link/account/applications)。

### 本地开发

需要 Node.js 24 或更新版本：

```bash
npm ci
npm run dev      # 本地开发，端口 4178
npm run check    # 类型检查与回归测试
npm run preview  # Cloudflare Workers 本地预览，端口 4177
```

项目使用 Next.js、React 和 TypeScript，通过 OpenNext 部署至 Cloudflare Workers。测试、部署和管理员初始化见[开发与运维](docs/development.md)。

## 隐私与数据

- 资源搜索和计算器输入在浏览器本地处理，不上传。
- VibeCafé 使用保存在浏览器里的随机标识汇总访问量，不上报网址、搜索词或计算输入；开启 DNT 或 GPC 时不发送统计。站点图标和字体由 Google 服务加载。
- 账户、提交和订单由服务端保存，线上结账由 Dodo Payments 处理。详情见[隐私政策](https://usetoolbox.link/privacy)。

## 内容边界

- 收录不代表推荐；外链的内容和服务由各站点运营方负责。部分外链含推广参数，赞助卡片标有「推广」。
- 计算结果用于估算与规划，不构成专业建议。收录与推广规则见[服务条款](https://usetoolbox.link/terms)。

## 许可协议

代码及项目自有文档采用 [MIT License](./LICENSE)。第三方网站、名称、图标及内容不在此许可范围内。

## 反馈与贡献

- 功能建议和失效链接：[GitHub Issues](https://github.com/KrelinnBios/Toolbox/issues)。
- 商务合作、账单或隐私：[hello@usetoolbox.link](mailto:hello@usetoolbox.link)。
