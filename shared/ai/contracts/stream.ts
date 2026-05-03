export type AiStreamEventType =
  | "started"
  | "text_delta"
  | "image_delta"
  | "image_final"
  | "tool_call"
  | "tool_result"
  | "done"
  | "error"
  | "cancelled";

export interface AiStreamEvent {
  type: AiStreamEventType;
  delta?: string;
  imageBase64?: string;
  mimeType?: string;
  revisedPrompt?: string;
  toolCallId?: string;
  toolId?: string;
  result?: unknown;
  message?: string;
}

export interface AiStreamEventEnvelope {
  streamId: string;
  event: AiStreamEvent;
}
