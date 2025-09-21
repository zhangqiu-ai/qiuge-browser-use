# 任务模板功能

## 功能概述

任务模板功能允许用户创建、管理和使用预定义的任务模板，提高创建任务的效率。

## 功能特性

### 1. 模板管理

- **位置**：工作任务设置 > 任务模板标签页
- **功能**：
  - 查看所有模板列表
  - 创建新模板
  - 编辑现有模板
  - 复制模板
  - 删除自定义模板（系统模板不可删除）

### 2. 模板应用

- **新建任务时**：在表单顶部显示模板选择区域
- **支持表单**：
  - 详细任务表单（JobTaskForm）
  - 简单任务表单（SimpleJobTaskForm）
- **应用方式**：选择模板后自动填充相关字段

### 3. 预设模板

系统预设了以下模板分类：

#### 模具设计类

- 3D设计
- 2D出图
- BOM表
- 热流道设计
- 热流道订购
- 模胚订购
- 配件订购

#### 产品设计类

- 外观定义
- 玻模处理
- 装配处理
- 胶厚处理

## 技术实现

### 文件结构

```
frontend/pages/JobTasks/
├── components/
│   ├── TemplateManagement.tsx     # 模板管理组件
│   ├── JobTaskForm.tsx           # 修改：支持模板选择
│   ├── SimpleJobTaskForm.tsx     # 修改：支持模板选择
│   └── JobTaskSettings.tsx       # 修改：添加模板标签页
├── utils/
│   └── templateInitializer.ts    # 模板数据管理工具
└── api/slice/job-task-template/
    └── types.ts                  # 模板类型定义
```

### 数据存储

- **存储方式**：localStorage
- **数据键**：`jobTaskTemplates`
- **版本控制**：`jobTaskTemplatesVersion`
- **初始化**：应用启动时自动初始化默认模板

### 类型定义

```typescript
interface JobTaskTemplate {
  id: string;
  name: string;
  description?: string;
  category: string;
  title?: string;
  task_content?: string;
  priority?: string;
  notes?: string;
  status?: string;
  product_update_status?: string;
  drawing_upload_status?: string;
  is_system: boolean;
  created_at: string;
  updated_at: string;
}
```

## 使用方法

### 1. 管理模板

1. 点击工作任务页面的"设置"按钮
2. 切换到"任务模板"标签页
3. 使用"新建模板"按钮创建模板
4. 填写模板信息（名称、分类、预设字段等）
5. 保存模板

### 2. 使用模板

1. 点击"新建任务"按钮
2. 在表单顶部的模板选择区域选择模板
3. 系统自动填充模板中的预设字段
4. 根据需要修改字段内容
5. 提交创建任务

### 3. 模板分类

- **模具设计**：适用于模具开发相关的任务
- **产品设计**：适用于产品设计相关的任务

## 注意事项

1. **系统模板**：预设的系统模板不可删除，但可以复制为自定义模板进行修改
2. **模板应用**：模板只是预填充字段，用户可以随时修改
3. **兼容性**：模板功能向后兼容，不影响现有任务数据
4. **性能**：模板数据存储在本地，首次加载时初始化

## 扩展性

### 未来功能

- 模板导入/导出
- 模板分享
- 更多预设模板
- 模板使用统计
- 模板变量支持

### API集成

当前使用localStorage实现，可轻松迁移到后端API：

- 替换`templateInitializer.ts`中的存储逻辑
- 保持组件接口不变
- 添加网络错误处理
