# Toolbox 架构决定

- 公开路由使用 Next.js App Router。首屏由服务端输出目录、工具说明和输入初值。搜索、场景、计算与输入状态在浏览器处理。
- 开放资源数据位于 `data/resources.ts`。用户提交、审核、订单和流量通过原 D1 数据结构持久化。
- Cloudflare 只有一个 OpenNext Worker 入口。`app/api/[...path]` 调用领域路由，后者复用现有 Hono API 和数据访问层。公开页面和工作区不再走 Hono 的 HTML 代理。
- 账号沿用 PBKDF2-HMAC-SHA256 和 HttpOnly Cookie。需要登录与管理员权限的工作区在服务端检查，API 独立检查相同权限。
- 迁移环境固定使用隔离的本地 D1 和模拟支付。现有正式域名仍为公开页面的 canonical 来源。
- 旧视图与计算接口的测试样本保存在 `test/fixtures/legacy`，生产构建的入口不引用它们。
