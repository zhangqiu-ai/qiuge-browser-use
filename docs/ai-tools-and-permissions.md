# AI Tools 与权限

当前版本只交付隐藏底座，不开放 AI Tools 用户入口，也不允许 Agent 自动执行本地文件工具。

## 已定义工具

- `searchFiles`：本地文件搜索，权限 `file:search`。
- `readFile`：本地文件读取，权限 `file:read`。
- `writeFile`：本地文件写入，权限 `file:write`，必须确认。
- `openFile`：打开本地文件，权限 `file:open`，必须确认。
- `generateImage`：图片生成，权限 `ai:image:generate`。
- `summarizeFolder`：目录总结，组合 `file:search`、`file:read`、`ai:text:generate`。

## 执行边界

- Tool definition 位于 `shared/ai/tools`。
- 本地 registry 位于 `electron/ai-runtime/tools`。
- 云端 registry 位于 `local_server/src/ai/tools`。
- 当前 `callTool` 固定返回 shared 错误码 `AI_TOOL_EXECUTION_DISABLED`，避免未完成的写文件、打开文件能力被模型触发。
- Skill 执行固定返回 `AI_SKILL_EXECUTION_DISABLED`。MCP v1 只列空 registry，不启动外部 server。

## 后续开放 writeFile 的要求

开放前必须具备 dry run、diff preview、用户确认、可写目录白名单和覆盖策略。
