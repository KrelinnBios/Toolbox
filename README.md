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

Toolbox 包含资源导航、35 个在线计算工具和站点提交工作区。资源导航按用途整理为十六个分类，同一分类内按相近用途连续排列。可按分类浏览或搜索站点，点击卡片会在新标签页打开目标网站。

## 功能概览

- 在线工具：35 个计算器分为收入与定价、增长与留存、成本与规划、日常生活、时间与效率、内容创作六类，支持搜索、货币标识切换、计算场景切换和订阅开支汇总。
- 资源导航：收录站点按用途分为十六个分类，同一分类内按相近用途连续排列。
- 站点搜索：按站点名称、描述、域名或分类名称实时筛选，并显示匹配数量。
- 站点提交：登录后可在「提交网站」页申请免费收录或首页推广。免费收录按导航现有的小组与站点名称排序，首页推广同步展示在所属分类顶部。用户中心提供可搜索的申请记录、可按状态筛选的推广订单流水和流量统计。
- 推广与审核：管理员在后台审核站点、查看订单，可按分类和细分小组筛选站点并管理首页推广。审核通过后，付费推广可通过 Dodo Payments 结账，展示期满后自动下架。
- 账号权限：用户名和密码均为 8–16 位小写英文字母或数字。公开注册创建普通账号，正式管理员由运营者在 D1 中预建。
- 目录联动：资源导航和在线工具页均支持点击目录跳转到对应分类，滚动页面时目录自动高亮当前分类。
- 移动适配：窄屏下分类目录变为横向排列，站点卡片切换为单列显示。
- 搜索引擎发现：提供站点地图、爬虫规则与规范网址，覆盖首页、工具目录及 35 个计算器。
- 缺失页面：未知路径显示独立的 404 页面，以简洁的文字提示页面未找到。

## 界面预览

<p align="center">
  <img src="screenshots/PixPin_2026-09-26_01-13-30.png" width="85%" alt="Toolbox 界面预览">
</p>

## 使用方式

访问 <https://usetoolbox.link>，可搜索站点或按分类浏览。在线计算器位于 [工具页面](https://usetoolbox.link/tools)，支持部分计算场景切换；货币切换只改变金额标识，不进行汇率换算。

本地开发需要 Node.js 24 或更高版本。运行 `npm ci` 安装依赖，再运行 `npm run dev`，访问 <http://127.0.0.1:4178/>。完整 Cloudflare 预览使用 `npm run preview`，访问 <http://127.0.0.1:4177/>。两种方式都会初始化本地 D1，默认使用模拟支付。

