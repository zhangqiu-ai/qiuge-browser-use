# AI Provider 策略

默认 Provider 定义集中在 `shared/ai/providers/defaultProviders.ts`，前端 `frontend/config/aiProviders.ts` 仅做兼容 re-export。

## BYOK

- API Key 由 Electron `providerSecretVault` 使用 `safeStorage` 加密保存。
- Key 存储按 `activeServerProfileId:providerId` 分域。
- 设置页只展示遮罩预览，显式点击时才由主进程解密回填。
- 模型执行链路不得调用 `ai:getProviderSecretValue`，只能通过 `providerSecretVault.requireApiKey` 在主进程内解密；`ai:getProviderSecretValue` 仅作为设置页显式查看 Key 的兼容入口保留。

## Provider 调用

- Provider API 调用集中在 `electron/ai-runtime/providers`。
- 聊天、翻译和图片生成通过 `localAiExecutor.execute(AiExecutionRequest)` 统一进入 Provider adapter。
- 现有 OpenAI Responses、OpenAI-compatible Chat Completions、Anthropic Messages、Gemini streaming 和图片生成路径保持兼容。
- 带图片附件的普通 AI 对话属于图片理解能力，必须优先选择声明支持 `vision` 的文本模型或托管租约，不能落到只接受文本块的 Provider。
- 带图片附件且包含换色、换材质、替换衣服/产品等视觉编辑目标的请求，即使没有显式写“图片/照片”，也应归类为图片编辑，避免误走多模态聊天接口。
- 图片生成 adapter 应优先请求 `b64_json` 结果；带图片附件的编辑 / 重绘请求必须进入图片编辑端点并把输入图片作为 multipart `image[]` 上传；当 OpenAI-compatible 网关返回 `task_id` 时在主进程轮询任务结果；当 Provider 只返回图片 URL 时必须在主进程下载为 base64 后再交给前端保存成本地 AI 资产，并对图片下载和任务查询的瞬时网络失败做有限重试。
