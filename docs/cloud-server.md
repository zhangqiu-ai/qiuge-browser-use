# Cloud Server

`cloud_server/` 是平台账号、订阅、工作台/设备绑定、平台 Provider Key 池、Key 租约和用量上报的云端控制面。

## 部署形态

- 运行时：Cloudflare Worker。
- 数据库：Cloudflare D1，绑定名固定为 `DB`。
- 头像存储：Cloudflare R2，绑定名固定为 `AVATAR_BUCKET`，bucket 名为 `qiuge-cloud-avatars`，当前账号已创建 APAC 标准存储 bucket。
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
- `GET /api/cloud/me`：返回账号、工作台、membership、订阅和账号路由授权快照。
- `PATCH /api/cloud/me`：更新当前账号显示名、用户名和微信号。
- `GET /api/cloud/me/avatar`：返回当前账号头像；未上传头像时返回默认 SVG 头像。
- `PUT/POST /api/cloud/me/avatar`：上传当前账号头像，支持 JPG、PNG、WebP，最大 2MB，文件写入私有 R2 bucket。
- `POST /api/cloud/me/email-change/request`：向新邮箱发送邮箱变更验证码，返回一次性 `verificationToken`。
- `POST /api/cloud/me/email-change/confirm`：校验新邮箱验证码后更新登录邮箱。
- `GET /api/cloud/workspaces`：返回当前账号可访问的工作台。
- `POST /api/cloud/workspaces`：创建新工作台。
- `POST /api/cloud/workspaces/:id/bind-device`：绑定本机设备到工作台。
- `GET /api/cloud/subscription/plans`：返回可购买的订阅套餐，当前包含 `ai_monthly` 与 `ai_yearly`。
- `GET /api/cloud/subscription`：返回当前账号最新订阅。
- `POST /api/cloud/subscription/checkout`：创建模拟支付订单。
- `POST /api/cloud/subscription/payments/:id/complete`：完成模拟支付并创建或续期订阅。
- `POST /api/cloud/subscription/cancel`：取消当前有效订阅，取消后通用 AI 权益立即失效。
- `POST /api/cloud/ai/credential-leases`：订阅用户按 `chat`、`translation` 或 `image` 能力领取短期平台 Key 租约；租约签发不再同步扣减每日额度。
- `POST /api/cloud/ai/usage-reports`：上报 AI usage。
- `GET /api/cloud/quota`：返回当前账号的有效每日额度、今日已用、剩余量和北京时间重置时间。
- `POST /api/cloud/quota/reservations`：按 `quotaKey` 和 `amount` 扣减当前账号额度；AI 能力和局域网助手都在任务完成后静默上报实际用量。AI 调用可传 `allowOverage=true` 允许少量完成后超额，`limit=0` 仍会阻断。
- `GET /api/cloud/admin/overview`：返回后台总览指标、近期租约、近期用量、设备和审计日志，需要 `x-qiuge-admin-token`。
- `GET/PATCH /api/cloud/admin/accounts/:id?`：查看和更新平台账号显示名、用户名、状态、账号类型和单账号模块授权覆盖，需要 `x-qiuge-admin-token`。
- `GET/POST/PATCH /api/cloud/admin/workspaces/:id?`：查看、创建和更新工作台，需要 `x-qiuge-admin-token`。
- `GET/POST/PATCH /api/cloud/admin/memberships/:id?`：查看、创建和更新 workspace membership，需要 `x-qiuge-admin-token`。
- `GET /api/cloud/admin/provider-catalog`：返回后台创建 Provider Key 时可选的托管 Provider、模型、套餐、环境和轮换状态，需要 `x-qiuge-admin-token`。
- `GET /api/cloud/admin/entitlement-catalog`：返回后台账号授权编辑所需的账号类型、模块和路由目录，需要 `x-qiuge-admin-token`。
- `GET/POST/PATCH /api/cloud/admin/provider-keys/:id?`：管理平台 Provider Key 池，需要 `x-qiuge-admin-token`。
- `GET /api/cloud/admin/quota-policies`：查看全局默认额度，需要 `x-qiuge-admin-token`。
- `PATCH /api/cloud/admin/quota-policies/defaults`：更新全局默认额度，需要 `x-qiuge-admin-token`。
- `GET/PATCH /api/cloud/admin/accounts/:id/quota-policy`：查看或更新单个账号额度覆盖，需要 `x-qiuge-admin-token`。
- `GET/POST/PATCH /api/cloud/admin/subscriptions/:id?`：查看、手动创建和更新订阅，需要 `x-qiuge-admin-token`。
- `GET/PATCH /api/cloud/admin/sessions/:id?`：查看和撤销云端 session，需要 `x-qiuge-admin-token`。
- `GET /api/cloud/admin/devices`：查看设备绑定记录，需要 `x-qiuge-admin-token`。
- `GET /api/cloud/admin/provider-key-leases`：查看 Provider Key 租约，需要 `x-qiuge-admin-token`。
- `GET /api/cloud/admin/usage-reports`：查看 AI usage 上报记录，需要 `x-qiuge-admin-token`。
- `GET /api/cloud/admin/audit-logs`：查看后台审计日志，需要 `x-qiuge-admin-token`。

