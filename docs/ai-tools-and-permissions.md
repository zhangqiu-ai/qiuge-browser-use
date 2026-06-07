# AI Tools 与权限

当前版本开始补齐 Agent Runtime 使用的受控工具底座。AI Tools 仍不开放独立用户入口，本地文件工具仍不允许 Agent 自动执行；业务只读工具和业务草稿工具通过 local server 权限校验和审计入口受控执行，默认不再打断用户审批。

## 已定义工具

- `searchFiles`：本地文件搜索，权限 `file:search`。
- `readFile`：本地文件读取，权限 `file:read`。
- `writeFile`：本地文件写入，权限 `file:write`，必须确认。
- `openFile`：打开本地文件，权限 `file:open`。
- `generateImage`：图片生成，权限 `ai:image:generate`。
- `summarizeFolder`：目录总结，组合 `file:search`、`file:read`、`ai:text:generate`。
- `searchCustomers`：查询客户摘要，权限 `data:view`，模块 `customers_management`，风险 `read-sensitive`。
- `searchMolds`：查询模具摘要，权限 `data:view`，模块 `mold_list`，风险 `read-sensitive`。
- `searchQuotations`：查询报价摘要，权限 `mold:quotation:read`，模块 `quotations_management`，风险 `read-sensitive`。
- `deleteQuotations`：按受限条件删除报价单，当前仅支持“没有客户名 / 客户无法解析”的报价单，权限 `mold:quotation:delete`，模块 `quotations_management`，风险 `business-mutation`，必须确认。
- `searchTasks`：查询工作任务摘要，权限 `job_task:read`，模块 `regular_tasks`，风险 `read-sensitive`。
- `getConversationContext`：读取当前 AI 会话必要上下文，不跨用户、不跨会话，风险 `read-public`。
- `createTaskDraft`：生成任务创建草稿，权限 `job_task:create`，模块 `regular_tasks`，风险 `write-draft`。
- `updateTaskStatusDraft`：生成任务状态变更草稿，权限 `job_task:update`，模块 `regular_tasks`，风险 `write-draft`。
- `addTaskNoteDraft`：生成任务备注草稿，权限 `job_task:update`，模块 `regular_tasks`，风险 `write-draft`。
- `createFollowUpReminderDraft`：生成跟进提醒草稿，权限 `recurring_task:create`，模块 `recurring_tasks`，风险 `write-draft`。
- `generateQuotationDraft`：生成报价说明、条款、字段建议和明细建议，权限 `mold:quotation:create`，模块 `quotations_management`，风险 `write-draft`。金额、公式和明细只作为建议返回，必须由用户在报价工作台确认后才会写入正式报价单。新建或编辑正式报价基础信息时优先走业务编辑草稿工具链，审批后只写基础信息；模板字段、自定义费用和预估总额仍保存为 `AI 建议`，不会绕过报价测算。报价模板创建/编辑不走该工具直接落库，而是通过 `prepareBusinessEditDraft` 生成 `quotationTemplate.create/update` 草稿，用户在对话表格中确认后再由 `applyBusinessEditDraft` 保存。

## 执行边界

- Tool definition 位于 `shared/ai/tools`。
- 本地 registry 位于 `electron/ai-runtime/tools`。
- 云端 registry 位于 `local_server/src/ai/tools`。
- 云端业务工具通过 `/api/v1/ai/tools` 和 `/api/v1/ai/tools/call` 暴露给受控 Runtime 使用，执行前会做 schema 校验、权限校验、风险校验和 `ai_tool_call` 审计。
- AI 助手输入区提供 Agent 权限模式，默认 `manual`（手动）。`manual` 会要求用户先手动授予带业务权限或高风险的工具执行权限；`smart` 沿用系统风险判断，只对高风险变更确认；`full-access` 在不绕过账号角色权限和模块授权的前提下自动允许工具确认。
- AI 工具模块校验优先使用当前用户的云端套餐/模块授权；本地用户或无云端授权快照时回退到本机启用的系统模块，确保页面可用的业务模块在对话工具中保持一致。
- `read-public`、`read-sensitive` 和 `write-draft` 工具默认按权限直接执行并写入审计；业务草稿工具只生成草稿/变更摘要，不直接写入正式业务数据。报价业务草稿遵循分层边界：基础信息、产品模具信息、备注和条款可在审批后写入报价单；模板测算字段、自定义费用、公式结果和总额不得由 Agent 直接写入正式报价，只能作为建议保存并由用户在报价工作台应用。报价模板草稿属于独立 `quotationTemplate` 业务编辑实体，可定义基本信息字段、测算字段和公式，但正式保存仍必须经过用户确认、权限校验、模板 schema 校验和模板服务层处理。
- 当前文件编辑/删除类工具和正式业务变更工具需要显式确认。`writeFile` 以及后续 `deleteFile` 等文件变更工具、`deleteQuotations` 等正式业务变更工具在未批准时返回 `waiting_confirmation`，并在传入 `runId` 时创建 `ai_agent_approval`；前端会立即以置顶弹窗询问，审批中心保留兜底处理入口。
- 报价删除工具只执行窄条件批量删除：当前仅允许删除客户名为空或客户记录无法解析的报价单，并复用报价删除保护；已关联模具、项目或产品的报价单会跳过并返回原因，避免确认后陷入纯文本回复而不执行动作。
- Agent Loop 会在预算内多步调用工具。默认交互式预算为 5 个步骤、3 次工具调用、5 次模型调用和 180 秒；工作流可配置更高预算，但必须有明确上限。对于“随机生成 N 个测试报价”这类边界清晰的小批量业务写入，Runtime 会按数量提升本次 Run 的步骤和工具调用预算，并限制单次最多 5 个报价，避免全权模式下因默认交互预算过低而中断，同时保留防无限循环保护。
- AI 工作台提供审批决策、Agent Run 停止/暂停、工作流创建/编辑/启停/复制/手动触发/删除，以及业务记忆确认/停用/删除入口。
- 审批支持“本次允许”“本 Run 允许”“本工作流允许”。批准会更新 approval 与 tool call 审计并把 run 放回可恢复队列；拒绝非计划类工具调用时会同步把 tool call 标为 rejected，并把拒绝原因作为观察结果交回 Runtime 继续答复。拒绝计划审批会取消 run。计划审批会记录计划内文件变更工具集合，批准后可在对应范围内复用，新增文件变更工具仍需再次确认。
- 工具审批记录绑定 run、tool call、tool、风险等级、输入摘要和影响摘要；本地 Runtime 产生的临时 stepId 只进入 metadata，不作为数据库外键，避免渲染端 step 审计与主进程工具调用之间的竞态导致审批创建失败。
- 已确认业务记忆会按条数和长度限制注入 Prompt；用户显式“记住/remember”只会写入候选记忆，确认前不会参与模型上下文。
- 本地文件工具的风险等级为 `local-file`，云端 registry 会继续拒绝执行，避免未完成的写文件、打开文件能力被模型触发。
- Skill 执行会从 Electron `localSkillRunner` 转成 `AiExecutionRequest` 并进入 Agent Runtime；本地文件类 Skill 默认仍拒绝自动执行。可用本地服务 token 时会写入 `ai_skill_run` 审计。MCP v1 只列空 registry，不启动外部 server。

## 后续开放 writeFile 的要求

开放前必须具备 dry run、diff preview、用户确认、可写目录白名单和覆盖策略。
