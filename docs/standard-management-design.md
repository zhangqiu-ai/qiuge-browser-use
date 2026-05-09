# 标准管理模块设计文档

## 一、概述

标准管理模块用于管理模具设计标准、产品设计标准和工作流程标准，支持多人协作编辑、版本管理、审批流程、生命周期维护等功能。

## 二、核心功能

### 2.1 标准管理

- 标准的创建、编辑、删除、归档
- 分类管理（模具设计/产品设计/工作流程）
- 标签和关联标准
- 附件管理

### 2.2 版本控制

- 语义化版本号（主版本.次版本.修订版本）
- 版本快照存储
- 版本历史查看
- 版本回滚

### 2.3 协作编辑

- 多人协作编辑
- 实时编辑状态通知（WebSocket）
- 编辑冲突检测（乐观锁）
- 协作者权限管理

### 2.4 审批流程

- 状态机：草稿 → 待审批 → 审批中 → 已发布/已拒绝 → 已归档
- 审批记录和意见
- 审批通知

### 2.5 评论与讨论

- 块级评论（针对文档段落）
- 评论回复
- 评论通知

### 2.6 生命周期管理

- 有效期设置
- 复审周期配置
- 过期提醒（定时任务）
- 自动归档

### 2.7 阅读与培训

- 强制阅读回执
- 阅读记录追踪
- 关联考试/培训

### 2.8 导入导出

- Word/PDF 导入（转换为 Markdown）
- PDF 导出（带水印）
- 批量导出

### 2.9 全文搜索

- 全文检索引擎集成（MeiliSearch）
- 高亮显示
- 拼音搜索
- 附件内容索引

## 三、架构设计

### 3.1 内容存储分离架构

```
┌─────────────────┐
│   SQLite DB     │  ← 元数据（标题、状态、版本号、权限等）
│  (Prisma)       │
└────────┬────────┘
         │
         │ content_ref_id (文件路径)
         │
┌────────▼────────┐
│   本地文件系统   │  ← 实际内容（Markdown/JSON）
│  (通过IPC访问)  │
└─────────────────┘
```

**设计要点：**

- Standard 和 Standard_version 表只存储 `content_ref_id`（本地文件路径）
- 实际内容存储在本地文件系统中（如 `standards/{standard_id}/versions/{version_id}/content.md`）
- 前端通过 Electron IPC 协议读写文件
- 优势：降低主库压力，提升查询性能，便于版本归档，无需额外存储服务

### 3.2 全文搜索架构

```
┌──────────────┐
│  前端搜索    │
└──────┬───────┘
       │ HTTP API
┌──────▼───────┐
│ Express API  │
└──────┬───────┘
       │
┌──────▼───────┐
│ MeiliSearch  │ ← 索引：标题、内容、标签、附件内容
└──────────────┘
```

**设计要点：**

- 标准发布/更新时同步更新 MeiliSearch 索引
- 支持中文分词、拼音搜索
- 附件内容通过 Tika 解析后索引

### 3.3 块级编辑器架构

**技术选型：** Tiptap（基于 ProseMirror）

**数据结构：**

```typescript
interface StandardContent {
  type: "doc";
  content: Block[];
}

interface Block {
  type: string; // paragraph | heading | table | image | moldCard | ...
  attrs?: Record<string, any>;
  content?: Block[];
}
```

**块级评论：**

- 每个 Block 可关联多个评论
- 评论位置通过 block_id + offset 定位

## 四、数据库设计

### 4.1 Prisma Schema 核心表

**Standard（标准主表）**

- id, standard_number, title, description, category
- current_version, latest_version_id
- status, is_active
- owner_id, editor_ids, reviewer_ids
- content_ref_id（本地文件路径）
- tags, attachments, related_standards
- expiration_date, review_cycle_days
- view_count, last_viewed_at

**Standard_version（版本表）**

- id, standard_id, version_number, version_label
- content_ref_id（版本内容文件路径）
- change_summary, change_type
- published_at, published_by_id
- created_by_id, created_at

**Standard_change_log（变更日志）**

- id, standard_id, version_id
- change_type, field_name
- old_value, new_value
- changed_by_id, changed_at

