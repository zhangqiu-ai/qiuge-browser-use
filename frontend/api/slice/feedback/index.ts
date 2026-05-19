import config from "../../../../config";

export type PublicFeedbackType = "bug" | "feature" | "question" | "other";

export interface PublicProjectMetadata {
  name: string;
  projectKey: string;
  type: string;
  description?: string | null;
}

export interface SubmitPublicFeedbackInput {
  project_key: string;
  type?: PublicFeedbackType;
  title: string;
  content: string;
  contact?: string;
  app_version?: string;
  os?: string;
  device_info?: string;
}

export interface PublicFeedbackSubmitResult {
  id: number;
  attachmentUploadToken: string;
  attachmentUploadExpiresAt: string;
}

export interface PublicFeedbackAttachmentResult {
  id: number;
  feedbackId: number;
  fileName: string;
  fileType: string;
  fileSize: number;
  width?: number | null;
  height?: number | null;
  createdAt: string;
}

export class PublicFeedbackApiError extends Error {
  code?: string;
  status?: number;

  constructor(message: string, code?: string, status?: number) {
    super(message);
    this.name = "PublicFeedbackApiError";
    this.code = code;
    this.status = status;
  }
}

const readErrorMessage = async (response: Response) => {
  const payload = await response.json().catch(() => null);
  const error = payload?.error;
  if (error?.message) {
    return {
      code: error.code,
      message: error.message,
    };
  }

  return {
    code: response.status ? `HTTP_${response.status}` : undefined,
    message: response.statusText || "Feedback request failed",
  };
};

const feedbackFetch = async <T>(
  path: string,
  options: RequestInit = {},
): Promise<T> => {
  const headers = new Headers(options.headers);
  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers.has("content-type")
  ) {
    headers.set("content-type", "application/json");
  }

  const response = await fetch(`${config.feedback.apiBaseUrl}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const error = await readErrorMessage(response);
    throw new PublicFeedbackApiError(
      error.message,
      error.code,
      response.status,
    );
  }

  return response.json() as Promise<T>;
};

export const publicFeedbackApi = {
  checkProject: async (
    projectKey = config.feedback.projectKey,
  ): Promise<PublicProjectMetadata> => {
    const response = await feedbackFetch<{ data: PublicProjectMetadata }>(
      `/api/public/projects/${encodeURIComponent(projectKey)}`,
    );
    return response.data;
  },

  submit: async (
    input: SubmitPublicFeedbackInput,
  ): Promise<PublicFeedbackSubmitResult> => {
    const response = await feedbackFetch<{ data: PublicFeedbackSubmitResult }>(
      "/api/public/feedbacks",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );
    return response.data;
  },

  uploadAttachment: async ({
    feedbackId,
    uploadToken,
    file,
    width,
    height,
  }: {
    feedbackId: number;
    uploadToken: string;
    file: File;
    width?: number;
    height?: number;
  }): Promise<PublicFeedbackAttachmentResult> => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_token", uploadToken);
    if (width) formData.append("width", String(width));
    if (height) formData.append("height", String(height));

    const response = await feedbackFetch<{
      data: PublicFeedbackAttachmentResult;
    }>(`/api/public/feedbacks/${feedbackId}/attachments`, {
      method: "POST",
      body: formData,
      headers: {
        "X-Feedback-Upload-Token": uploadToken,
      },
    });

    return response.data;
  },
};
