# AGENTS.md

本文件适用于 Toolbox 仓库。使用中文沟通。修改前查阅 README、适用的 AGENTS.md 和对应的行为边界。

## 项目结构

- `app/` 是 Next.js App Router 的页面、SEO 与唯一公开 API 入口。
- `components/` 管理公共布局、目录和表单组件。`features/` 管理资源、计算器、用户账户和管理后台。
- `i18n/` 管理既有界面文案。`data/resources.ts` 管理内置站点。
- `src/worker/` 是 OpenNext 运行的业务 API 和数据库访问层。原有 D1 迁移位于 `migrations/`。
- `styles/` 保留品牌视觉、字体、响应式布局和滚动条样式。Next 管理编译资源版本。
- `test/` 保留计算与 Worker 回归，`tests/` 包含迁移一致性和 Playwright 用例。

## 约束

- 保留 16 个现有分类及细分小组、35 个工具和所有旧公开路径兼容性。工具公式使用纯 TypeScript；计算输入不发送到服务端。
- 账户、审核和管理员权限由服务端校验。沿用 D1 的参数化查询、标识符和密码哈希。端到端测试使用独立的本地数据库和模拟付款。
- 用 README 的命令做本地验证。提交摘要和描述使用中文，并保留 Codex 署名。部署和修改正式 D1 前须获得明确授权。真实密钥及个人数据不得提交到 Git。
- 不擅自补充产品规则。现有样式、无障碍、统计与排序细节见 [行为边界](docs/agent/site-contracts.md)。