**Standard_review（审批记录）**

- id, standard_id, version_id
- review_status, review_comment
- reviewer_id, reviewed_at

**Standard_comment（评论）**

- id, standard_id, version_id
- block_id, block_offset（块级定位）
- content, parent_comment_id
- commenter_id, created_at

**Standard_collaborator（协作者）**

- id, standard_id, user_id
- permission_level
- added_at, added_by_id

**Standard_read_receipt（阅读回执）**

- id, standard_id, user_id
- read_at, is_confirmed
- quiz_score（关联考试分数）

**Standard_quiz（标准考试）**

- id, standard_id
- questions（JSON）
- passing_score
- created_at

### 4.2 索引设计

- Standard: standard_number, category, status, owner_id, expiration_date
- Standard_version: standard_id, version_number
- Standard_read_receipt: standard_id, user_id

## 五、API 设计

### 5.1 标准 CRUD

```
GET    /api/v1/standards              # 列表查询（分页、筛选、搜索）
POST   /api/v1/standards              # 创建标准
GET    /api/v1/standards/{id}          # 获取详情
PUT    /api/v1/standards/{id}          # 更新标准
DELETE /api/v1/standards/{id}          # 删除标准
POST   /api/v1/standards/{id}/archive  # 归档标准
```

### 5.2 版本管理

```
GET    /api/v1/standards/{id}/versions              # 版本列表
GET    /api/v1/standards/{id}/versions/{version_id}  # 版本详情
POST   /api/v1/standards/{id}/versions               # 创建新版本
GET    /api/v1/standards/{id}/versions/compare       # 版本对比
POST   /api/v1/standards/{id}/versions/{version_id}/rollback  # 版本回滚
```

### 5.3 内容管理

```
GET    /api/v1/standards/{id}/content               # 获取内容（通过IPC读取文件）
PUT    /api/v1/standards/{id}/content               # 更新内容（通过IPC写入文件）
GET    /api/v1/standards/{id}/versions/{version_id}/content  # 获取版本内容
```

### 5.4 审批流程

```
POST   /api/v1/standards/{id}/submit-review         # 提交审批
POST   /api/v1/standards/{id}/reviews                # 创建审批记录
GET    /api/v1/standards/{id}/reviews                # 审批历史
POST   /api/v1/standards/{id}/publish                # 发布标准
```

### 5.5 协作编辑

```
POST   /api/v1/standards/{id}/lock                   # 锁定编辑
DELETE /api/v1/standards/{id}/lock                  # 释放锁定
GET    /api/v1/standards/{id}/collaborators          # 协作者列表
POST   /api/v1/standards/{id}/collaborators          # 添加协作者
DELETE /api/v1/standards/{id}/collaborators/{user_id}  # 移除协作者
```

### 5.6 评论

```
GET    /api/v1/standards/{id}/comments                # 评论列表
POST   /api/v1/standards/{id}/comments                # 创建评论
PUT    /api/v1/standards/{id}/comments/{comment_id}   # 更新评论
DELETE /api/v1/standards/{id}/comments/{comment_id}  # 删除评论
```

### 5.7 搜索

```
GET    /api/v1/standards/search?q={query}            # 全文搜索（MeiliSearch）
```

### 5.8 导入导出

```
POST   /api/v1/standards/import                      # 导入 Word/PDF
GET    /api/v1/standards/{id}/export?format=pdf      # 导出 PDF（带水印）
GET    /api/v1/standards/{id}/export?format=word     # 导出 Word
```

### 5.9 阅读与培训

```
POST   /api/v1/standards/{id}/read-receipt           # 提交阅读回执
GET    /api/v1/standards/{id}/read-receipts           # 阅读记录
POST   /api/v1/standards/{id}/quiz                    # 创建考试
POST   /api/v1/standards/{id}/quiz/submit             # 提交考试答案
GET    /api/v1/standards/{id}/quiz/results            # 考试结果
```

### 5.10 WebSocket

```
WS     /api/v1/ws/standards/{standard_id}            # 实时通知
```

**推送事件：**

- content_updated（内容更新）
- version_published（版本发布）
- review_status_changed（审批状态变更）
- comment_added（评论新增）
- collaborator_editing（协作者编辑状态）