## 网站后台

`qiuge-helper-site/` 提供静态后台入口 `/admin`，生产地址为 `https://qiugeapp.zhangqiu.pro/admin`。

官网前台只承担产品宣传、下载、文档和更新日志，不在公共导航或页脚暴露后台入口。后台仍可通过 `/admin` 直达，并使用独立全屏控制台布局。

后台直接调用 `cloud_server` Worker：

- Cloud Server：`https://qiugeapi.zhangqiu.pro`
- 登录方式：平台账号邮箱、密码和 Cloud admin token。
- 首次使用：`/admin` 默认只展示登录表单；需要创建首个平台账号时，通过登录卡片内的“首次使用/First time”入口切换到创建模式，登录和创建不会同时出现在同一屏。该账号不等于后台权限，后台操作仍必须提供 Cloud admin token。
- 语言切换：后台提供中文/英文切换，切换结果保存在浏览器 localStorage，仅影响后台控制台文案，不改变云端数据。
- 本地存储：浏览器 localStorage 只保存后台会话 token 和 admin token，不保存 Provider Key 明文。
- 管理能力：查看后台总览、账号、工作台、membership、设备、session、订阅、Provider Key、额度、租约、usage 和审计日志；创建工作台、membership、Provider Key、订阅；更新账号、账号类型、单账号模块授权覆盖、工作台、membership、Provider Key、订阅状态、全局默认额度和单账号额度覆盖；撤销 session。
- 审计记录：后台的 POST/PATCH 管理动作会写入 `admin_audit_log`，记录 actor account、action、target type/id、metadata 和 created_at。

后台是 Docusaurus 静态页面，不连接本地 `local_server/`，也不直连 D1；所有管理动作都通过 `/api/cloud/*` 完成。

## 桌面端平台账号

桌面端注册、登录、忘记密码和重置密码都通过 `cloud_server` 完成。普通用户注册需要邮箱验证码、邮箱、密码和可选显示名称，不需要 Admin Token 或邀请码。

云端认证成功后，桌面端会先由 renderer 使用 cloud token 读取 `/api/cloud/me` 快照，再调用本机 `local_server` 的 `POST /api/v1/auth/cloud-session`。本地后端仍优先用 cloud token 自行校验 `/api/cloud/me`，再创建或更新本地 `users` 工作台成员镜像和 `workspace_membership_cache`；如果 Windows 生产环境中的 Node 子进程无法直连云端 API，但 renderer 已经成功取回同一 token 对应的云端快照，本地后端可在回环请求中使用该快照完成绑定兜底。本地业务 API 继续使用本地 JWT 和 `/api/v1/*` 路径。

加入局域网共享工作台时，桌面端在登录页“加入工作台”中先填写管理员提供的连接地址和工作台邀请码，校验目标 `/api/v1/workspace/identity` 后保存并激活远程工作台入口；随后云端登录、注册或离线使用会把该邀请码提交给目标 `local_server`。有效邀请码会直接创建或激活普通成员并签发目标工作台本地 JWT，不再创建待审批申请。本机默认工作台的 loopback 云端登录或个人离线登录不需要工作台邀请码，并会把该云端账号或当前设备的持久离线账号作为本机工作台管理员，用于生成连接信息和管理成员；离线账号再次登录时保留用户已编辑的用户名、昵称等本地资料。

