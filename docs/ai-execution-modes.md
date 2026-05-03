# AI 执行模式

AI 请求统一使用执行模式表达底层调用策略。

## 模式

- `auto`：默认模式，当前解析为 `byok-local`。
- `byok-local`：用户自带 API Key，由 Electron 本地执行层调用模型。
- `managed-cloud`：系统订阅代调用预留模式，当前返回 `AI_MANAGED_CLOUD_DISABLED`。

## 控制平面

服务端 `server/src/ai/control-plane` 负责解析执行策略。当前策略不会静默把 `managed-cloud` 回退到 BYOK，以免订阅代调用配置错误时误消耗用户自己的 Key。

前端在启动 AI 助手或翻译流前会调用 `/api/v1/ai/execution/policy`。`auto` 和 `byok-local` 返回允许执行；显式请求 `managed-cloud` 时返回 409 与 `AI_MANAGED_CLOUD_DISABLED`。

## Usage lifecycle

- `POST /api/v1/ai/usage-records` 在模型调用前创建 `started` 审计记录。
- `PATCH /api/v1/ai/usage-records/{id}` 在完成、失败或取消后更新状态。
- 当前只做审计，不做扣费、计费或订阅配额消耗。

## 后续启用 managed-cloud 的最低要求

- 平台 Provider Key 只能存在服务端。
- 必须补齐 quota、usage、cost、fallback 和审计。
- 前端仍只发统一 AI 请求，不直接选择具体供应商密钥来源。