在[提交网站页](https://usetoolbox.link/advertise)可查看合作流程。首页推广默认每月 4.99 美元。登录后可在同一页填写站点资料，网站描述最多 45 个字符。选择所属分类和细分小组，再提交给管理员审核。可在[申请记录](https://usetoolbox.link/account/applications)按订单号、站点名称或域名查找申请。付费申请审核通过后，可在[订单流水](https://usetoolbox.link/account)查看付款期限、前往 Dodo Payments 结账或查看电子收据。点击统计卡可筛选订单。订单流水和收据均按 Dodo Payments 记录的付款时间（UTC）显示。付款上线后，推广按上线时间从早到晚排列，到期后从首页和所属分类下架。

桌面端可通过资源导航侧栏打开登录弹窗。商业合作页的申请入口也会打开弹窗，并在登录后返回申请表。未登录时访问工作区会在首页弹出登录框，保留原路径和查询参数。独立登录页位于 `/login`。

管理员可在「站点收录」点击顶部统计卡筛选展示类型，并按上线状态筛选。分类和细分小组只提供当前展示类型和上线状态中实际存在的选项。选中分类后，小组选项会进一步缩小到所选分类。

### 预建管理员

在仓库根目录用 PowerShell 7.2+ 运行以下命令。输入时会遮罩密码，终端只输出账号 ID 和加盐密码哈希。

```powershell
$toolboxHashScript = @'
import { readFileSync } from "node:fs";
import { hashPassword } from "./src/worker/auth.ts";
import { CREDENTIAL_RULE, isValidCredential } from "./src/shared/types.ts";

const password = readFileSync(0, "utf8").replace(/\r?\n$/, "");
if (!isValidCredential(password)) throw new Error(`密码${CREDENTIAL_RULE}。`);
console.log(crypto.randomUUID());
console.log(await hashPassword(password));
'@
$toolboxAdminPassword = Read-Host '管理员密码' -MaskInput
try {
  $toolboxAdminPassword | node --input-type=module -e $toolboxHashScript
} finally {
  Remove-Variable -Name toolboxAdminPassword
}
```

应用数据库迁移后，在目标 D1 的私有控制台执行以下 SQL。将占位符替换为上一步的账号 ID、哈希和符合格式的用户名。真实账号信息仅在私有运维环境中操作。

```sql
INSERT INTO users (id, account, password_hash, role, created_at)
VALUES ('账号 ID', '管理员用户名', '密码哈希', 'admin', unixepoch() * 1000);
```

使用用户名和密码从网站登录即可进入管理员工作区。升级已有 D1 实例时，按原账号 ID 更新 `account` 为合规的用户名，并为原密码不符合新规则的账号更新 `password_hash`。账号角色与其订单仍通过原账号 ID 关联。

### 提交 Google 搜索

1. 部署后，确认 `https://usetoolbox.link/sitemap.xml` 返回 XML，`https://usetoolbox.link/robots.txt` 包含站点地图地址。
2. 在 [Google Search Console](https://search.google.com/search-console/) 添加站点并完成所有权验证；可使用网域资源，通过 DNS TXT 记录验证。
3. 在「站点地图」中提交 `https://usetoolbox.link/sitemap.xml`。
4. 使用「网址检查」检查首页和重要工具网址，执行实时测试并请求编入索引，随后查看收录状态。

`/tools.html` 会重定向至 `/tools`。旧的 `/tools?tool=…` 链接会跳转到对应的计算器详情，保留其他查询参数和场景锚点。每个工具的规范网址使用 `/tools/<slug>`，标题、说明及默认表单由服务端输出。站点地图根据工具注册表生成。

未知路径和未知计算器标识显示 App Router 的 404 页面。账户、管理、登录、商业合作、服务条款和隐私政策页面使用 `noindex`。

## 开发与预览

页面由 Next.js App Router 渲染，使用 React 和 TypeScript。OpenNext 将应用构建为 Cloudflare Worker。公开页面使用简体中文。

- `npm run dev` 初始化隔离的本地 D1，并在 4178 启动 Next 开发环境。
- `npm run preview` 运行本地 D1 迁移，构建 OpenNext，并在 4177 启动实际 workerd。
- `npm run check` 一次执行类型检查及所有单元和业务回归。`npm test` 直接测试当前计算引擎、组件及 Worker 源码。
- `npm run build:cloudflare` 后用 `npm run preview:e2e` 在 4179 启动全新的本地 D1 和 workerd，再在另一个终端运行 `npm run test:e2e`。首次运行需准备 Playwright Chromium。

开发和预览共用 `.migration/preview-state` 中的本地 D1，默认使用模拟付款。端到端测试每次使用单独的本地数据库。公开页面使用 `https://usetoolbox.link` 作为规范网址。若正式 Worker 配置了 `SITE_URL` 覆盖值，收款域名需与正式站点一致。

Playwright 覆盖公开目录、旧链接、无 JavaScript 首屏、登录弹窗、草稿与计算输入的生命周期，以及隔离 D1 中的申请、审核、模拟付款、收据、延期与下架。

Cloudflare Workers Builds 的构建命令使用 `npm run build:cloudflare:production`，部署命令使用 `npm run deploy:cloudflare:production`。生产配置对应现有的 `toolbox` Worker 和 `toolbox-db`，保留控制台的域名关联、Dodo 商品变量和支付密钥。数据库迁移与应用部署分开执行。

## 项目结构

- `app/` 与 `components/`：页面、公共布局、SEO 与共享交互。
- `features/`：资源导航、35 个计算器、用户与管理工作区。
- `data/`、`i18n/`、`styles/`：内置资源、文案、主题和组件样式。
- `src/worker/`、`lib/`、`migrations/`：D1、权限、付款和领域 API，由同一个 OpenNext Worker 处理。
- `test/`、`tests/`：原有回归样本与迁移、端到端验证。

计算器目录、独立路由及站点地图共用 `features/calculators/registry.ts`。分类排序在注册表维护，名称和说明在 `i18n/calculators.ts` 维护。套餐周期和展示天数规则在 `src/shared/types.ts` 维护。

## 隐私与数据

- 本地处理：搜索、筛选和排序均在浏览器本地完成，输入的关键词不会发送到任何服务。
- 工具计算：所有计算在浏览器本地完成，数字和订阅名称不会上传或持久保存；刷新页面后恢复默认输入。
- 访问统计：资源导航、工具目录、全部计算器和 404 页面均接入同一 VibeCafé 产品的统计，上报页面浏览事件，点击计算场景按钮切换网址也会计数。脚本通过 localStorage 保存随机访客标识，上报数据包含统计认证标识、访客标识和事件类型，不包含页面网址、搜索词或计算输入，也不使用 Cookie；浏览器启用“请勿跟踪”或“全局隐私控制”时不会上报。当前脚本汇总产品访问量，不提供按页面网址拆分的统计。
- 跳转访问：站点卡片直接指向目标网站，不经过中间跳转页面；目标网站的数据处理由其自身隐私政策说明。
- 第三方资源：站点图标通过 Google 图标服务加载，会向该服务发送目标站点域名；页面字体通过 Google Fonts 加载。

## 内容边界

- 站点名称与描述由本项目整理，仅说明主要用途；与收录站点及其运营方无隶属关系，收录不代表推荐。
- 外部站点的可用性和服务质量由各站点运营方负责。
- 计算结果基于输入和简化假设，仅用于估算与规划，不构成财务、税务、法律或投资建议。
- “订阅服务”分类中的部分链接包含邀请码或推广参数，使用前请自行确认服务内容、价格和适用条款。
- 标注“推广”的卡片为赞助或联盟内容，与普通收录区分展示；推广申请经管理员审核，本站保留拒绝或下线的权利。

## 许可协议

本项目代码和项目自有文档依据 [MIT License](./LICENSE) 发布，允许使用、修改、分发和商业使用，但须保留许可证与版权声明。

收录的第三方站点、名称、图标、服务和内容不因被本项目链接而自动纳入 MIT License，各站点适用其自身条款和权利声明。

## 反馈与贡献

- 功能问题、改进建议和失效链接可提交到 [GitHub Issues](https://github.com/KrelinnBios/Toolbox/issues)。反馈失效链接时，请附上站点名称和原网址。
- 商务合作、账单或隐私相关问题请发邮件至 [hello@usetoolbox.link](mailto:hello@usetoolbox.link)。
- 申请免费收录或首页推广，请登录 Toolbox 后使用 [提交网站](https://usetoolbox.link/advertise#apply)。提交后可在 [申请记录](https://usetoolbox.link/account/applications) 查看审核进度。
