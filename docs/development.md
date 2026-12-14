# Toolbox 开发与运维

## 本地开发与测试

需要 Node.js 24 或更新版本。首次运行先执行 `npm ci`。

- `npm run dev` 初始化本地 D1，并在 [4178](http://127.0.0.1:4178/) 启动 Next.js。
- `npm run preview` 应用本地 D1 迁移、构建 OpenNext，并在 [4177](http://127.0.0.1:4177/) 启动 Cloudflare Workers 本地预览。
- `npm run check` 执行类型检查与回归测试；`npm test` 单独运行测试。
- 端到端测试：先执行 `npm run build:cloudflare`，再执行 `npm run preview:e2e`（4179），另开终端运行 `npm run test:e2e`。首次需准备 Playwright Chromium。

开发和预览共用 `.migration/preview-state` 中的本地 D1，默认使用模拟付款。端到端测试使用独立数据库。

## 部署

Cloudflare Workers Builds 使用 `npm run build:cloudflare:production` 构建，使用 `npm run deploy:cloudflare:production` 部署。生产配置对应 `toolbox` Worker 和 `toolbox-db`，保留 Cloudflare 控制台中的域名绑定、Dodo 商品变量和支付密钥。数据库迁移与应用部署分开执行。

正式站点为 `https://usetoolbox.link`。若设置 `SITE_URL` 覆盖值，收款域名需与正式站点一致。

## 预建管理员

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

## 路由与搜索收录

- `/tools.html` 重定向到 `/tools`；`/tools?tool=…` 跳转到对应计算器，并保留其他参数和锚点。
- `/tools/<slug>` 是计算器的规范路径。路由、目录与站点地图共用 `features/calculators/registry.ts`。
- 部署后检查 [站点地图](https://usetoolbox.link/sitemap.xml) 与 [robots.txt](https://usetoolbox.link/robots.txt)。后台、账号、登录、商业合作、条款和隐私页不纳入搜索索引。

代码结构见 [AGENTS.md](../AGENTS.md)，站点、统计和交互约束见 [站点行为边界](agent/site-contracts.md)。
