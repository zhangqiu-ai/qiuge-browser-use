import { RobotOutlined } from "@ant-design/icons";
import type { ReactNode } from "react";

import dalleIcon from "../assets/ai-icons/dalle.svg";
import deepseekIcon from "../assets/ai-icons/deepseek.svg";
import kimiIcon from "../assets/ai-icons/kimi.svg";
import langchainIcon from "../assets/ai-icons/langchain.svg";
import minimaxIcon from "../assets/ai-icons/minimax.svg";
import openaiIcon from "../assets/ai-icons/openai.svg";
import qwenIcon from "../assets/ai-icons/qwen.svg";
import zhipuIcon from "../assets/ai-icons/zhipu.svg";
import type { AiProviderConfig } from "../types";

export type AiProviderIconKey =
  | "dalle"
  | "deepseek"
  | "kimi"
  | "langchain"
  | "minimax"
  | "openai"
  | "qwen"
  | "zhipu";

type ProviderIconInput =
  | Pick<AiProviderConfig, "id" | "name" | "type">
  | null
  | undefined;

const AI_PROVIDER_ICON_ASSETS: Record<AiProviderIconKey, string> = {
  dalle: dalleIcon,
  deepseek: deepseekIcon,
  kimi: kimiIcon,
  langchain: langchainIcon,
  minimax: minimaxIcon,
  openai: openaiIcon,
  qwen: qwenIcon,
  zhipu: zhipuIcon,
};

const normalizeIconText = (...parts: Array<string | null | undefined>) =>
  parts.filter(Boolean).join(" ").toLowerCase();

const resolveAiProviderIconKey = (
  provider?: ProviderIconInput,
  model?: string | null,
): AiProviderIconKey | undefined => {
  const text = normalizeIconText(provider?.id, provider?.name, provider?.type);
  const modelText = normalizeIconText(model);
  const searchableText = `${text} ${modelText}`;

  if (/deepseek/.test(searchableText)) return "deepseek";
  if (/(qwen|dashscope|alibaba|aliyun)/.test(searchableText)) return "qwen";
  if (/(kimi|moonshot)/.test(searchableText)) return "kimi";
  if (/(minimax|mini\s*max|abab)/.test(searchableText)) return "minimax";
  if (/(zhipu|bigmodel|chatglm|\bglm\b)/.test(searchableText)) {
    return "zhipu";
  }
  if (/(dall[-_ ]?e)/.test(modelText)) return "dalle";
  if (/(openai|tuzi|gpt)/.test(searchableText)) return "openai";

  return undefined;
};

interface AiProviderIconProps {
  provider?: ProviderIconInput;
  model?: string | null;
  iconKey?: AiProviderIconKey;
  className?: string;
  fallback?: ReactNode;
  title?: string;
}

export const AiProviderIcon = ({
  provider,
  model,
  iconKey,
  className = "",
  fallback,
  title,
}: AiProviderIconProps) => {
  const resolvedIconKey = iconKey || resolveAiProviderIconKey(provider, model);
  const asset = resolvedIconKey
    ? AI_PROVIDER_ICON_ASSETS[resolvedIconKey]
    : undefined;
  const classes = [
    "ai-provider-icon",
    resolvedIconKey ? `ai-provider-icon--${resolvedIconKey}` : "",
    resolvedIconKey === "openai" ? "ai-provider-icon--monochrome" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  if (!asset) {
    return (
      <span className={classes} aria-hidden="true">
        {fallback || <RobotOutlined />}
      </span>
    );
  }

  return (
    <span className={classes} aria-hidden="true">
      <img src={asset} alt="" title={title} draggable={false} />
    </span>
  );
};
