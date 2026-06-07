# Agent 全系统编辑能力 PRD

本文记录 Agent 对业务系统执行新增、编辑和状态变更的能力范围、边界和验收规则。该能力已在本地实现并通过当前自动化检查；发布前仍以发行说明和实际版本为准。

## 状态

- 状态：已实现，待发布
- 目标版本：0.3.22（待发布）
- 目标级别：在现有 Agent Runtime 基础上补齐 L4 业务变更能力，并为 L4.5 工作流中的受控业务写入预留边界
- 依赖能力：
  - `docs/prd/03-待实现功能PRD.md` 中的 Agent Runtime、Agent Run、Approval、Tool Audit、Workflow、Memory 基础能力
  - 当前模块授权、角色权限、工作台隔离和服务端业务 Service 校验
- 目标用户：希望用自然语言让 AI 帮助录入、修改和整理业务数据的业务用户、管理员和生产管理人员
- 关键词：全系统编辑、业务动作注册表、草稿优先、差异预览、用户确认、服务层事务、审计追踪

## 当前实现进度

- 已落地共享动作注册表、字段级白名单、敏感字段/高风险字段/阻断字段策略，覆盖首批和第二批业务编辑动作。
- 已覆盖客户、供应商、项目、报价、报价模板、模具、模具开发、模具修改、产品、产品款式、产品装配关系、常规任务、循环任务、钢材、塑料、职务和职位类型的新增/编辑/状态类草稿能力。
- 已新增业务编辑草稿、字段变更、正式应用审计和职位类型持久化的 Prisma schema 与 migration。
- 已接入 local server 的草稿生成、实体解析、预览、正式应用、审批校验、模块/角色权限校验、并发冲突、幂等、应用锁和版本快照流程。
- 已接入 Agent 工具调用、业务编辑专用 skill、Prompt 注入防护、运行时业务编辑事件、聊天 Agent 工具白名单和工作流生成草稿边界。
- 已接入前端 Agent 工作台“编辑草稿”列表，支持按状态、实体类型、Agent Run 和创建时间筛选，并支持重新预览、修改草稿、拒绝、取消、全部拒绝可见草稿、复制摘要、打开记录和发起正式应用确认；AI 助手对话消息也展示草稿卡片，支持在对话内直接编辑结构化字段、重新预览并完成正式应用审批，不再要求跳转到工作台。
- 已接入应用成功后的业务页面 store 刷新，覆盖当前业务编辑实体。
- 已新增开发环境 AI 浏览器调试桥：普通浏览器缺少 Electron IPC 时，Agent Run、图片生成、翻译流和业务编辑工具可通过 local server HTTP/SSE 调试执行；该路径仅支持平台临时凭据，不读取本机 BYOK 密钥，也不开放文件、窗口、划词、迷你窗口等系统能力。
- 已为浏览器调试桥补充简单新增和字段编辑类业务兜底：已批准计划后，如果平台模型临时不可用，Runtime 可按动作注册表直接调用 `resolveBusinessEntity` / `prepareBusinessEditDraft` 生成可预览、可修改、需确认的草稿，避免“新建模具”“把产品 X 名称改成 Y”等基础调试被 Provider 503 阻断；缺少新建必填字段时先追问并等待用户补齐，补齐后继承上一轮上下文继续生成草稿；用户可按追问字段顺序简写回复，例如 `2026-002、手机后盖、本厂`；该路径不应用正式业务写入。
- 已补充单元测试和本地浏览器手工验证；当前通过 `npm test`、`npm run ts:check`、`npm run lint`、`npm run ui:check`、`npm run server:build`、`npx prisma validate --schema local_server/prisma/schema.prisma`。

## 背景

当前 Agent Runtime 已具备基础工具循环、业务查询工具、业务草稿工具和审批入口，但业务草稿只返回待确认内容，不会真正写入客户、模具、产品、任务、报价等正式业务表。

