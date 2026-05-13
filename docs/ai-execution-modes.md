# AI 执行模式

AI 请求统一使用执行模式表达底层调用策略。

## 模式

- `auto`：默认模式；联网登录且订阅有效时优先解析为 `managed-direct-unsafe`，否则解析为 `byok-local`。
- `byok-local`：用户自带 API Key，由 Electron 本地执行层调用模型。
- `managed-direct-unsafe`：平台 Provider Key 池签发短期租约，客户端短期缓存后本地直连 Provider。该模式明确接受 Key 可被提取的 MVP 风险。
- `managed-cloud`：系统订阅代调用预留模式，当前返回 `AI_MANAGED_CLOUD_DISABLED`，不做服务端转发。

## 控制平面

服务端 `local_server/src/ai/control-plane` 负责解析执行策略。平台账号、订阅、Provider Key 租约和离线授权由 Cloudflare Worker 版 `cloud_server/` 管理，数据库使用 Cloudflare D1。

前端在启动 AI 助手或翻译流前会调用 `/api/v1/ai/execution/policy`。订阅用户界面只展示“通用 AI”，隐藏 Provider 和模型选择；设置页也不展示 `AI 模型` 和 `Agents` 分类，避免订阅用户接触 BYOK 和 Agent 细节。本地运行时再按能力类型向云端领取 `chat`、`translation` 或 `image` 的短期 Key 租约，renderer 会对未过期租约做短期内存缓存并保留 60 秒过期保护。非订阅用户继续使用 BYOK Provider 配置。显式请求 `managed-cloud` 时仍返回 409 与 `AI_MANAGED_CLOUD_DISABLED`，不会静默回退到 BYOK。

离线免登录身份会得到 `requiresOnlineLogin = true` 的策略结果。AI 对话、翻译和图片生成界面必须显示遮挡层并阻止请求云端订阅、路线或 Key 租约；其他本地功能继续按本地 JWT 使用。

## 每日额度

订阅用户使用 `managed-direct-unsafe` 时，Key 租约接口不再同步扣减云端每日额度；AI 对话、图片生成和智能翻译成功完成后才静默上报 `ai_chat`、`ai_image` 或 `ai_translation` 用量。桌面端会读取 `/api/cloud/quota` 展示当前有效额度，并用本地 pending 与每日每能力 1 次软超额做乐观门禁；账号额度为 `0` 时仍立即阻断。额度按北京时间自然日重置，并支持后台全局默认和单账号覆盖；修改额度不会清零当天已用量。

## Usage lifecycle

- `POST /api/v1/ai/usage-records` 在模型调用前创建 `started` 审计记录。
- `PATCH /api/v1/ai/usage-records/{id}` 在完成、失败或取消后更新状态。
- 本地 usage 继续落库；包含 `accountId`、`workspaceId`、`membershipId`、`leaseId`、`credentialSource` 的记录异步上报到 `cloud_server`。

## 后续启用 managed-cloud 的最低要求

- 平台 Provider Key 只能存在服务端。
- 必须补齐 quota、usage、cost、fallback 和审计。
- 前端仍只发统一 AI 请求，不直接选择具体供应商密钥来源。
