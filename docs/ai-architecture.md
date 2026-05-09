# AI 架构说明

本文记录 `qiuge-helper` 的 AI 底座分层。当前交付目标是生产级架构预留，不改变现有用户可见 AI 助手、图片生成和翻译流程。

## 分层

- `shared/ai/`：跨端协议层，只放纯 TypeScript 类型、默认 Provider、Agent、Skill、Tool、MCP、Prompt 定义，不依赖 React、Electron、Express 或 Prisma。
- `electron/ai-runtime/`：本地执行层，负责 BYOK API Key、安全解密、Provider 调用、流式事件、本地 Tools/Skills/MCP 注册骨架。
- `local_server/src/ai/`：服务端控制平面和云端预留，负责执行模式决策、订阅代调用预留、usage/tool/skill/mcp 审计数据模型和 repository。
- `cloud_server/`：Cloudflare Worker + D1 云端控制面，负责平台账号、订阅、工作台 membership、设备绑定、Provider Key 池、短期 Key 租约和 usage 上报。
- `frontend/ai/`：前端 AI 调用封装、状态与适配层。AI 助手和翻译启动模型调用前会先进入 `startAiExecution`，解析执行策略并创建 usage 审计记录，再调用兼容 IPC。

## 当前执行模式

- `auto` 默认解析为 `byok-local`。
- `byok-local` 使用 Electron 主进程读取本机加密 API Key 后调用 Provider。
- `managed-direct-unsafe` 使用 `cloud_server` 签发的短期平台 Key 租约，本地短期 vault 缓存后直连 Provider。
- `managed-cloud` 已有错误码与控制平面预留，但默认未启用实际云端调用。

## 执行入口

- 新请求统一组装为 `AiExecutionRequest`，包含 `streamId`、`agentId`、`capability`、Provider、模型、消息和元数据。
- Electron `localAiExecutor.execute` 是本地 BYOK 的主执行入口；旧 `AiStreamRequest` 仅作为兼容 adapter 输入。
- usage audit 在模型调用前写入 `started`，并在 `done`、`error`、`cancelled` 后更新为最终状态。

## 保持不变

- Provider 执行链路不通过明文 API Key IPC 获取密钥，只在 Electron 主进程 vault 内部解密。设置页保留用户显式查看已保存 API Key 的兼容入口。
- Provider 调用仍在 Electron 主进程侧完成。
- AI 助手、智能翻译、图片生成的现有 IPC channel 和 HTTP API 保持兼容。
- Tools、Skills、MCP 有定义和 registry，但不暴露用户入口，不参与 Agent 自动执行。