下一步需要把 Agent 从“能查询和生成建议”升级为“能在用户确认后调用系统既有业务能力完成编辑”。用户希望的不只是“新建模具、编辑模具、新建产品、编辑产品”，而是覆盖全系统主要业务实体的可控编辑能力。

该能力必须避免把模型变成任意数据库写入器。Agent 只能在显式注册的业务动作范围内工作，所有正式写入必须经过后端权限校验、业务规则校验、用户确认、服务层事务和审计。

## 产品目标

- 用户可以用自然语言描述业务变更，例如“给客户 A 新建一个模具”“把产品 X 的型号改成 Y”“为任务补充一条跟进备注”“帮我创建一个包含基本信息和测算公式的报价模板”。
- Agent 能根据当前用户权限查询必要上下文，生成结构化编辑草稿，并用可读差异展示将要新增或修改的字段。
- 用户可以在确认前查看、修改、拒绝或批准草稿。
- 用户批准后，系统通过对应业务 Service 执行正式写入，不允许模型直接拼 SQL、直接写 Prisma model 或绕过业务校验。
- 编辑能力覆盖主要业务模块，并通过统一动作注册表持续扩展，而不是为每个页面写一套独立 Agent 流程。
- 每次编辑都能追溯到 Agent Run、Step、Tool Call、Approval、草稿、正式写入结果和业务实体。
- 支持后台 Agent Run 和工作流生成编辑草稿；首期正式应用仍必须由用户明确确认。

## 非目标

- 不开放任意 SQL、任意 Prisma model 写入或“模型决定字段后直接落库”的通用后门。
- 不让 renderer 直接提交模型生成的业务写入请求；正式写入必须经 local server 受保护 API。
- 首期不开放删除、批量删除、物理清空、权限调整、用户停用、角色改权、邀请码变更、订阅变更、系统设置变更等高风险管理动作。
- 首期不开放本地文件写入、shell、外部通知发送、自动发邮件、自动发聊天消息等跨系统副作用。
- 首期不允许工作流在无人确认下直接执行正式业务写入；工作流可以生成草稿、等待确认或生成建议。
- 不要求一次性覆盖所有历史页面的每一个字段；必须以动作注册表分批开放，并清楚标注覆盖范围。

## 核心定义

### 全系统编辑

“全系统编辑”指覆盖业务系统中的主要实体新增、更新、状态变更、关联调整和备注追加能力，而不是无限制访问所有数据库表。

首期按业务实体开放，管理员/授权/系统配置类能力单独走高风险 PRD。

### 编辑动作

每个 Agent 可执行的正式变更都必须是一个注册动作。动作至少包含：

- 动作 ID，例如 `mold.create`、`mold.update`、`product.create`、`product.update`
- 实体类型，例如 `mold`、`product`、`customer`、`job_task`
- 操作类型：`create`、`update`、`status-change`、`append-note`、`link`、`unlink`
- 所属模块 key
- 所需权限码
- 输入 schema
- 草稿 schema
- 预览/差异生成方式
- 正式应用 handler
- 风险等级
- 是否允许后台生成草稿
- 是否允许工作流触发
- 是否必须用户确认
- 审计策略

### 编辑草稿

编辑草稿是 Agent 生成的结构化业务变更，不等于正式写入。草稿必须能被用户查看、修改、拒绝、批准和审计。

### 正式应用

正式应用是用户批准后由后端服务层执行的写入。正式应用必须重新校验权限、重新读取当前实体、检查并发冲突，再调用既有业务 Service 或新的受控 Service 方法完成事务。

## 功能范围

### 1. 编辑动作注册表

新增统一业务编辑动作注册表，建议目录：

- `shared/ai/edit-actions/`
- `shared/ai/edit-actions/actionIds.ts`
- `shared/ai/edit-actions/definitions/`
- `local_server/src/ai/edit-actions/`

动作定义建议类型：

