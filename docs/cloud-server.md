# Cloud Server

`cloud_server/` 是平台账号、订阅、工作台/设备绑定、平台 Provider Key 池、Key 租约和用量上报的云端控制面。

## 部署形态

- 运行时：Cloudflare Worker。
- 数据库：Cloudflare D1，绑定名固定为 `DB`。
- 配置：`cloud_server/wrangler.jsonc`。
- Schema：`cloud_server/migrations/0001_init.sql` 和后续 D1 migration。

本阶段不再使用 Express、Prisma 或文件存储作为云端服务实现。`local_server/` 不能直连 D1，只能通过 `/api/cloud/*` 调用云端 API。

## 核心接口

- `POST /api/cloud/auth/register-code/request`：请求平台注册邮箱验证码，返回一次性 `verificationToken`。
- `POST /api/cloud/auth/register`：校验邮箱验证码后创建平台账号，并自动创建默认工作台和 owner membership。
- `POST /api/cloud/auth/login`：平台账号登录。
- `POST /api/cloud/auth/password-reset/request`：请求密码重置验证码，返回一次性 `resetToken`。
- `POST /api/cloud/auth/password-reset/confirm`：使用邮箱、验证码、`resetToken` 和新密码完成密码重置。
- `POST /api/cloud/auth/refresh`：刷新云端 session。
- `GET /api/cloud/me`：返回账号、工作台、membership 和订阅快照。
- `GET /api/cloud/workspaces`：返回当前账号可访问的工作台。
- `POST /api/cloud/workspaces`：创建新工作台。
- `POST /api/cloud/workspaces/:id/bind-device`：绑定本机设备到工作台。
- `GET /api/cloud/subscription`：返回当前账号最新订阅。
- `POST /api/cloud/ai/credential-leases`：订阅用户领取短期平台 Key 租约。
- `POST /api/cloud/ai/usage-reports`：上报 AI usage。
- `GET/POST/PATCH /api/cloud/admin/provider-keys`：管理平台 Provider Key 池，需要 `x-qiuge-admin-token`。
- `GET/POST/PATCH /api/cloud/admin/subscriptions`：查看、手动创建和更新订阅，需要 `x-qiuge-admin-token`。

## 网站后台

`qiuge-helper-site/` 提供静态后台入口 `/admin`，生产地址为 `https://qiugeapp.zhangqiu.pro/admin`。

后台直接调用 `cloud_server` Worker：

- Cloud Server：`https://qiuge-cloud-server.zhangqiu-ai.workers.dev`
- 登录方式：平台账号邮箱、密码和 Cloud admin token。
- 首次使用：可在 `/admin` 的首次创建表单创建平台账号；该账号不等于后台权限，后台操作仍必须提供 Cloud admin token。
- 本地存储：浏览器 localStorage 只保存后台会话 token 和 admin token，不保存 Provider Key 明文。
- 管理能力：查看当前账号、工作台、membership、订阅快照；创建和停用 Provider Key；查看、创建和更新账号订阅。

后台是 Docusaurus 静态页面，不连接本地 `local_server/`，也不直连 D1；所有管理动作都通过 `/api/cloud/*` 完成。

## 桌面端平台账号

桌面端注册、登录、忘记密码和重置密码都通过 `cloud_server` 完成。普通用户注册需要邮箱验证码、邮箱、密码和可选显示名称，不需要 Admin Token 或邀请码。

云端认证成功后，桌面端会调用本机 `local_server` 的 `POST /api/v1/auth/cloud-session`，用 cloud token 校验 `/api/cloud/me`，再创建或更新本地 `users` 工作台成员镜像和 `workspace_membership_cache`。本地业务 API 继续使用本地 JWT 和 `/api/v1/*` 路径。

本地后端启动迁移完成后，会额外校验并修复云端会话绑定依赖的本地表结构，包括 `users` 的云端身份字段和 `workspace_membership_cache` 的账号、工作台、membership、权限、订阅快照与时间字段。这样旧版本或半迁移生产库不会因为缓存表缺列而在登录/注册后返回“云端会话绑定失败”。

如果云端注册或登录成功但 `local_server` 未启动，客户端必须提示“平台账号已创建/登录成功，但本地功能服务未启动，请重新打开应用或检查本地服务”，避免把本地连接失败误报为平台注册失败。

## 邮件配置

密码重置验证码通过 Resend 发送。Worker 需要以下配置：

- `RESEND_API_KEY`：Cloudflare Worker secret，Resend API Key。
- `MAIL_FROM`：发件人，默认 `QiuGe Helper <no-reply@qiugeapp.zhangqiu.pro>`，该域名必须先在 Resend 完成验证。

未配置 `RESEND_API_KEY` 时，验证码请求返回 `CLOUD_MAIL_NOT_CONFIGURED`，不会回退到本地接口。自有发件域名未验证时，Resend 会拒绝 `no-reply@qiugeapp.zhangqiu.pro` 发信，接口返回 `CLOUD_MAIL_SEND_FAILED`；`onboarding@resend.dev` 只适合临时发给 Resend 账号自己的邮箱，不能作为普通用户验证码发件人。

## Key 下发约束

`managed-direct-unsafe` 是过渡模式。Worker 从 D1 Key 池选择启用的 Provider Key，返回短期租约：

```json
{
  "lease_id": "lease_xxx",
  "provider_id": "openai",
  "api_key": "provider-key",
  "expires_at": "2026-05-03T10:00:00.000Z",
  "allowed_models": ["gpt-4.1"],
  "capabilities": ["chat"],
  "quota_hint": {
    "dailyLimit": 1000,
    "monthlyLimit": 30000,
    "leaseTtlSeconds": 7200
  }
}
```

客户端必须把该 Key 放入短期 vault，不写入 BYOK 配置，不提供明文查看入口。未来切换到 `managed-cloud` 时，前端入口不变，只替换策略和执行器。

## 本地命令

- `npm run cloud_server:typecheck`
- `npm run cloud_server:test`
- `npm run cloud_server:dev`
- `npm run cloud_server:deploy`