## 六、前端设计

### 6.1 页面结构

**标准列表页** (`/standards`)

- 分类筛选、状态筛选、搜索
- 表格：编号、标题、分类、版本、状态、所有者、更新时间
- 操作：新建、导入、批量操作

**标准详情页** (`/standards/{id}`)

- 顶部：标题、版本号、状态、操作按钮
- 左侧：版本历史树、评论面板
- 中间：内容展示区（Tiptap 渲染）
- 右侧：元信息、协作者、标签、关联标准

**标准编辑页** (`/standards/{id}/edit`)

- Tiptap 块级编辑器
- 版本信息（当前版本、变更类型、变更摘要）
- 实时保存、冲突检测
- 块级评论功能

**版本对比页** (`/standards/{id}/compare`)

- 并排显示两个版本
- 结构化 Diff（标题变更、段落变更、图片变更）
- 可视化图片对比（滑块/并排）

**导入页面** (`/standards/import`)

- 文件上传（Word/PDF）
- 预览转换结果
- 确认导入

### 6.2 组件设计

**StandardEditor（标准编辑器）**

- 基于 Tiptap
- 支持自定义块：段落、标题、表格、图片、模具卡片、产品卡片
- 块级评论功能

**VersionHistory（版本历史）**

- 版本树展示
- 版本对比入口
- 版本回滚功能

**ReviewPanel（审批面板）**

- 审批流程可视化
- 审批记录展示
- 审批操作

**ReadReceiptManager（阅读回执管理）**

- 阅读记录列表
- 考试关联
- 统计报表

## 七、技术实现

### 7.1 内容存储分离

**本地文件存储方案：**

```typescript
// 存储路径规则（相对于应用数据目录）
// standards/{standard_id}/versions/{version_id}/content.md
// standards/{standard_id}/current/content.md
// standards/{standard_id}/attachments/{file_name}
```

**IPC 通信协议：**

在 `config/index.ts` 的 `ipcKeys` 中添加标准内容相关的 IPC key：

```typescript
standardContentKeys: {
  readContent: "standard:content:read",
  writeContent: "standard:content:write",
  deleteContent: "standard:content:delete",
  listVersions: "standard:content:list-versions",
}
```

**前端通过 IPC 调用：**

```typescript
// 读取内容
const content = await window.electron.ipcRenderer.invoke(
  "standard:content:read",
  { path: "standards/xxx/current/content.md" },
);

// 写入内容
await window.electron.ipcRenderer.invoke("standard:content:write", {
  path: "standards/xxx/current/content.md",
  content: "...",
});
```

**实现要点：**

- Electron 主进程处理文件读写操作
- 使用 Node.js fs 模块进行文件操作
- 支持异步读写，避免阻塞 UI
- 文件路径存储在数据库的 `content_ref_id` 字段中
- 版本内容按版本号组织目录结构

### 7.2 全文搜索集成

**MeiliSearch 配置：**

- 索引字段：title, description, content, tags
- 中文分词：使用 jieba 或 jieba-rs
- 拼音搜索：配置拼音分词器

**索引更新策略：**

- 标准发布时：创建/更新索引
- 标准更新时：更新索引
- 标准归档时：从索引中移除

### 7.3 块级编辑器集成

**Tiptap 配置：**

- 扩展：Heading, Paragraph, Table, Image, Link
- 自定义扩展：MoldCard, ProductCard（关联系统数据）
- 评论扩展：BlockComment（块级评论）

### 7.4 版本对比算法

**结构化 Diff：**

- 解析块级结构
- 逐块对比
- 生成结构化变更记录

**图片对比：**

- 使用 react-image-comparison-slider
- 支持滑块对比和并排对比

### 7.5 导入导出实现

**Word 导入：**

- mammoth.js：Word → HTML → Markdown
- 保留标题层级、表格、图片

**PDF 导入：**

- pdf-parse：提取文本
- pdf2pic：提取图片
- 转换为 Markdown

**PDF 导出：**

- puppeteer：HTML → PDF
- 水印：使用 PDF-lib 添加水印（下载人、时间）

### 7.6 生命周期管理

