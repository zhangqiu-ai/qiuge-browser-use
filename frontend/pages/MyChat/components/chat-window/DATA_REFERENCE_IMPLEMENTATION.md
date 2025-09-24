# 聊天数据引用功能实现文档

## 🎯 功能概述

本功能允许用户在聊天中通过输入 `/` 命令来引用系统中的任意数据模型（如客户、模具、项目等），以卡片形式展示在聊天消息中，并支持点击查看详细信息。

## ✨ 主要特性

### 1. 智能命令触发

- 输入 `/` 自动弹出数据类型选择菜单
- 支持键盘导航和点击选择
- 自动移除输入框中的命令文本

### 2. 灵活的数据选择

- 左侧：选择数据模型类型（客户、模具、项目等）
- 中间：搜索和选择具体数据项
- 右侧：自定义选择要显示的字段

### 3. 美观的卡片展示

- 标准模式：完整的信息卡片，包含图标、标题、字段详情
- 紧凑模式：简化的预览卡片
- 点击查看详情功能

### 4. 详情抽屉

- 侧边栏抽屉方式展示完整的引用数据
- 支持字段分类显示（状态、优先级等特殊处理）
- 提供跳转到原始数据的功能

## 🏗️ 架构设计

### 1. 前端架构

```
frontend/
├── config/
│   └── modelStoreMapping.ts          # 模型到Store的映射配置
├── utils/
│   └── createReferenceMessage.ts     # 引用消息创建工具
├── pages/MyChat/components/
│   ├── ReferenceSelectModal/         # 数据选择模态框
│   ├── ReferenceCard/                # 引用卡片组件
│   ├── ReferenceDetailDrawer/        # 详情抽屉组件
│   └── chat-window/
│       ├── MessageInput.tsx          # 增强的输入框（支持/命令）
│       └── MessageItem.tsx           # 增强的消息项（支持引用卡片）
└── stores/slice/
    └── useChatStore.ts               # 扩展的聊天状态管理
```

### 2. 后端架构

```
server/backend/
├── app/models/chat/
│   └── chat_message.py              # 扩展的消息模型
├── app/api/routes/chat/
│   ├── schemas.py                   # 扩展的API模式
│   ├── service.py                   # 扩展的服务层
│   └── messages.py                  # 扩展的消息API
└── app/alembic/versions/
    └── add_reference_fields...py    # 数据库迁移文件
```

## 🗄️ 数据模型

### 前端数据结构

```typescript
interface Message {
  // ... 现有字段

  // 新增引用字段
  referenceType?: string; // 引用类型 (customer, mold, etc.)
  referenceId?: string; // 引用的数据ID
  referenceSnapshot?: {
    // 引用时的数据快照
    modelName: string; // 模型名称
    title: string; // 标题
    data: Record<string, any>; // 选中的字段数据
    displayFields: string[]; // 显示的字段列表
    timestamp: string; // 引用时间
  };
}
```

### 后端数据结构

```python
class ChatMessage(SQLModel, table=True):
    # ... 现有字段

    # 新增引用字段
    reference_type: Optional[str] = Field(default=None, max_length=50)
    reference_id: Optional[str] = Field(default=None, max_length=50)
    reference_data: Optional[dict] = Field(default=None, sa_type=JSON)
```

## 🔧 核心组件详解

### 1. ModelStoreMapping 配置系统

**文件**: `frontend/config/modelStoreMapping.ts`

**功能**:

- 统一管理所有数据模型的配置
- 提供Store映射、字段配置、显示规则等
- 支持动态扩展新的数据模型

**关键配置**:

```typescript
export interface StoreMapping {
  storeKey: string; // store 标识
  storeName: string; // 显示名称
  useStore: () => any; // store hook
  dataKey: string; // 数据列表的 key
  searchKey: string; // 搜索字段
  titleField: string; // 卡片标题字段
  cardFields: string[]; // 卡片显示字段
  detailFields: string[]; // 详情显示字段
  icon: string; // 图标
  color: string; // 主题色
}
```

### 2. ReferenceSelectModal 引用选择组件

**文件**: `frontend/pages/MyChat/components/ReferenceSelectModal/index.tsx`

**功能**:

- 三栏式布局：模型类型 | 数据列表 | 字段选择
- 支持搜索过滤
- 实时预览选中字段
- 自动加载Store数据

**流程**:

1. 用户选择模型类型
2. 自动加载对应Store的数据
3. 用户搜索并选择具体数据项
4. 自定义选择要显示的字段
5. 生成引用消息并发送