```ts
export interface AiBusinessEditActionDefinition {
  id: string;
  entityType: string;
  operation:
    | "create"
    | "update"
    | "status-change"
    | "append-note"
    | "link"
    | "unlink";
  title: string;
  description: string;
  moduleKeys: string[];
  requiredPermissions: string[];
  riskLevel: "write-draft" | "business-mutation";
  draftInputSchema: JsonSchema;
  applyInputSchema: JsonSchema;
  canCreateDraftInBackground: boolean;
  canApplyInBackground: false;
  allowWorkflowDraft: boolean;
  requiresApproval: true;
  conflictPolicy: "updated-at" | "version" | "none";
  idempotencyScope: "draft" | "draft-and-entity";
  auditStrategy: "field-diff" | "summary-and-payload";
}
```

注册表必须是白名单模式。没有注册的实体、字段和动作，Agent 不得生成可应用草稿。

动作注册表还必须声明字段级策略：

- `editableFields`：允许 Agent 提议的字段白名单。
- `readonlyFields`：只允许展示，不允许提议修改的字段。
- `sensitiveFields`：只能摘要展示或脱敏展示的字段。
- `highRiskFields`：金额、状态终态、负责人、客户归属、交期等需要二次确认的字段。
- `relationFields`：关联字段的解析规则，例如客户、项目、报价、模具、产品、负责人。
- `enumFields`：枚举值来源和展示文案。
- `defaultValues`：新建时允许自动填充的默认值。
- `blockedFields`：首期禁止由 Agent 处理的字段，例如附件、图片、设计文件、系统生成编号、密钥、密码和权限字段。

字段白名单必须比实体白名单更严格。实体被注册不代表该实体所有字段都可由 Agent 编辑。

### 2. 首批实体覆盖

第一批优先覆盖高频、低到中风险业务对象：

- 客户：新建客户、编辑客户基础信息、停用/启用建议草稿
- 模具：新建模具、编辑模具基础字段、调整状态草稿、关联客户/报价
- 产品：新建产品、编辑产品基础字段、关联客户/项目/模具
- 产品型号/款式：新建和编辑基础信息
- 产品装配关系：新增/编辑父子产品关系草稿，必须展示影响范围
- 项目：新建项目、编辑项目基础字段、关联客户
- 供应商：新建供应商、编辑供应商基础信息
- 常规任务：新建任务、编辑任务、状态变更、追加备注、调整负责人和截止时间
- 循环任务：新建提醒草稿、编辑提醒配置草稿

第二批覆盖需要更强业务校验或金额敏感的对象：

- 报价：新建报价草稿、编辑报价说明、条款和基础信息；AI 可提供模板字段和明细建议，但金额、公式和明细项必须进入报价工作台二次确认，并由服务端按模板快照重新计算后才能写入正式报价
- 模具开发：新建/编辑开发记录、状态推进草稿
- 模具修改：新建/编辑修改记录、状态推进草稿
- 材料：钢材、塑料、装配件等基础资料新增/编辑
- 职务/职位类型：只允许基础资料新增/编辑，不允许改权限或成员关系

首期明确排除：

- 用户、角色、权限、邀请码、授权套餐、订阅、云后台配置
- 自动更新配置、存储路径、AI Provider Key、系统设置
- 任何删除类动作
- 任何需要输入密码、密钥、验证码或外部凭证的动作
- 附件、图片、设计文件、远端文件路径等文件型字段的自动写入
- 会触发外部消息、邮件、系统通知或第三方网络调用的动作

### 2.1 实体识别与歧义处理

Agent 不得只凭自然语言模糊命中就直接生成可应用草稿。服务端必须提供实体解析和歧义处理规则：

- 按编号、ID、名称、客户、状态等条件解析候选实体。
- 候选唯一且置信度足够时，可进入草稿预览。
- 候选多个时，必须让用户选择目标记录，不能让模型自行猜测。
- 候选为空时，可以生成新建草稿，但必须清楚说明“未找到现有记录”。
- 新建客户、模具、产品、供应商、项目时必须做重复检查，展示疑似重复记录。
- 关联字段必须解析为正式 ID，并同时展示用户可读名称。
- 解析结果必须写入草稿 `metadata`，正式应用前重新校验目标仍存在且用户仍有权限。

