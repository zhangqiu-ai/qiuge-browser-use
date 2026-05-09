# AI 执行模式

AI 请求统一使用执行模式表达底层调用策略。

## 模式

- `auto`：默认模式，优先解析为 `byok-local`；没有用户自有 Key 且订阅有效时可解析为 `managed-direct-unsafe`。
- `byok-local`：用户自带 API Key，由 Electron 本地执行层调用模型。
- `managed-direct-unsafe`：平台 Provider Key 池签发短期租约，客户端短期缓存后本地直连 Provider。该模式明确接受 Key 可被提取的 MVP 风险。
- `managed-cloud`：系统订阅代调用预留模式，当前返回 `AI_MANAGED_CLOUD_DISABLED`，不做服务端转发。

## 控制平面

服务端 `local_server/src/ai/control-plane` 负责解析执行策略。平台账号、订阅、Provider Key 租约和离线授权由 Cloudflare Worker 版 `cloud_server/` 管理，数据库使用 Cloudflare D1。

前端在启动 AI 助手或翻译流前会调用 `/api/v1/ai/execution/policy`。优先级是用户 BYOK Key、平台 Key 租约、本地模型或错误提示。显式请求 `managed-cloud` 时仍返回 409 与 `AI_MANAGED_CLOUD_DISABLED`，不会静默回退到 BYOK。

## Usage lifecycle

- `POST /api/v1/ai/usage-records` 在模型调用前创建 `started` 审计记录。
- `PATCH /api/v1/ai/usage-records/{id}` 在完成、失败或取消后更新状态。
- 本地 usage 继续落库；包含 `accountId`、`workspaceId`、`membershipId`、`leaseId`、`credentialSource` 的记录异步上报到 `cloud_server`。

## 后续启用 managed-cloud 的最低要求

- 平台 Provider Key 只能存在服务端。
- 必须补齐 quota、usage、cost、fallback 和审计。
- 前端仍只发统一 AI 请求，不直接选择具体供应商密钥来源。