### 3. ReferenceCard 引用卡片组件

**文件**: `frontend/pages/MyChat/components/ReferenceCard/index.tsx`

**功能**:

- 标准模式：完整的信息展示
- 紧凑模式：简化的预览
- 预览模式：输入框中的临时预览
- 支持点击查看详情

**样式特点**:

- 左边框着色区分不同模型类型
- 图标 + 标题 + 标签的清晰层次
- 字段信息的有序展示
- 响应式设计适配不同场景

### 4. MessageInput 增强输入框

**文件**: `frontend/pages/MyChat/components/chat-window/MessageInput.tsx`

**新增功能**:

- `/` 命令检测和菜单显示
- 引用预览区域
- 智能的光标位置处理
- 发送时自动清理引用状态

**交互逻辑**:

1. 检测 `/` 输入并显示模型选择菜单
2. 选择模型后打开引用选择弹窗
3. 确认引用后在预览区显示
4. 发送消息时包含引用数据

### 5. MessageItem 消息渲染组件

**文件**: `frontend/pages/MyChat/components/chat-window/MessageItem.tsx`

**新增功能**:

- 支持 `reference` 类型消息的渲染
- 集成引用详情抽屉
- 保持与其他消息类型的一致性

## 🚀 使用流程

### 用户操作流程

1. **触发引用**: 在输入框中输入 `/`
2. **选择模型**: 从弹出菜单中选择数据类型
3. **选择数据**: 在弹窗中搜索并选择具体数据
4. **自定义字段**: 选择要在卡片中显示的字段
5. **确认引用**: 点击确认，卡片出现在预览区
6. **发送消息**: 点击发送，引用卡片作为消息发送
7. **查看详情**: 点击卡片查看完整的引用数据

### 开发者扩展流程

1. **添加新模型**: 在 `modelStoreMapping.ts` 中添加配置
2. **确保Store**: 确保对应的Store已经实现
3. **字段映射**: 配置字段标签和显示规则
4. **测试功能**: 验证引用和显示功能

## 🎨 设计原则

### 1. 用户体验优先

- 简单直观的操作流程
- 即时的视觉反馈
- 优雅的交互动画

### 2. 高度可配置

- 所有模型配置都可扩展
- 字段显示完全自定义
- 主题色彩统一管理

### 3. 性能优化

- 按需加载数据
- 智能缓存机制
- 最小化重渲染

### 4. 数据完整性

- 引用时保存数据快照
- 避免数据变更影响历史消息
- 提供原始数据跳转功能

## 🔧 技术特点

### 1. 灵活的Store集成

- 基于现有的Zustand Store架构
- 无需修改现有Store代码
- 支持所有已实现的数据模型

### 2. 类型安全

- 完整的TypeScript类型定义
- 前后端类型映射一致
- 编译时错误检查

### 3. 组件复用

- 模块化的组件设计
- 可在其他场景复用
- 统一的设计语言

### 4. 扩展性强

- 新增模型只需配置即可
- 支持自定义字段处理
- 预留了未来功能扩展接口

## 📝 配置示例

### 添加新的数据模型支持

```typescript
// 在 modelStoreMapping.ts 中添加
newModel: {
  storeKey: 'newModel',
  storeName: '新模型',
  useStore: () => useNewModelStore(),
  dataKey: 'newModels',
  searchKey: 'name',
  titleField: 'title',
  cardFields: ['title', 'status', 'date'],
  detailFields: ['title', 'description', 'status', 'created_at'],
  icon: 'NewModelOutlined',
  color: '#722ed1',
  description: '新模型描述'
}
```

## 🚨 注意事项

### 1. 数据库迁移

- 需要运行数据库迁移添加引用字段
- 确保现有数据的兼容性

### 2. 权限控制

- 考虑数据访问权限
- 引用数据的可见性控制

### 3. 性能考虑

- 大量数据时的分页处理
- 搜索性能优化
- 前端渲染性能

### 4. 数据一致性

- 引用数据的快照机制
- 原始数据变更后的处理策略

## 🎉 总结

这个数据引用功能为聊天系统带来了强大的业务数据集成能力，用户可以轻松地在对话中分享和讨论具体的业务对象，大大提升了沟通效率和信息的准确性。

通过灵活的配置系统和模块化的架构设计，这个功能具有很强的扩展性，可以支持未来更多的数据模型和使用场景。