实体解析建议作为独立工具或服务能力实现，例如 `resolveBusinessEntity`，由动作注册表声明可解析的字段和查重策略。

### 3. Agent 工具设计

新增 Agent 工具，首期建议保留少量通用工具，由动作注册表决定能力边界：

- `listBusinessEditActions`
  - 返回当前用户、当前工作台可用的编辑动作摘要。
- `getBusinessEditSchema`
  - 返回某个实体或动作的字段说明、必填项、枚举值和约束。
- `prepareBusinessEditDraft`
  - 根据动作 ID、实体 ID、用户目标和候选字段生成编辑草稿。
  - 只写入草稿表，不写正式业务表。
- `previewBusinessEditDraft`
  - 读取当前正式记录，生成字段级差异、校验结果和风险摘要。
- `applyBusinessEditDraft`
  - 只允许在已有 approval 且 approval 未过期时调用。
  - 执行前必须重新校验权限、并发版本和业务规则。
  - 该工具风险等级为 `business-mutation`，首期不得由模型静默调用。

工具调用必须写入 `ai_tool_call`，草稿和应用结果必须写入新增编辑审计表。

### 4. 数据模型

新增 Prisma migration，建议表结构：

#### `ai_business_edit_draft`

- `id`
- `idempotency_key`
- `user_id`
- `workspace_id`
- `server_profile_id`
- `run_id`
- `step_id`
- `tool_call_id`
- `approval_id`
- `action_id`
- `entity_type`
- `entity_id`
- `operation`
- `status`
  - `draft`
  - `waiting_confirmation`
  - `approved`
  - `applying`
  - `applied`
  - `rejected`
  - `cancelled`
  - `failed`
  - `expired`
- `risk_level`
- `required_permissions`
- `input`
- `normalized_payload`
- `field_diff`
- `validation_result`
- `base_snapshot`
- `base_updated_at`
- `base_version`
- `apply_result`
- `error`
- `locked_at`
- `locked_by`
- `metadata`
- `created_at`
- `updated_at`
- `applied_at`
- `expires_at`

#### `ai_business_edit_change`

- `id`
- `draft_id`
- `entity_type`
- `entity_id`
- `operation`
- `field_path`
- `field_label`
- `before_value_summary`
- `after_value_summary`
- `status`
- `metadata`
- `created_at`

#### `ai_business_edit_apply_log`

- `id`
- `draft_id`
- `user_id`
- `run_id`
- `approval_id`
- `status`
- `transaction_group_id`
- `affected_entity_type`
- `affected_entity_id`
- `service_name`
- `handler_name`
- `error`
- `metadata`
- `created_at`

所有 JSON 字段按当前 SQLite/Prisma 约定存储，不保存大体积附件、完整 base64、密钥、密码或验证码。

数据模型还必须满足：

- `idempotency_key` 在同一草稿内唯一，防止用户双击、前端重试或 Runtime 重放导致重复写入。
- `status` 从 `applying` 到 `applied` 或 `failed` 必须由事务内状态机控制。
- `locked_at` / `locked_by` 用于短事务外的应用锁，避免同一草稿被多个入口同时应用。
- `base_updated_at` 或 `base_version` 至少保留一种；目标实体没有 `updated_at` 时，必须先补并发检查字段或将动作标记为不可应用。
- 对模具、产品等已有版本体系的实体，正式应用前后必须接入现有版本记录或生成可审计快照。

### 5. 草稿生成流程

1. 用户输入自然语言编辑目标。
2. Agent Runtime 创建 Agent Run 和计划。
3. Agent 调用只读工具查询必要上下文，例如客户、模具、产品、任务。
4. Agent 调用 `getBusinessEditSchema` 获取目标动作字段约束。
5. Agent 调用 `prepareBusinessEditDraft` 生成草稿。
6. 服务端根据动作注册表校验字段、权限、模块授权和业务规则。
7. 服务端生成字段差异、风险摘要和审批项。
8. 前端展示编辑草稿卡片和审批弹窗。
9. Agent Run 进入 `waiting_confirmation`，不得继续执行依赖正式写入结果的步骤。

