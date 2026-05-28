# AI 架构说明

本文记录 `qiuge-helper` 的 AI 底座分层。当前交付目标是生产级架构预留，不改变现有用户可见 AI 助手、图片生成和翻译流程。

## 分层

- `shared/ai/`：跨端协议层，只放纯 TypeScript 类型、默认 Provider、Agent、Skill、Tool、MCP、Prompt 定义，不依赖 React、Electron、Express 或 Prisma。
- `electron/ai-runtime/`：本地执行层，负责 BYOK API Key、安全解密、Provider 调用、Agent Runtime 编排、受限 Agent Loop、流式事件和本地 Tools/Skills/MCP 注册骨架。
- `local_server/src/ai/`：服务端控制平面和云端预留，负责执行模式决策、订阅代调用预留、usage/tool/skill/mcp 审计数据模型、Agent Run/Workflow/Memory repository 和受控业务工具执行。
- `cloud_server/`：Cloudflare Worker + D1 云端控制面，负责平台账号、订阅、工作台 membership、设备绑定、Provider Key 池、短期 Key 租约和 usage 上报。
- `frontend/ai/`：前端 AI 调用封装、状态与适配层。AI 助手和翻译启动模型调用前会先进入 `startAiExecution`，解析执行策略并创建 usage 审计记录，再调用兼容 IPC。

## 当前执行模式

- `auto` 默认解析为 `byok-local`。
- `byok-local` 使用 Electron 主进程读取本机加密 API Key 后调用 Provider。
- `managed-direct-unsafe` 使用 `cloud_server` 签发的短期平台 Key 租约，本地短期 vault 缓存后直连 Provider。
- `managed-cloud` 已有错误码与控制平面预留，但默认未启用实际云端调用。

## 浏览器调试桥

- 开发环境下，普通浏览器缺少 Electron IPC 时，AI 助手、图片生成和翻译流会通过 local server 的 `Local AI HTTP/SSE Bridge` 调试执行。
- 浏览器桥只允许 `localhost` / `127.0.0.1` 来源，并要求本地登录 token；生产环境默认不开放。
- 浏览器桥只支持 `managed-direct-unsafe` 的平台临时凭据，不读取 Electron `safeStorage` 中的 BYOK Provider Key，也不提供密钥保存、删除或明文查看能力。
- 浏览器桥中的 Agent Run 仍走同一套 local server 业务工具。对于已批准计划内的简单新增或字段编辑类业务请求，若平台模型暂时不可用，Runtime 可按动作注册表解析目标并生成可预览、可修改、需确认的编辑草稿；缺少新建必填字段时必须先追问并等待用户补齐，不先生成无效草稿；用户补齐时支持按追问字段顺序简写。该降级路径只写草稿，不写正式业务表。
- 如果用户反馈“草稿卡片未显示/重新生成”，Runtime 会从上一条回复提取草稿 ID，直接调用草稿预览工具重新发送草稿事件，不再进入普通模型回复流。
- 浏览器桥的 SSE 客户端以 `done` / `error` / `cancelled` / `run_failed` 作为流终止信号；`run_completed` 只代表 Agent Run 状态已完成，后续仍可能有收尾事件。
- Electron 应用内仍优先使用原 IPC runtime；浏览器桥不改变桌面端 BYOK、更新、窗口、文件、划词翻译、迷你窗口等系统能力边界。

## Agent Runtime

- 新请求统一组装为 `AiExecutionRequest`，包含 `streamId`、`agentId`、`capability`、Provider、模型、消息和元数据。
- 前端 `startAiExecution` 会在模型调用前创建或复用 `ai_agent_run`，并记录 `agentId`、`promptVersion`、`promptHash`、`capability`、`conversationId`、`runId` 和 `streamId`。
- Electron `localAgentRuntime` 是 Agent 编排入口；聊天、智能翻译和图片生成都会通过该入口登记 Agent Run，`localAiExecutor` 下沉为模型执行器。旧 `AiStreamRequest` 仅作为兼容 adapter 输入。
- 文本能力会进入受限 Agent Loop：Runtime 先生成可审计执行计划，必要时创建计划审批；随后模型判断是否需要工具，工具调用经 local server registry 校验权限、schema、风险、预算和审计后返回观察结果，Runtime 在预算内继续循环或输出最终答复。
- Agent 计划写入 `ai_agent_run.plan` 与 plan step，包含目标、步骤、预期工具、风险等级和预算摘要。计划审批批准后可在本次、本 Run 或本工作流范围内复用计划内工具授权；新增高风险步骤仍需要重新确认。
- 图片能力仍复用原图像执行器，但也写入 Agent Run/Step 生命周期事件。
- Electron 主进程维护活跃本地 Agent Run registry。应用退出前会取消活跃流、把 run 落库为 `interrupted`、保留可恢复 metadata，并把关联 usage 收口为失败状态；下次只能由用户在 Agent 工作台手动继续。
- usage audit 在模型调用前写入 `started`，并在 `done`、`error`、`cancelled` 后更新为最终状态。

## 工作流与记忆

- `ai_agent_workflow` 保存用户显式创建的 Agent 工作流；支持手动、定时和事件触发配置。
- `ai_agent_workflow_run` 保存单次触发历史。手动触发会创建 workflow run，预留 Agent Run，并由前端接入 Electron Runtime 执行；定时调度器在 local server 中按 `next_run_at` 生成排队 run，避免绕过审计。
- 事件触发通过 local server 服务层回调接入业务模块。当前任务临期调度器会触发 `task_due`，任务状态变更会触发 `task_status_changed`；匹配到的工作流仍只创建可审计 workflow run 和 Agent Run，不绕过 Runtime。
- `ai_memory_entry` 保存候选和已确认业务记忆。用户显式“记住/remember”会生成候选，只有用户在 AI 工作台确认后才会注入后续 Agent Prompt。记忆读取和管理按当前 server profile 与 workspace 标识筛选，敏感密钥、密码、验证码和短期租约类内容会被拒绝保存。
- `ai_skill_run` 保存显式 Skill 运行审计。Electron Skill Runner 会把 Skill 转成 Agent Runtime 请求，本地文件类 Skill 默认继续阻断。
- 工作流和记忆都绑定用户；后续云端代理接管时必须继续复用同一 run/step/tool/approval 审计链。

## 保持不变

- Provider 执行链路不通过明文 API Key IPC 获取密钥，只在 Electron 主进程 vault 内部解密。设置页保留用户显式查看已保存 API Key 的兼容入口。
- Provider 调用仍在 Electron 主进程侧完成。
- AI 助手、智能翻译、图片生成的现有 IPC channel 和 HTTP API 保持兼容；开发浏览器模式通过 HTTP/SSE 桥接事件，不要求浏览器连接 Electron IPC。
- Skills、MCP 有定义和 registry，但不暴露用户入口。业务 Tools 已进入受控 Agent Loop；本地文件和 shell 风险工具继续禁止自动执行。
