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