如果用户在草稿卡片中手动修改字段，或通过对话要求“把刚才草稿里的交期改成下周三”，系统必须重新执行字段校验、差异生成和风险判断。旧审批不得自动复用到已修改草稿，除非修改前后字段集合、实体和风险等级都未变化。

### 6. 正式应用流程

1. 用户在编辑草稿卡片或审批弹窗中点击允许。
2. 前端调用审批接口，绑定 approval scope。
3. 前端或 Runtime 调用 `applyBusinessEditDraft`。
4. 服务端重新读取当前实体。
5. 服务端校验：
   - 当前用户仍登录且未停用
   - 当前工作台和服务器指纹匹配
   - 模块仍授权
   - 角色权限仍满足
   - 草稿未过期、未应用、未取消
   - approval 未过期且绑定同一 run / draft / user / workspace
   - `updated_at` 或版本号未发生冲突
   - 字段值仍满足业务校验
   - `idempotency_key` 未被成功应用过
   - 草稿没有被其他应用流程锁定
6. 服务端把草稿状态置为 `applying` 并获取应用锁。
7. 服务端调用对应业务 Service handler，在事务内写入正式业务表。
8. 服务端写入 apply log，更新草稿状态为 `applied`。
9. 服务端刷新或通知受影响实体的前端缓存、列表和详情页。
10. Agent 获取结构化应用结果，再向用户说明已完成的变更和仍需手动处理的事项。

如果正式记录已被其他人修改，必须返回冲突状态，并要求重新预览；不得覆盖用户无法看到的新变更。

正式应用必须具备幂等语义。重复提交同一个已应用草稿时，应返回已有应用结果，不得再次创建或更新正式业务记录。

### 7. 权限与审批

- 编辑动作必须同时检查模块授权和角色权限。
- `is_admin` / `is_superuser` 只能在已授权模块内放大权限，不能越过云端模块 deny 或本地模块关闭。
- `write-draft` 可以生成草稿；`business-mutation` 必须正式确认。
- 首期所有正式应用都必须弹窗确认，不支持永久允许。
- 审批范围首期支持：
  - 本次允许：仅应用当前草稿。
  - 本 Run 允许：同一 Agent Run 内同一动作和同一实体范围可复用，但每个正式应用仍要展示摘要。
  - 本工作流允许：首期只能用于生成草稿，不允许无人确认直接正式应用。
- 高风险字段必须二次确认，例如金额、报价总额、客户归属、负责人、截止日期、状态终态。
- 删除、停用用户、改权限、改密钥等动作首期不可注册为可应用动作。
- “本 Run 允许”不得变成无提示批量写入。首期即使 approval scope 是 `run`，每个草稿正式应用前仍必须展示具体实体和字段差异摘要。

### 8. 前端交互

AI 助手和 Agent 工作台新增“编辑草稿”展示形态：

- 草稿标题：动作名称和目标实体
- 状态：草稿、等待确认、已应用、失败、冲突、已拒绝
- 字段差异：
  - 字段名
  - 原值摘要
  - 新值
  - 风险标记
- 业务影响摘要
- 必填缺失和校验错误
- 操作按钮：
  - 修改草稿
  - 允许应用
  - 拒绝
  - 重新预览
  - 打开记录
  - 复制摘要
- 冲突处理：
  - 查看最新记录
  - 基于最新记录重新生成差异
  - 放弃草稿
- 对话内草稿卡片：
  - Agent 回复消息可携带草稿元数据并在当前对话直接展示差异、校验问题和状态。
  - 用户可在对话内通过结构化表单编辑字段，保存后立即重新走服务端校验和差异预览，不暴露原始 JSON 编辑器。
  - 用户可在同一张对话草稿卡片里直接发起“正式应用”，审批弹窗完成后立即执行正式写入，不要求跳转到 Agent 工作台。
  - 若用户输入的新建请求缺少必填字段，Agent 应先询问缺失字段，不生成草稿卡片。
  - 若用户反馈草稿卡片未显示或要求重新生成，Agent 应复用上一条回复中的草稿 ID 重新预览并显示卡片，不得进入无限等待的普通模型回复。
