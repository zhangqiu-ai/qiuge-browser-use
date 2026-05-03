export const streamEventAdapter = {
  passthrough<T>(value: T): T {
    return value;
  },
};
