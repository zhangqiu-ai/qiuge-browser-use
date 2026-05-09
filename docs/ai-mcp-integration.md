# AI MCP 集成预留

当前版本只提供 MCP 配置和适配层骨架，不连接外部 MCP server。

## 设计原则

- 内部 Agent 只识别统一的 `AiToolDefinition`。
- 外部 MCP tool 必须先通过 `mcpToolAdapter` 转换为内部工具定义。
- 本地 MCP 入口位于 `electron/ai-runtime/mcp`。
- 云端 MCP 入口位于 `local_server/src/ai/mcp`。

## 当前状态

- `shared/ai/mcp` 定义 MCP server config 与 tool mapping。
- Electron 和 Server 均有 registry/adapter 骨架。
- UI 不展示 MCP 设置入口。
- 不启动 MCP server，不保存外部 MCP 凭据。
