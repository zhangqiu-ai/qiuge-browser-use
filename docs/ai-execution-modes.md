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

开发浏览器模式下，`window.ipcRenderer` 不存在时，AI 执行流会切换到 local server 的 `/api/v1/ai/runtime/streams` 与 SSE 事件端点。该桥接只接受 `managed-direct-unsafe` 请求和本地登录 token，不读取本机 BYOK 密钥；非订阅或无平台凭据账号会得到明确错误，并需要回到 Electron 应用或登录平台账号后再试。

离线免登录身份会得到 `requiresOnlineLogin = true` 的策略结果。AI 对话、翻译和图片生成界面必须显示遮挡层并阻止请求云端订阅、路线或 Key 租约；其他本地功能继续按本地 JWT 使用。

## 每日额度

订阅用户使用 `managed-direct-unsafe` 时，Key 租约接口不再同步扣减云端每日额度；AI 对话、图片生成和智能翻译成功完成后才静默上报 `ai_chat`、`ai_image` 或 `ai_translation` 用量。桌面端会读取 `/api/cloud/quota` 展示当前有效额度，并用本地 pending 与每日每能力 1 次软超额做乐观门禁；账号额度为 `0` 时仍立即阻断。额度按北京时间自然日重置，并支持后台全局默认和单账号覆盖；修改额度不会清零当天已用量。

## Usage lifecycle

- `POST /api/v1/ai/usage-records` 在模型调用前创建 `started` 审计记录。
- `PATCH /api/v1/ai/usage-records/{id}` 在完成、失败或取消后更新状态。
- 本地 usage 继续落库；包含 `accountId`、`workspaceId`、`membershipId`、`leaseId`、`credentialSource` 的记录异步上报到 `cloud_server`。

## Agent Run lifecycle

- `startAiExecution` 在模型流启动前创建 `ai_agent_run`；工作流手动触发时会复用已预留的 Agent Run，避免同一次 workflow run 出现重复 run。
- Agent Run 创建时会记录当前 `workspace_id` 与 `server_profile_id`。恢复 run 前会校验当前工作台一致，不允许跨工作台或跨服务器入口继续执行。
- 用户可通过输入框中的“后台 Agent Run”入口显式把当前目标作为后台 run 启动；普通聊天不会由模型自行升级为后台任务。
- Agent Runtime 通过流式事件写入 step 状态：`run_started`、`step_started`、`model_delta`、`plan_proposed`、`plan_waiting_confirmation`、`tool_call_requested`、`tool_call_waiting_confirmation`、`tool_call_approved`、`tool_call_rejected`、`tool_call_result`、`step_completed`、`run_completed`、`run_failed`、`run_cancelled`、`run_paused`、`run_interrupted`。为兼容现有渲染层，Runtime 仍会同步发送 `text_delta` 和 `tool_result` 别名，但审计语义以 `model_delta` 与 `tool_call_result` 为准。
- 文本 Agent Run 会先生成可审计执行计划，并写入 `ai_agent_run.plan` 与计划 step。普通对话只展示低风险计划；后台 run、工作流、业务意图或显式要求确认时，会根据计划风险创建计划审批，批准后再继续执行。
- 文本 Agent Loop 默认交互预算为 5 个步骤、3 次工具调用、5 次模型调用、60 秒单步超时和 180 秒总时长。后台 run 与工作流可通过 `metadata.budget` 提供更高但有上限的步骤、工具、模型、单步超时、总时长、token 和费用预算。
- 需要确认的计划或工具会把 run 置为 `waiting_confirmation`，审批记录通过 `/api/v1/ai/agent-approvals` 决策。拒绝会取消本次 run；允许后 run 回到 `queued`，由前端或后续恢复器继续接管。
- 审批范围可选择 `once`、`run` 或 `workflow`。Runtime 再次请求同一工具时会优先复用未过期的 run/workflow 级 approval，避免同一 run 内重复打扰用户。用户拒绝非计划类工具审批时，run 会带着拒绝观察结果回到可恢复队列，恢复后 Agent 必须在不使用该工具结果的前提下继续答复或说明限制。
- 计划审批会记录计划内工具集合；当用户选择本次、本 Run 或本工作流允许时，Runtime 可在对应范围内复用该计划审批执行计划内工具，新增高风险工具仍需要重新确认。
- 应用退出前，Electron 会中断活跃的本地 Agent Run，把状态写为 `interrupted` 并保留 `requiresUserResume`、原 stream 和运行时长等 metadata。`interrupted` 不会静默恢复，下次启动后只能由用户在 AI 工作台手动继续。
- AI 工作台中的 queued/paused/interrupted run 可手动继续执行。继续时会复用原 `ai_agent_run`，新建必要的会话消息，并重新进入 Electron Agent Runtime。带 `queuedForAgentRuntime` 标记的工作流/事件 queued run 会由桌面端运行器接管，普通审批恢复不会被静默接管。
- 用户暂停运行时，前端会通过 Electron `pauseStream` 中止当前本地模型流，Runtime 发出 `run_paused`，Agent Run 与关联 workflow run 保持 `paused` 和可恢复状态，不会被误记为取消。
- 用户取消运行时，前端会优先取消 Electron stream，再把 Agent Run、关联 workflow run、待处理 approval 和等待中的 tool call 更新为 `cancelled`。
- 浏览器调试桥的暂停和取消通过 HTTP runtime 端点转发到同一流控制 registry；Electron 应用内仍走原 IPC channel。

## Workflow triggers

- 手动触发：前端创建 workflow run 与预留 Agent Run 后，立即调用 Electron Runtime 执行。
- 定时触发：local server 的 `AiAgentWorkflowScheduler` 每分钟检查 `enabled + active + schedule + next_run_at <= now` 的工作流，生成排队 workflow run 和 Agent Run，并推进下一次 `next_run_at`。首期支持每日、每周指定星期和自定义分钟间隔；创建前会检查 `dailyRunLimit`，超过每日预算后不再排队。
- 事件触发：`POST /api/v1/ai/agent-workflows/events/{eventType}` 会为当前用户匹配启用中的事件工作流并创建 workflow run。首批业务事件已接入 `task_due` 和 `task_status_changed`：截止日期提醒调度器发现临期/紧急/逾期任务时会触发 `task_due`，任务状态通过更新、接受、完成或归档动作变化时会触发 `task_status_changed`。事件 payload/metadata 标记来自同一 workflow 时会阻断，避免工作流自触发循环。

## 后续启用 managed-cloud 的最低要求

- 平台 Provider Key 只能存在服务端。
- 必须补齐 quota、usage、cost、fallback 和审计。
- 前端仍只发统一 AI 请求，不直接选择具体供应商密钥来源。