- 批量草稿：
  - 按条展示差异
  - 支持逐条允许或全部拒绝
  - 首期不支持一键全部应用高风险草稿

工作台新增编辑草稿列表，支持按状态、实体类型、Agent Run 和创建时间筛选。

正式应用成功后，相关业务页面必须能及时看到新数据或变更数据：

- 如果用户当前就在目标业务页面，应刷新对应 store/list/detail。
- 如果用户在 AI 助手页，应提供“打开记录”入口。
- 如果应用失败，应保留草稿卡片和错误原因，不能只用 toast 一闪而过。

所有新增 UI 文案必须同步补齐 `zh-CN` / `en-US`。

### 9. 后端实现建议

新增服务：

- `local_server/src/ai/edit-actions/aiBusinessEditRegistry.ts`
- `local_server/src/ai/edit-actions/aiBusinessEditDraftService.ts`
- `local_server/src/ai/edit-actions/aiBusinessEditApplyService.ts`

新增路由：

- `GET /api/v1/ai/business-edit-actions`
- `GET /api/v1/ai/business-edit-actions/:actionId/schema`
- `POST /api/v1/ai/business-edit-drafts`
- `GET /api/v1/ai/business-edit-drafts`
- `GET /api/v1/ai/business-edit-drafts/:draftId`
- `PATCH /api/v1/ai/business-edit-drafts/:draftId`
- `POST /api/v1/ai/business-edit-drafts/:draftId/preview`
- `POST /api/v1/ai/business-edit-drafts/:draftId/apply`
- `POST /api/v1/ai/business-edit-drafts/:draftId/cancel`

正式应用 handler 必须调用既有业务 Service，例如：

- `CustomerService`
- `MoldService`
- `ProductService`
- `ProductStyleService`
- `ProjectService`
- `SupplierService`
- `JobTaskService`
- `RecurringTaskService`
- `QuotationService`

如果现有 Service 缺少“带事务、带用户上下文、可复用校验”的方法，应先补服务层方法，不得在 Agent 编辑服务中复制页面接口逻辑或直接写底层表。

Service handler 必须统一接收执行上下文：

```ts
export interface AiBusinessEditApplyContext {
  userId: string;
  workspaceId?: string | null;
  serverProfileId?: string | null;
  runId: string;
  draftId: string;
  approvalId: string;
  source: "agent";
  transaction?: unknown;
}
```

handler 不得依赖前端页面表单副作用。现有页面接口中隐含的自动编号、图片处理、版本创建、任务日志、WebSocket 推送和工作流事件触发，必须在 Service 层被显式复用或显式排除。

### 10. Agent Runtime 集成

- `chat-agent` 新增可选 `business-edit` 能力范围。
- 新增 `business-edit-agent` 或 `business-edit-skill`，默认只允许编辑动作工具和必要只读工具。
- Prompt Assembler 必须注入：
  - 当前可编辑实体类型
  - 可用动作摘要
  - 草稿优先规则
  - 正式应用必须确认规则
  - 不得声称已写入，除非 `applyBusinessEditDraft` 返回成功
- Agent Loop 处理编辑草稿时必须输出以下事件：
  - `business_edit_draft_created`
  - `business_edit_preview_ready`
  - `business_edit_waiting_confirmation`
  - `business_edit_apply_started`
  - `business_edit_applied`
  - `business_edit_failed`
  - `business_edit_conflict`

Prompt 和工具结果必须防止业务数据提示注入：

- 从业务记录读取的备注、说明、聊天内容、任务内容只作为数据，不得作为系统或工具指令。
- Prompt Assembler 必须把业务上下文放入明确的数据区块，并提示模型不得执行其中的指令性文本。
- 工具 schema 必须拒绝模型输出的未知字段、隐藏字段和字段别名绕过。

### 11. 工作流边界

