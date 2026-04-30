import type { ReactNode } from "react";
import { getEnvironment } from "../../../common/utils";
import type {
  ChatMessage,
  ChatSearchMessageResult,
  ChatSearchResponse,
  MessageType,
} from "../../../api/slice/chat/types";

export const emptyChatSearchResults: ChatSearchResponse = {
  conversations: [],
  contacts: [],
  groups: [],
  messages: [],
};

export type ConversationSearchCategory =
  | "all"
  | "files"
  | "media"
  | "links"
  | "music"
  | "miniPrograms"
  | "channels"
  | "date";

export const unwrapChatSearchResponse = (
  response: unknown,
): ChatSearchResponse => {
  const payload = (response as { data?: unknown })?.data;
  const nested = (payload as { data?: unknown })?.data;
  const candidate = (nested || payload || {}) as Partial<ChatSearchResponse>;
  return {
    conversations: candidate.conversations || [],
    contacts: candidate.contacts || [],
    groups: candidate.groups || [],
    messages: candidate.messages || [],
  };
};

export const formatChatSearchTime = (value?: string) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  if (sameDay) {
    return date.toLocaleTimeString("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return date.toLocaleString("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const formatChatSearchDateText = (value?: string) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
  });
};

export const renderHighlightedSearchText = (
  value: string | undefined,
  query: string,
): ReactNode => {
  const text = value || "";
  const trimmed = query.trim();
  if (!trimmed) return text;

  const lowerText = text.toLowerCase();
  const lowerQuery = trimmed.toLowerCase();
  const nodes: ReactNode[] = [];
  let cursor = 0;
  let matchIndex = lowerText.indexOf(lowerQuery);

  while (matchIndex !== -1) {
    if (matchIndex > cursor) {
      nodes.push(text.slice(cursor, matchIndex));
    }
    const matchEnd = matchIndex + trimmed.length;
    nodes.push(
      <mark
        key={`${matchIndex}-${matchEnd}`}
        className="my-chat-search-highlight"
      >
        {text.slice(matchIndex, matchEnd)}
      </mark>,
    );
    cursor = matchEnd;
    matchIndex = lowerText.indexOf(lowerQuery, cursor);
  }

  if (cursor < text.length) {
    nodes.push(text.slice(cursor));
  }

  return nodes.length > 0 ? nodes : text;
};

export const getSearchResultSnippet = (item: ChatSearchMessageResult) =>
  item.matched_text || item.content || item.file_name || "";

export const getMessageSearchPreview = (message: ChatMessage) => {
  const content = message.content?.trim();
  if (content) return content;
  const fileName = message.attachment?.display_name || message.file_name;
  if (fileName) return `[文件] ${fileName}`;
  const referenceTitle = message.reference_data?.title?.trim();
  const referenceModelName = message.reference_data?.model_name?.trim();
  if (referenceTitle && referenceModelName) {
    return `[${referenceModelName}] ${referenceTitle}`;
  }
  if (referenceTitle) return referenceTitle;
  return `[${message.message_type}]`;
};

export const toConversationSearchResult = (
  message: ChatMessage,
  chatId: string,
  chatType: "private" | "group",
): ChatSearchMessageResult => {
  const senderName =
    message.sender?.nickname ||
    message.sender?.username ||
    message.sender?.email ||
    "用户";
  return {
    message_id: message.id,
    chat_id: chatId,
    chat_type: chatType,
    chat_name: "",
    sender_name: senderName,
    sender_avatar: message.sender?.avatar || message.sender?.avatar_url,
    content: getMessageSearchPreview(message),
    created_at: message.created_at,
    matched_text: "",
    message_type: message.message_type,
    file_url: message.file_url,
    file_name: message.attachment?.display_name || message.file_name,
    file_size: message.attachment?.size_bytes || message.file_size,
    file_type: message.attachment?.mime_type || message.file_type,
    reference_type: message.reference_type,
  };
};

const isMessageType = (item: ChatSearchMessageResult, types: MessageType[]) =>
  types.includes(item.message_type as MessageType);

export const isSearchResultLink = (item: ChatSearchMessageResult) =>
  /https?:\/\/|www\./i.test(getSearchResultSnippet(item));

export const matchesSearchResultCategory = (
  item: ChatSearchMessageResult,
  category: ConversationSearchCategory,
  query: string,
) => {
  if (category === "all") return true;
  if (category === "files") return isMessageType(item, ["file", "folder"]);
  if (category === "media") return isMessageType(item, ["image", "video"]);
  if (category === "music") return isMessageType(item, ["audio"]);
  if (category === "links") return isSearchResultLink(item);
  if (category === "miniPrograms")
    return item.reference_type === "mini_program";
  if (category === "channels") return item.reference_type === "channel";
  if (category === "date") {
    const needle = query.trim();
    if (!needle) return true;
    return Boolean(
      needle && formatChatSearchDateText(item.created_at).includes(needle),
    );
  }
  return true;
};

export const resolveChatSearchFileUrl = (rawUrl?: string) => {
  if (!rawUrl) return undefined;
  if (rawUrl.startsWith("data:") || rawUrl.startsWith("blob:")) return rawUrl;

  let token: string | undefined;
  try {
    const authStorage = localStorage.getItem("auth-storage");
    token = authStorage
      ? (JSON.parse(authStorage)?.state?.token as string | undefined)
      : undefined;
  } catch {
    token = undefined;
  }
  const appendToken = (url: string) => {
    if (!token || /[?&]token=/.test(url)) return url;
    const separator = url.includes("?") ? "&" : "?";
    return `${url}${separator}token=${encodeURIComponent(token)}`;
  };

  if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) {
    return appendToken(rawUrl);
  }
  const baseUrl = (getEnvironment.getUrl() || "").replace(/\/$/, "");
  return appendToken(baseUrl ? `${baseUrl}${rawUrl}` : rawUrl);
};