云端账号的业务路由授权由账号全局字段控制，不按 workspace membership 拆分。`account.tier_key` 默认为 `free`，`module_allow_keys` 和 `module_deny_keys` 保存单账号模块覆盖，字段内容是 JSON 数组文本；最终有效模块为“账号类型基线 + allow - deny”，其中 deny 优先。`GET /api/cloud/me` 会返回：

```json
{
  "entitlement": {
    "tierKey": "free",
    "tierName": "免费",
    "moduleAllowKeys": [],
    "moduleDenyKeys": [],
    "effectiveModuleKeys": ["dashboard"],
    "allowedRouteKeys": ["dashboard"]
  }
}
```

本地 `local_server` 对 `identity_source=cloud` 的用户只读取 `workspace_membership_cache.offline_payload.entitlement` 生成 `permissions` 和 `allowed_route_keys`；快照缺失时按 `Free` 兜底。离线或本地用户继续使用本地邀请码、`invitation_activation` 和 `system_module_state` 生成授权结果。前端左侧导航始终只消费 `allowed_route_keys`，不直接判断邀请码或云端账号字段。

个人资料页的云端账号资料、头像、邮箱变更和密码重置都通过 `cloud_server`。头像对象不公开 R2 URL，只能经 `/api/cloud/me/avatar` 鉴权读取；没有自定义头像时 Worker 返回默认 SVG 头像，避免桌面端继续请求本地 `/api/v1/users/me/avatar` 并产生 404。邮箱变更必须先对新邮箱发送验证码，再用验证码确认更新登录邮箱。

本地后端启动迁移完成后，会额外校验并修复云端会话绑定依赖的本地表结构，包括 `users` 的云端身份字段和 `workspace_membership_cache` 的账号、工作台、membership、权限、订阅快照与时间字段。这样旧版本或半迁移生产库不会因为缓存表缺列而在登录/注册后返回“云端会话绑定失败”。

如果云端注册或登录成功但 `local_server` 未启动，客户端必须提示“平台账号已创建/登录成功，但本地功能服务未启动，请重新打开应用或检查本地服务”，避免把本地连接失败误报为平台注册失败。

## 生产云端测试账号

Codex 或自动化代理做生产云端后端 smoke test 时，只能复用固定测试账号 `codex-smoke@qiuge.local`。账号密码必须来自安全环境变量或用户提供，不能写入仓库、日志、文档或最终回复。

不要在生产环境通过注册接口创建带时间戳或临时前缀的测试账号，例如 `codex-test-<timestamp>@...`、`codex-smoke-<timestamp>@...`、`codex-admin-<timestamp>@...` 或 `acc_debug_<timestamp>@...`。注册流程测试应在本地 D1/Worker dev 环境完成；如果必须在生产环境验证注册，先获得用户明确批准，并在测试后清理账号、session、membership 和孤立 workspace。

## 邮件配置

密码重置验证码通过 Resend 发送。Worker 需要以下配置：

- `RESEND_API_KEY`：Cloudflare Worker secret，Resend API Key。
- `MAIL_FROM`：发件人，默认 `QiuGe Helper <no-reply@qiugeapp.zhangqiu.pro>`，该域名必须先在 Resend 完成验证。

未配置 `RESEND_API_KEY` 时，验证码请求返回 `CLOUD_MAIL_NOT_CONFIGURED`，不会回退到本地接口。自有发件域名未验证时，Resend 会拒绝 `no-reply@qiugeapp.zhangqiu.pro` 发信，接口返回 `CLOUD_MAIL_SEND_FAILED`；`onboarding@resend.dev` 只适合临时发给 Resend 账号自己的邮箱，不能作为普通用户验证码发件人。

## Key 下发约束