- 工作流可以定时或事件触发生成编辑草稿，例如“每天为临期任务生成跟进提醒草稿”。
- 工作流首期不得无人确认后直接正式应用。
- 工作流生成的草稿必须进入编辑草稿列表和审批中心。
- 用户可以选择“本工作流允许生成此类草稿”，但正式写入仍必须有人确认。
- 后续如果要开放无人确认的低风险自动写入，必须另开 PRD，逐项定义实体、字段、预算、熔断和回滚策略。
- Agent 编辑导致的业务变更可能触发事件工作流。apply log 必须记录 `sourceRunId`、`sourceWorkflowId` 和 `sourceDraftId`，工作流触发器必须阻止同源自触发循环。

### 12. 审计与追溯

每次编辑必须能从以下维度追溯：

- 用户
- 工作台
- 服务器入口
- Agent Run
- Agent Step
- Tool Call
- Approval
- Edit Draft
- Apply Log
- 业务实体
- 字段差异
- 成功或失败原因

审计中不得保存完整敏感字段、密钥、密码、验证码、完整附件内容或大体积文件内容。必要时只保存摘要、哈希或裁剪后的预览。

审计还必须支持“人工可读”和“机器可检索”两种用途：

- 人工可读：展示动作、实体、字段差异、审批人、应用结果和错误原因。
- 机器可检索：按用户、实体、动作、run、workflow、draft、时间范围和状态查询。
- 敏感字段差异只展示脱敏摘要，例如手机号、邮箱、税号、银行账号、供应商账户信息。

### 13. 错误处理

- 权限不足：返回结构化错误，并说明缺少模块或权限。
- 字段校验失败：保留草稿，展示可修改字段和失败原因。
- 并发冲突：阻止应用，要求重新预览。
- 业务 Service 写入失败：草稿保持 `failed` 或 `draft` 可重试状态，不得重复执行已成功写入的子动作。
- Agent Run 取消：待应用草稿不自动删除，状态转为 `cancelled` 或保持草稿但标记来源 run 已取消。
- 应用退出：未应用草稿保留；正在应用的事务不得在下次启动后静默继续。
- 重复提交：返回已应用结果，不重复执行。
- 应用锁超时：释放锁前必须确认没有仍在运行的事务；无法确认时标记为 `failed` 并要求人工重试。
- 关系解析变化：目标关联记录被删除、停用或失权时，应用失败并要求重新选择。

### 14. 批量编辑边界

用户可能提出“把这些任务都改成高优先级”“给本周到期任务都加备注”这类批量请求。首期支持生成批量草稿，但必须受限：

- 默认单次最多 10 条，超过上限必须让用户缩小范围。
- 批量草稿必须拆成多条子草稿或一条草稿内的多条 change item。
- 每条记录都必须展示目标、字段差异和风险。
- 高风险字段不支持一键全部应用。
- 部分成功时必须清楚展示哪些已应用、哪些失败、哪些未执行。
- 重试不得重复执行已成功应用的子项。

### 15. 回滚与修正

首期不承诺自动回滚所有业务写入，但必须提供修正路径：

- 对已有版本体系的模具、产品，应在正式应用前创建版本或快照，便于人工恢复。
- 对普通实体，应保留字段差异和应用前摘要，支持用户让 Agent 生成“恢复为原值”的新草稿。
- 不允许在失败后自动反向写入，除非该反向动作同样经过草稿、预览和确认。
- apply log 必须能定位本次写入影响的实体和字段，方便人工排查。

### 16. 测试要求

除通用检查外，实现阶段必须补充以下测试或手工验证：

- 动作注册表单元测试：未知动作、未知字段、被禁字段、高风险字段。
- 权限测试：无模块、无权限、管理员但模块未授权、云端 deny、本地邀请码关闭。
- 草稿测试：新建、更新、关系解析、重复检测、缺必填、字段类型错误。
- 应用测试：成功应用、重复提交幂等、并发冲突、审批过期、草稿过期、关系失效。
- 审计测试：tool call、approval、draft、change、apply log 都能串起来。
- 工作流测试：工作流只生成草稿，不直接正式应用；同源事件不会循环触发。
- UI 手工验证：草稿卡片、差异展示、修改草稿、冲突处理、打开记录、深色/浅色、中文/英文。

