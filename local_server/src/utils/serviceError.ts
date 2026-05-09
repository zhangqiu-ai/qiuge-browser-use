export class ServiceError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "ServiceError";
    this.statusCode = statusCode;
  }
}

export const getServiceErrorPayload = (error: unknown) => {
  if (error instanceof ServiceError) {
    return {
      statusCode: error.statusCode,
      payload: {
        error: error.message,
        message: error.message,
      },
    };
  }

  const message = error instanceof Error ? error.message : "服务器处理失败";
  return {
    statusCode: 500,
    payload: {
      error: message,
      message,
    },
  };
};