`managed-direct-unsafe` 是过渡模式。Worker 从 D1 Key 池选择启用的 Provider Key，返回短期租约。桌面端可不传 `providerId`，由 Worker 按订阅、能力、模型白名单、优先级和租约计数自动选择隐藏路线：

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
    "leaseTtlSeconds": 7200,
    "dailyQuotaKey": "ai_chat"
  }
}
```

未来切换到 `managed-cloud` 时，前端入口不变，只替换策略和执行器。

订阅 v1 只做模拟支付闭环：`ai_monthly` 为 9.9 元/月，`ai_yearly` 为 99 元/年，权益一致。当前桌面端前端只展示月付权益，并以免费赠送样式引导开通；云端仍保留年付计划定义，供后续运营恢复。支付订单完成后同套餐续期会按当前有效期顺延，切换套餐会停用旧订阅并创建新订阅。用户取消订阅会把当前有效订阅改为 `cancelled`，通用 AI 权益立即停止；v1 不做真实支付网关、自动续费、退款和发票流程。

客户端收到租约后只允许保存在 Electron AI Runtime 的内存请求对象中，不写入本地 vault、数据库、日志或消息 metadata。该模式不能做到服务端完全隐藏 Provider Key；安全边界依赖短 TTL、Key 轮换、供应商侧限额、租约审计和后续迁移到 `managed-cloud`。

Provider Key 池支持更细颗粒度的运营字段：

- `priority`：同一 Provider 下的选择优先级，数值越高越优先。
- `environment`：例如 `production`、`staging`，用于后台分组与运营识别。
- `notes`：后台备注，不下发给客户端。
- `expires_at`：Key 过期时间；过期 Key 不参与租约选择。
- `rotation_state`：例如 `current`、`warming`、`retiring`，用于轮换过程标记。
- `max_lease_ttl_seconds`：单个 Key 的最大租约 TTL；如果小于 Worker 默认 `LEASE_TTL_SECONDS`，实际租约 TTL 取更小值。

租约选择顺序：只在 `status = active` 且未过期的 Key 中选择，先匹配订阅套餐、模型和能力，再按 `priority DESC, lease_count ASC, created_at ASC` 排序。

后台新增 Provider Key 时必须与本地默认 AI Provider catalog 对齐。`providerId` 只能使用 OpenAI、Tuzi OpenAI、DeepSeek、GLM、Qwen、MiniMax 和 Kimi 等内置 Provider；`allowed_models` 为空表示不限模型，非空时只能选择该 Provider 的文本或图片模型；`capabilities` 允许 `text`、`chat`、`translation`、`vision` 和 `image`，其中 `text/chat/translation` 需要 Provider 支持文本能力，`vision` 需要 Provider 支持图片理解能力，`image` 需要 Provider 支持图片生成能力。带图片附件的 AI 对话会请求 `vision` 租约；Worker 只会从 Provider catalog 中声明支持 `vision` 的 Provider Key 里选择，避免落到只接受文本消息块的模型。后台表单通过 `/api/cloud/admin/provider-catalog` 渲染下拉选项，避免运营手写本地无法执行的 Provider Key 配置。

## 每日额度

每日额度按北京时间自然日重置，修改额度不会清零当天已用量。额度分为全局默认和账号覆盖两层：账号没有覆盖时使用全局默认；账号覆盖为 `0` 表示当天禁用该能力；账号覆盖清空后恢复继承全局默认。

当前 bucket：

- `ai_chat`：AI 对话，默认 100 次/天。
- `ai_image`：图片生成，默认 5 张/天。
- `ai_translation`：智能翻译，默认 500 次/天。
- `lan_upload`：局域网上传，默认 200 个文件/天。
- `lan_download`：局域网下载，默认 200 个文件/天。

Worker 使用 `quota_policy` 保存全局默认额度，`account_quota_policy` 保存账号覆盖额度，`quota_usage` 按 `account_id + quota_key + date` 记录今日已用。AI Key 租约只验证订阅、Provider Key、能力和模型，不在签发前扣减 `ai_chat`、`ai_translation` 或 `ai_image`；桌面端在模型流成功完成后通过 `/api/cloud/quota/reservations` 静默同步 1 次实际用量，并可对 AI bucket 传 `allowOverage=true` 接受保守软超额。局域网助手上传和下载同样不在点击或入队前做云端阻断校验，传输完成后再按实际完成文件数静默同步 `lan_upload` 或 `lan_download` 用量。调用方传入 `sourceEventId` 时，Worker 先写入唯一事件记录再扣减额度，避免同一 AI 流或同一批局域网传输重试时重复扣减。后台修改全局或账号额度都会写入 `admin_audit_log`。

## 本地命令

- `npm run cloud_server:typecheck`
- `npm run cloud_server:test`
- `npm run cloud_server:dev`
- `npm run cloud_server:deploy`