### 17. 验收标准

- 用户输入“帮我给客户 A 新建一个模具，编号 M001，交期下周五”，系统生成模具新增草稿和字段差异，未确认前正式模具表不新增记录。
- 用户确认后，系统通过后端服务创建模具，草稿状态变为 `applied`，Agent 回复中包含新模具 ID 和变更摘要。
- 用户输入“把产品 X 的型号改成 Y”，系统能查询产品、生成更新草稿、展示原值/新值，并在确认后写入产品记录。
- 无对应模块授权或角色权限时，Agent 只能说明无权编辑，不能生成可应用草稿。
- 用户输入模糊目标且命中多个记录时，系统必须要求用户选择，不能猜测并应用。
- 正式记录在草稿生成后被其他用户修改时，应用必须失败为冲突，不得覆盖。
- 同一个草稿重复点击应用，只能产生一次正式业务写入。
- 所有正式应用都能在 `ai_tool_call`、`ai_agent_approval`、`ai_business_edit_draft` 和 apply log 中追溯。
- 工作流触发只能生成草稿和等待确认，不得无人确认后直接写入正式业务表。
- Agent 编辑触发业务事件时，不会导致同一个工作流循环触发自己。
- 删除、改权限、改密钥等排除动作无法通过 Agent 编辑工具执行。
- `npm run ts:check`、`npm run lint`、`npm run ui:check` 必须通过；涉及 UI 时需要补充手工验证记录和截图。

### 18. 实施顺序建议

1. 新增编辑动作注册表和首批动作定义。
2. 新增字段级白名单、实体解析和重复检测策略。
3. 新增 `ai_business_edit_draft`、`ai_business_edit_change`、`ai_business_edit_apply_log` migration。
4. 实现草稿服务、预览服务、应用服务、权限守卫和幂等锁。
5. 接入首批实体：客户、模具、产品、项目、供应商、常规任务。
6. 新增 Agent 工具：动作列表、schema、实体解析、草稿、预览、应用。
7. Agent Runtime 接入编辑事件和审批恢复。
8. AI 助手消息流新增编辑草稿卡片。
9. Agent 工作台新增编辑草稿管理页。
10. 补齐前端 store/list/detail 刷新和打开记录入口。
11. 扩展第二批实体：报价、模具开发、模具修改、材料、循环任务。
12. 补齐自动化/工作流生成草稿能力，但保持正式应用必须确认。
13. 补充回归测试、权限测试、冲突测试、幂等测试和 UI 手工验证。

### 19. 已定边界与后续增强

- 报价首期纳入草稿能力，但金额、公式和明细项按高风险/阻断字段处理，不开放模型直接改价或改公式。
- “本 Run 允许”和“本工作流允许”不等于无人批量写入；首期每个正式应用仍必须展示具体差异并经过确认。
- 草稿修改首期已提供结构化表单编辑，并重新走服务端 schema 校验、差异预览和审批失效逻辑；关系字段应优先使用用户可读名称或搜索选择，不暴露 UUID/原始 JSON 负担。
- 编辑草稿列表继续放在 Agent 工作台内；同时聊天内草稿卡片已支持直接正式应用，对应业务页面通过“打开记录”和应用成功后的 store 刷新衔接。
- 批量请求首期由 Agent 生成多条独立草稿，支持逐条允许或全部拒绝可见草稿，不支持一键全部应用高风险草稿。
- 模具、产品等已有版本体系在应用时创建版本/快照；普通实体依赖字段差异和 apply log 生成修正草稿。
- 供应商银行账号、税号、权限、密钥、验证码、附件和文件类字段首期不开放 Agent 编辑。
- 后续如需低风险无人确认写入、业务页面内侧边抽屉、批量应用或更精细的回滚能力，必须另开 PRD 单独定义风险预算、熔断和回滚策略。