**定时任务（Cron）：**

- 每日扫描即将过期的标准
- 发送邮件提醒 Owner
- 自动归档过期标准

**配置：**

- expiration_date：有效期
- review_cycle_days：复审周期（天）
- auto_archive_days：自动归档天数

### 7.7 阅读回执与培训

**阅读回执：**

- 标准发布后推送给指定部门/角色
- 用户点击"我已阅读"记录时间
- 统计阅读率

**关联考试：**

- 标准可关联考试题目（5-10 道选择题）
- 用户答题后记录分数
- 达到及格分数才算"掌握"

## 八、权限设计

扩展 `local_server/src/models/role.ts` 中的权限枚举：

```typescript
// 标准管理权限
STANDARD_CREATE = "standard:create",
STANDARD_READ = "standard:read",
STANDARD_UPDATE = "standard:update",
STANDARD_DELETE = "standard:delete",
STANDARD_REVIEW = "standard:review",
STANDARD_PUBLISH = "standard:publish",
STANDARD_MANAGE = "standard:manage",
STANDARD_IMPORT = "standard:import",
STANDARD_EXPORT = "standard:export",
```

## 九、实施计划

### 阶段一：核心功能（MVP）

1. 数据库设计（Prisma Schema）
2. 标准 CRUD API
3. 基础版本控制
4. 简单审批流程
5. 标准列表和详情页

### 阶段二：协作与内容

1. 本地文件存储实现（IPC 通信）
2. 协作者管理
3. 评论功能
4. WebSocket 实时通知
5. 块级编辑器集成

### 阶段三：搜索与对比

1. MeiliSearch 集成
2. 全文搜索功能
3. 版本对比功能
4. 结构化 Diff

### 阶段四：业务闭环

1. 导入导出功能
2. 生命周期管理
3. 阅读回执
4. 考试关联

## 十、文件结构

```
local_server/src/
├── models/
│   └── standard.ts                    # 标准模型定义
├── services/
│   ├── standardService.ts              # 标准业务逻辑
│   ├── standardVersionService.ts        # 版本管理
│   ├── standardContentService.ts        # 内容存储服务（调用IPC）
│   ├── standardReviewService.ts        # 审批服务
│   ├── standardSearchService.ts        # 搜索服务
│   └── standardImportExportService.ts  # 导入导出服务
├── routes/
│   └── standardRoutes.ts               # API 路由
└── ws/
    └── standard_ws.ts                  # WebSocket 处理

electron/
├── handlers/
│   └── standardContentHandler.ts      # IPC 处理器（文件读写）

frontend/
├── pages/
│   └── Standards/
│       ├── index.tsx                   # 标准列表页
│       ├── StandardDetail.tsx          # 标准详情页
│       ├── StandardEditor.tsx          # 标准编辑页
│       └── VersionCompare.tsx          # 版本对比页
├── components/
│   └── Standards/
│       ├── StandardEditor.tsx         # Tiptap 编辑器组件
│       ├── VersionHistory.tsx          # 版本历史组件
│       ├── ReviewPanel.tsx             # 审批面板
│       └── ReadReceiptManager.tsx      # 阅读回执管理
├── ipc/
│   └── standardContentIpc/
│       └── index.ts                    # IPC 调用封装
└── api/
    └── slice/
        └── standard/
            ├── index.ts                # API 调用
            └── types.ts                 # 类型定义
```

## 十一、配置扩展

在 `config/index.ts` 中添加标准管理相关配置：

```typescript
routeKeys: {
  standards: {
    path: "/standards",
    key: "standards",
    name: "menu.standards",
  },
  // ...
}

apiPaths: {
  standard: {
    getAll: "/api/v1/standards",
    getOne: "/api/v1/standards/{id}",
    create: "/api/v1/standards",
    update: "/api/v1/standards/{id}",
    delete: "/api/v1/standards/{id}",
    // ... 其他 API 路径
  },
}

ipcKeys: {
  // ... existing keys
  standardContentKeys: {
    readContent: "standard:content:read",
    writeContent: "standard:content:write",
    deleteContent: "standard:content:delete",
    listVersions: "standard:content:list-versions",
  },
}
```
